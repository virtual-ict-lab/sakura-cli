import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { type Browser, chromium } from 'playwright-core';
import { findBrowser } from '../src/browser.js';
import { CliError, describeError, ExitCode } from '../src/errors.js';

// storage.ts は読み込み時に保存先を決める。実際のセッションに触れないよう、
// storage.ts を間接的に読み込むモジュールも、保存先を変えてから読み込む。
const home = await mkdtemp(join(tmpdir(), 'sakura-messages-'));
process.env.XDG_STATE_HOME = home;
const { login } = await import('../src/pages/login.js');
const { loadSession, saveSession, loginRequired } = await import('../src/storage.js');
const { listMessages, readMessage, searchMessages, site } = await import(
  '../src/pages/messages.js'
);
const { checkStatus } = await import('../src/status.js');

let browser: Browser;
before(async () => {
  browser = await chromium.launch({ executablePath: findBrowser() });
});
after(async () => {
  await browser?.close();
  await rm(home, { recursive: true, force: true });
});

const unread = `<article>
  <a class="link" href="/message/detail?key=trip">詳細</a>
  <span class="newsDate-label">4月1日</span><span class="news__from">学年主任</span>
  <span class="news__title">遠足のお知らせ</span>
</article>`;
const read = `<article>
  <a class="link" href="/message/detail?key=library">詳細</a>
  <span class="news__title news__title--checked">図書室の開館日</span>
</article>`;

async function mockInbox(storageState?: Awaited<ReturnType<typeof loadSession>>) {
  const context = await browser.newContext({
    storageState,
    offline: true,
    serviceWorkers: 'block',
  });
  context.setDefaultTimeout(5000);
  const inbox = { html: unread + read, opened: [] as string[] };
  await context.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== site) return route.abort();
    const contentType = 'text/html; charset=utf-8';
    switch (url.pathname) {
      case '/home/':
        return route.fulfill({
          contentType,
          headers: { 'Set-Cookie': 'session=fake; Path=/; Secure; HttpOnly' },
          body: inbox.html,
        });
      case '/home/message':
        if ((await request.headerValue('cookie')) !== 'session=fake') {
          // HTTPリダイレクトの転送先はPlaywrightのルーティングを通らない。
          return route.fulfill({
            contentType,
            body: `<script>history.replaceState(null, '', '/home/err/signin')</script>`,
          });
        }
        return route.fulfill({ contentType, body: inbox.html });
      case '/message/detail': {
        const key = url.searchParams.get('key');
        inbox.opened.push(key ?? '');
        const body = key === 'trip' ? '集合は午前9時です。' : '水曜日は休館です。';
        return route.fulfill({
          contentType,
          body: `<div class="message-detail__text">${body}</div>`,
        });
      }
      default:
        return route.abort();
    }
  });
  return { context, page: await context.newPage(), inbox };
}

test('ログイン後のセッションを復元し、並び替え後も指定した連絡だけを開く', {
  timeout: 30000,
}, async (t) => {
  const initial = await mockInbox();
  t.after(() => initial.context.close());
  await Promise.all([
    login(initial.page),
    (async () => {
      await initial.page.locator('input').fill(`${site}/home/`);
      await initial.page.getByRole('button').click();
    })(),
  ]);
  await saveSession(initial.context);
  await initial.context.close();

  const { context, page, inbox } = await mockInbox(await loadSession());
  t.after(() => context.close());
  const all = await listMessages(page);
  assert.deepEqual(
    all.map((item) => item.title),
    ['遠足のお知らせ', '図書室の開館日'],
  );
  assert.deepEqual(await listMessages(page, true), [all[0]]);
  assert.deepEqual(inbox.opened, []);

  inbox.html = read + unread;
  const message = await readMessage(page, all[0].id);
  assert.deepEqual(inbox.opened, ['trip']);
  assert.deepEqual(message, {
    id: all[0].id,
    title: '遠足のお知らせ',
    date: '4月1日',
    from: '学年主任',
    body: '集合は午前9時です。',
  });
});

test('空の一覧とセッションの期限切れを区別する', async (t) => {
  const { context, page, inbox } = await mockInbox();
  t.after(() => context.close());
  inbox.html = '<p class="empty__description">連絡はありません</p>';
  await page.goto(`${site}/home/`);
  assert.deepEqual(await listMessages(page), []);
  await context.clearCookies();
  await assert.rejects(listMessages(page), { message: loginRequired, exitCode: ExitCode.auth });
  assert.deepEqual(inbox.opened, []);
});

test('一覧にないIDと通信失敗を区別し、どの連絡も開かない', async (t) => {
  const { context, page, inbox } = await mockInbox();
  t.after(() => context.close());
  await page.goto(`${site}/home/`);
  await assert.rejects(readMessage(page, '0123456789'), { exitCode: ExitCode.notFound });
  await context.unroute('**/*');
  await assert.rejects(listMessages(page), (error) => {
    assert.equal(describeError(error).exitCode, ExitCode.network);
    return true;
  });
  assert.deepEqual(inbox.opened, []);
});

test('ログイン中・期限切れ・判定不能・通信失敗を、連絡を開かずに区別する', async (t) => {
  const { context, page, inbox } = await mockInbox();
  t.after(() => context.close());
  const status = () => checkStatus((_mode, action) => action(page));
  await page.goto(`${site}/home/`);
  assert.equal((await status()).state, 'authenticated');
  inbox.html = '<p class="init-error">エラー</p>';
  assert.equal((await status()).state, 'unknown');
  await context.clearCookies();
  assert.equal((await status()).state, 'expired');
  await context.unroute('**/*');
  assert.equal((await status()).state, 'network_error');
  assert.deepEqual(inbox.opened, []);

  const config = new CliError('設定の誤り', ExitCode.config);
  await assert.rejects(
    checkStatus(() => Promise.reject(config)),
    config,
  );
});

test('件名と送信元を日本語の表記ゆれを吸収して検索し、連絡を開かない', async (t) => {
  const { context, page, inbox } = await mockInbox();
  t.after(() => context.close());
  inbox.html = unread.replace('遠足のお知らせ', 'ＰＴＡ総会とﾊﾞｻﾞｰ') + read;
  await page.goto(`${site}/home/`);
  const items = await listMessages(page);
  const search = (query: string) => searchMessages(items, query).map((item) => item.title);
  assert.deepEqual(search('図書室'), ['図書室の開館日']);
  assert.deepEqual(search('pta　バザー'), ['ＰＴＡ総会とﾊﾞｻﾞｰ']);
  assert.deepEqual(search('総会 学年主任'), ['ＰＴＡ総会とﾊﾞｻﾞｰ']);
  assert.deepEqual(search('総会 図書室'), []);
  assert.deepEqual(search('休講'), []);
  assert.deepEqual(inbox.opened, []);
});
