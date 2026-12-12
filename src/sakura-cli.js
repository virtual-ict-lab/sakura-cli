#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { findBrowser } from './browser.js';
import { createHash } from 'node:crypto';
import { mkdir, rename, rm, writeFile, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';

const dir = join(process.env.XDG_STATE_HOME || join(homedir(), '.local/state'), 'sakura-cli');
const state = join(dir, 'session.json');
const ids = join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'sakura-cli', 'ids');
const site = 'https://www.390390.jp';
const link = 'a.link[href*="/message/detail?key="]';
const loginRequired = 'sakura-cli login でログインしてください。';
const help = `sakura-cli — さくら連絡網（受信者用・非公式）
  sakura-cli login            通知メールのリンクでログイン
  sakura-cli list [--unread]  最新の連絡を一覧表示（初期表示分）
  sakura-cli show ID          本文を表示（開封扱いになる場合があります）
  sakura-cli open             マイページをブラウザで開く
  sakura-cli logout           このCLIの保存済みセッションを削除
  sakura-cli completion zsh   Zshの補完スクリプトを出力
list / show は --json に対応。`;

function clean(text) {
  return text.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, ' ').trim();
}

async function inbox(page) {
  await page.goto(`${site}/home/message`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(selector =>
    /\/home\/(sign\/out|err\/signin)/.test(location.pathname) ||
    document.querySelector(selector) ||
    document.querySelector('.empty__description, .init-error')?.innerText.trim(),
  link, { timeout: 20000 });
  if (new URL(page.url()).pathname !== '/home/message' && page.url() !== `${site}/home/`) {
    throw new Error(loginRequired);
  }
  if (await page.locator('.init-error').count()) throw new Error('一覧を取得できませんでした。');
  const rows = await page.locator(link).evaluateAll(links => links.map(a => {
    const card = a.parentElement;
    const text = selector => card.querySelector(selector)?.innerText || '';
    return {
      key: new URL(a.href).searchParams.get('key'),
      date: text('.newsDate-label'),
      from: text('.news__from'),
      title: text('.news__title'),
      unread: !card.querySelector('.news__title--checked'),
    };
  }));
  return rows.map(({key, date, from, title, unread}, index) => ({
    index, key, id: createHash('sha256').update(key).digest('hex').slice(0, 10),
    date: clean(date), from: clean(from), title: clean(title), unread,
  }));
}

async function save(context) {
  const data = await context.storageState();
  const official = host => /(^|\.)390390\.jp$/.test(host);
  data.cookies = data.cookies.filter(c => official(c.domain));
  data.origins = data.origins.filter(o => official(new URL(o.origin).hostname));
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const temp = `${state}.${process.pid}`;
  await writeFile(temp, JSON.stringify(data), { mode: 0o600, flag: 'wx' });
  await rename(temp, state);
}

async function login(context, page) {
  context.on('dialog', async dialog => {
    const source = dialog.page()?.url() || '';
    if (!/^https:\/\/(?:www\.)?390390\.jp\//.test(source)) {
      return dialog.dismiss().catch(() => {});
    }
    console.error(`\nさくら連絡網からの通知：${clean(dialog.message())}`);
    let accept = dialog.type() === 'alert';
    if (dialog.type() === 'confirm' && process.stdin.isTTY) {
      const rl = createInterface({input:process.stdin, output:process.stderr});
      try {
        accept = /^y$/i.test(await rl.question('続けますか？ [y/N] '));
      } finally { rl.close(); }
    }
    await (accept ? dialog.accept() : dialog.dismiss()).catch(() => {});
  });
  console.error('PCで受け取った通知メールの末尾にあるマイページのリンクをコピーし、開いたウィンドウに貼り付けてください。');
  await page.setContent(`<!doctype html><html lang="ja"><meta charset="utf-8">
    <title>sakura-cli | メールからログイン</title>
    <style>
      body{max-width:640px;margin:10vh auto;padding:24px;font:17px/1.8 sans-serif;color:#253047}
      input,button{font:inherit;padding:8px 12px;border:1px solid #8994a8;border-radius:6px}
      input{width:100%;box-sizing:border-box}button{background:#234e85;color:white;cursor:pointer}
      #error{color:#a01830}aside{background:#f2f5fa;padding:16px;margin-top:30px}
    </style>
    <small>sakura-cli（非公式）</small>
    <h1>メールからログイン</h1>
    <p>① PCでさくら連絡網の通知メールを開きます。<br>
    ② メール末尾のマイページへのリンクを右クリックし、<b>リンクのアドレスをコピー</b>します。</p>
    <form>
      <label>③ コピーしたリンクをここに貼り付けてください。
      <input type="password" autocomplete="off" autofocus required placeholder="Ctrl + V"></label>
      <div id="error" role="alert"></div>
      <p><button>公式サイトを開く</button></p>
    </form>
    マイページの連絡一覧が表示されると、自動で保存してウィンドウを閉じます。
    <aside><b>パスコードを求められたら</b><br>
    「マイページのご案内」のログイン用URLと同じメールにあるワンタイムパスコードを入力してください。学校の登録用認証コードとは別です。エラー通知はターミナルにも表示されます。</aside>
    <aside><b>空メールの送信を求められたら</b><br>
    通知を受け取っているアドレスから送信してください。届いた「マイページのご案内」のログイン用URLを、このウィンドウのアドレスバー（Ctrl + L）に貼り付けて開き、ワンタイムパスコードを入力します。</aside>
    <script>
      document.querySelector('form').onsubmit = event => {
        event.preventDefault();
        const input = document.querySelector('input');
        try {
          const url = new URL(input.value.trim());
          if (url.protocol === 'https:' && !url.username && !url.password &&
              (url.hostname === '390390.jp' || url.hostname.endsWith('.390390.jp'))) {
            input.value = '';
            location.assign(url.href);
            return;
          }
        } catch {}
        document.querySelector('#error').textContent = '390390.jp の https リンクをコピーしてください。';
      };
    </script></html>`);
  await new Promise((resolve, reject) => {
    const watch = tab => {
      tab.waitForFunction(selector =>
        ['https://www.390390.jp', 'https://390390.jp'].includes(location.origin) &&
        ['/home/', '/home/message'].includes(location.pathname) &&
        !!document.querySelector(selector),
      `${link}, .empty__description`, {timeout:0, polling:500}).then(resolve).catch(() => {
        if (!context.pages().length) reject(new Error('ログインを中止しました。'));
      });
    };
    context.on('page', watch);
    watch(page);
  });
  await save(context);
  console.log('ログインしました。sakura-cli list で連絡を確認できます。');
}

async function cacheIds(items) {
  try {
    await mkdir(dirname(ids), {recursive:true, mode:0o700});
    await writeFile(ids, items.map(item => item.id).join('\n'), {mode:0o600});
  } catch {
    // 一覧は補完用キャッシュを書き込めない環境でも表示する。
  }
}

async function run() {
  const { values, positionals: args } = parseArgs({
    allowPositionals: true,
    options: { json: {type:'boolean'}, unread: {type:'boolean'}, help: {type:'boolean', short:'h'} },
  });
  const [cmd, id] = args;
  if (!cmd || values.help || cmd === 'help') return console.log(help);
  if (cmd === 'completion' && args.length === 2 && id === 'zsh' && !values.json && !values.unread) {
    return process.stdout.write(await readFile(new URL('../completions/_sakura-cli', import.meta.url)));
  }
  if (!['login','list','show','open','logout'].includes(cmd) ||
      (cmd === 'show' ? args.length !== 2 || !/^[a-f0-9]{10}$/.test(id) : args.length !== 1) ||
      (values.unread && cmd !== 'list') || (values.json && !['list','show'].includes(cmd))) {
    throw new Error(help);
  }
  if (cmd === 'logout') {
    await rm(state, {force:true});
    await rm(ids, {force:true});
    return console.log('保存済みセッションを削除しました。');
  }
  let storageState;
  if (cmd !== 'login') {
    try { storageState = JSON.parse(await readFile(state, 'utf8')); }
    catch { throw new Error(loginRequired); }
  }
  const interactive = ['login', 'open'].includes(cmd);
  const browser = await chromium.launch({ executablePath:findBrowser(), headless:!interactive });
  try {
    const context = await browser.newContext({ storageState, locale:'ja-JP', ...(interactive && {viewport:null}) });
    const page = await context.newPage();
    if (cmd === 'login') {
      await rm(ids, {force:true});
      return await login(context, page);
    }
    if (cmd === 'open') {
      await page.goto(`${site}/home/`);
      const rl = createInterface({input:process.stdin, output:process.stderr});
      try {
        await rl.question('操作が終わったらここで Enter: ');
      } finally { rl.close(); }
      await save(context);
      return console.log('セッションを保存しました。');
    }
    const rows = await inbox(page);
    if (cmd === 'list') {
      const items = rows.filter(r => !values.unread || r.unread).map(({index, key, ...item}) => item);
      await cacheIds(items);
      if (values.json) console.log(JSON.stringify(items));
      else if (!items.length) console.log('該当する連絡はありません。');
      else for (const r of items) console.log(`${r.id}  ${r.unread ? '未開封' : '開封済'}  ${r.date}  ${r.from}  ${r.title}`);
    } else {
      const matches = rows.filter(r => r.id === id);
      if (matches.length !== 1) throw new Error('該当する連絡を特定できません。sakura-cli list で確認してください。');
      const {index, key, unread, ...item} = matches[0];
      const opened = await page.locator(link).nth(index).evaluate((a, expected) => {
        if (new URL(a.href).searchParams.get('key') !== expected) return false;
        a.click();
        return true;
      }, key);
      if (!opened) throw new Error('一覧が更新されました。もう一度実行してください。');
      item.body = clean(await page.locator('.message-detail__text').innerText({timeout:15000}));
      console.log(values.json ? JSON.stringify(item) : `${item.title}\n${item.from}  ${item.date}\n\n${item.body}`);
    }
    await save(context);
  } finally { await browser.close(); }
}

run().catch(error => {
  console.error(error.name === 'TimeoutError' ? '表示がタイムアウトしました。sakura-cli open で画面を確認してください。' : error.message);
  process.exitCode = 1;
});
