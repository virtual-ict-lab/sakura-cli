import type { Page } from 'playwright-core';
import { findBrowser } from './browser.js';
import { type Config, loadConfig } from './config.js';
import { loadSession, saveSession } from './storage.js';

export async function withPage<T>(
  mode: 'login' | 'interactive' | 'headless',
  { verbose }: { verbose?: boolean },
  action: (page: Page, config: Config) => Promise<T>,
) {
  // 診断には固定の処理名だけを使い、URLやページの内容を渡さない。
  const trace = (step: string) => {
    if (verbose) console.error(`[sakura-cli] ${step}`);
  };
  if (mode !== 'login') trace('セッションの読み込み');
  const storageState = mode === 'login' ? undefined : await loadSession();
  trace('設定の読み込み');
  const config = await loadConfig();
  trace('ブラウザの検出');
  const executablePath = findBrowser({ browserPath: config.browserPath });
  trace('ブラウザの起動');
  const { chromium } = await import('playwright-core');
  const headless = mode === 'headless';
  const browser = await chromium.launch({ executablePath, headless });
  try {
    const context = await browser.newContext({
      storageState,
      locale: 'ja-JP',
      ...(headless ? {} : { viewport: null }),
    });
    trace('画面の読み込み');
    const result = await action(await context.newPage(), config);
    trace('セッションの保存');
    await saveSession(context);
    return result;
  } finally {
    await browser.close();
  }
}
