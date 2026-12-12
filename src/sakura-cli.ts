#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { chromium, type Page } from 'playwright-core';
import { help, parseCommand, type BrowserCommand } from './args.js';
import { findBrowser } from './browser.js';
import { login } from './pages/login.js';
import { listMessages, readMessage, site } from './pages/messages.js';
import { cacheIds, clearIds, clearSession, loadSession, saveSession } from './storage.js';
import { ask, printList, printMessage } from './terminal.js';

async function runCommand(page: Page, options: BrowserCommand) {
  switch (options.command) {
    case 'login':
      await clearIds();
      await login(page);
      return 'ログインしました。sakura-cli list で連絡を確認できます。';
    case 'open':
      await page.goto(`${site}/home/`);
      await ask('操作が終わったらここで Enter: ');
      return 'セッションを保存しました。';
    case 'list': {
      const items = await listMessages(page, options.unread);
      await cacheIds(items);
      printList(items, options.json);
      break;
    }
    case 'show':
      printMessage(await readMessage(page, options.id), options.json);
      break;
  }
}

async function run() {
  const options = parseCommand(process.argv.slice(2));
  const { command } = options;
  if (command === 'help') return console.log(help);
  if (command === 'completion') {
    return process.stdout.write(await readFile(new URL('../../completions/_sakura-cli', import.meta.url)));
  }
  if (command === 'logout') {
    await clearSession();
    return console.log('保存済みセッションを削除しました。');
  }

  const storageState = command === 'login' ? undefined : await loadSession();
  const interactive = command === 'login' || command === 'open';
  const browser = await chromium.launch({ executablePath: findBrowser(), headless: !interactive });
  try {
    const context = await browser.newContext({
      storageState, locale: 'ja-JP', ...(interactive && { viewport: null }),
    });
    const message = await runCommand(await context.newPage(), options);
    await saveSession(context);
    if (message) console.log(message);
  } finally {
    await browser.close();
  }
}

run().catch(error => {
  console.error(error.name === 'TimeoutError' ? '表示がタイムアウトしました。sakura-cli open で画面を確認してください。' : error.message);
  process.exitCode = 1;
});
