import { createHash } from 'node:crypto';
import type { Page } from 'playwright-core';
import { CliError, ExitCode } from '../errors.js';
import { loginRequired } from '../storage.js';
import { clean } from '../terminal.js';

export const site = 'https://www.390390.jp';
export const messageLink = 'a.link[href*="/message/detail?key="]';

export interface MessageSummary {
  id: string;
  date: string;
  from: string;
  title: string;
  unread: boolean;
}

export type Message = Omit<MessageSummary, 'unread'> & { body: string };

export async function openInbox(page: Page) {
  await page.goto(`${site}/home/message`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    (selector) =>
      /\/home\/(sign\/out|err\/signin)/.test(location.pathname) ||
      document.querySelector(selector) ||
      // biome-ignore lint/performance/useDomNodeTextContent: 画面に表示された空一覧やエラーの文言を待つ。
      document.querySelector<HTMLElement>('.empty__description, .init-error')?.innerText.trim(),
    messageLink,
    { timeout: 20000 },
  );
  if (new URL(page.url()).pathname !== '/home/message' && page.url() !== `${site}/home/`) {
    throw new CliError(loginRequired, ExitCode.auth);
  }
  if (await page.locator('.init-error').count()) throw new Error('一覧を取得できませんでした。');
}

async function inbox(page: Page) {
  await openInbox(page);
  const rows = await page.locator(messageLink).evaluateAll((links: HTMLAnchorElement[]) =>
    links.map((a) => {
      const card = a.parentElement;
      const key = new URL(a.href).searchParams.get('key');
      if (!card || !key) throw new Error('連絡の表示形式を確認できませんでした。');
      // biome-ignore lint/performance/useDomNodeTextContent: 非表示の子要素を除き、画面上の表記を取得する。
      const text = (selector: string) => card.querySelector<HTMLElement>(selector)?.innerText || '';
      return {
        key,
        date: text('.newsDate-label'),
        from: text('.news__from'),
        title: text('.news__title'),
        unread: !card.querySelector('.news__title--checked'),
      };
    }),
  );
  return rows.map(({ key, date, from, title, unread }, index) => ({
    index,
    key,
    id: createHash('sha256').update(key).digest('hex').slice(0, 10),
    date: clean(date),
    from: clean(from),
    title: clean(title),
    unread,
  }));
}

export async function listMessages(page: Page, unreadOnly = false): Promise<MessageSummary[]> {
  const rows = await inbox(page);
  return rows.filter((row) => !unreadOnly || row.unread).map(({ index, key, ...item }) => item);
}

// 全角・半角と大文字・小文字の違いを無視して比べる。
function normalize(text: string) {
  return text.normalize('NFKC').toLowerCase();
}

export function searchMessages(items: MessageSummary[], query: string) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    const text = normalize(`${item.title}\n${item.from}`);
    return words.every((word) => text.includes(word));
  });
}

export async function readMessage(page: Page, id: string): Promise<Message> {
  const rows = await inbox(page);
  const matches = rows.filter((row) => row.id === id);
  if (matches.length !== 1)
    throw new CliError(
      '該当する連絡を特定できません。sakura-cli list で確認してください。',
      ExitCode.notFound,
    );
  const { index, key, unread, ...item } = matches[0];
  const opened = await page
    .locator(messageLink)
    .nth(index)
    .evaluate((a: HTMLAnchorElement, expected) => {
      if (new URL(a.href).searchParams.get('key') !== expected) return false;
      a.click();
      return true;
    }, key);
  if (!opened) throw new Error('一覧が更新されました。もう一度実行してください。');
  const body = clean(await page.locator('.message-detail__text').innerText({ timeout: 15000 }));
  return { ...item, body };
}
