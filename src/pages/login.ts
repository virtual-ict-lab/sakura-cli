import { readFile } from 'node:fs/promises';
import type { Dialog, Page } from 'playwright-core';
import { ask, clean } from '../terminal.js';
import { messageLink } from './messages.js';

async function handleDialog(dialog: Dialog) {
  const source = dialog.page()?.url() || '';
  if (!/^https:\/\/(?:www\.)?390390\.jp\//.test(source)) {
    return dialog.dismiss().catch(() => {});
  }
  console.error(`\nさくら連絡網からの通知：${clean(dialog.message())}`);
  let accept = dialog.type() === 'alert';
  if (dialog.type() === 'confirm' && process.stdin.isTTY) {
    accept = /^y$/i.test(await ask('続けますか？ [y/N] '));
  }
  await (accept ? dialog.accept() : dialog.dismiss()).catch(() => {});
}

export async function login(page: Page) {
  const context = page.context();
  context.on('dialog', handleDialog);
  console.error(
    'PCで受け取った通知メールの末尾にあるマイページのリンクをコピーし、開いたウィンドウに貼り付けてください。',
  );
  await page.setContent(await readFile(new URL('./login.html', import.meta.url), 'utf8'));
  await new Promise<void>((resolve, reject) => {
    const watch = (tab: Page) => {
      tab
        .waitForFunction(
          (selector) =>
            ['https://www.390390.jp', 'https://390390.jp'].includes(location.origin) &&
            ['/home/', '/home/message'].includes(location.pathname) &&
            !!document.querySelector(selector),
          `${messageLink}, .empty__description`,
          { timeout: 0, polling: 500 },
        )
        .then(() => resolve())
        .catch(() => {
          if (!context.pages().length) reject(new Error('ログインを中止しました。'));
        });
    };
    context.on('page', watch);
    watch(page);
  });
}
