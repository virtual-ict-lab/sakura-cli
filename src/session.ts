import type { Page } from 'playwright-core';
import { findBrowser } from './browser.js';
import { loadConfig } from './config.js';
import { loadSession, saveSession } from './storage.js';

export async function withPage(
  mode: 'login' | 'interactive' | 'headless',
  action: (page: Page) => Promise<void>,
) {
  const storageState = mode === 'login' ? undefined : await loadSession();
  const { browserPath } = await loadConfig();
  const executablePath = findBrowser({ browserPath });
  const { chromium } = await import('playwright-core');
  const headless = mode === 'headless';
  const browser = await chromium.launch({ executablePath, headless });
  try {
    const context = await browser.newContext({
      storageState,
      locale: 'ja-JP',
      ...(headless ? {} : { viewport: null }),
    });
    await action(await context.newPage());
    await saveSession(context);
  } finally {
    await browser.close();
  }
}
