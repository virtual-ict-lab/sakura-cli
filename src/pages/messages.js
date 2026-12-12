import { createHash } from 'node:crypto';
import { loginRequired } from '../storage.js';
import { clean } from '../terminal.js';

export const site = 'https://www.390390.jp';
export const messageLink = 'a.link[href*="/message/detail?key="]';

async function inbox(page) {
  await page.goto(`${site}/home/message`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(selector =>
    /\/home\/(sign\/out|err\/signin)/.test(location.pathname) ||
    document.querySelector(selector) ||
    document.querySelector('.empty__description, .init-error')?.innerText.trim(),
  messageLink, { timeout: 20000 });
  if (new URL(page.url()).pathname !== '/home/message' && page.url() !== `${site}/home/`) {
    throw new Error(loginRequired);
  }
  if (await page.locator('.init-error').count()) throw new Error('一覧を取得できませんでした。');
  const rows = await page.locator(messageLink).evaluateAll(links => links.map(a => {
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
  return rows.map(({ key, date, from, title, unread }, index) => ({
    index, key, id: createHash('sha256').update(key).digest('hex').slice(0, 10),
    date: clean(date), from: clean(from), title: clean(title), unread,
  }));
}

export async function listMessages(page, unreadOnly) {
  const rows = await inbox(page);
  return rows.filter(row => !unreadOnly || row.unread).map(({ index, key, ...item }) => item);
}

export async function readMessage(page, id) {
  const rows = await inbox(page);
  const matches = rows.filter(row => row.id === id);
  if (matches.length !== 1) throw new Error('該当する連絡を特定できません。sakura-cli list で確認してください。');
  const { index, key, unread, ...item } = matches[0];
  const opened = await page.locator(messageLink).nth(index).evaluate((a, expected) => {
    if (new URL(a.href).searchParams.get('key') !== expected) return false;
    a.click();
    return true;
  }, key);
  if (!opened) throw new Error('一覧が更新されました。もう一度実行してください。');
  item.body = clean(await page.locator('.message-detail__text').innerText({ timeout: 15000 }));
  return item;
}
