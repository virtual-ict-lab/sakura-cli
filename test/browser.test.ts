import assert from 'node:assert/strict';
import test from 'node:test';
import { findBrowser } from '../src/browser.js';

test('明示した実行ファイルを優先し、指定が誤っていても別のブラウザを起動しない', () => {
  const env = { PATH: '/bin' };
  const canRun = (file: string) => ['/bin/chromium', '/custom/My Chrome'].includes(file);
  const options = { platform: 'linux', env, canRun } as const;
  assert.equal(findBrowser({ ...options, browserPath: '/custom/My Chrome' }), '/custom/My Chrome');
  for (const browserPath of ['/missing', 'relative/chrome']) {
    assert.throws(() => findBrowser({ ...options, browserPath }), /browserPath/);
  }
});

test('LinuxではPATHの順序を守り、空の要素と相対パスを除く', () => {
  const env = { PATH: ':.:tools:/opt/bin:/usr/bin' };
  const canRun = (file: string) => file.endsWith('chromium');
  assert.equal(findBrowser({ platform: 'linux', env, canRun }), '/opt/bin/chromium');
});

test('macOSのユーザー別Applicationsからアプリ内の実行ファイルを選ぶ', () => {
  const file = '/Users/example/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  assert.equal(
    findBrowser({
      platform: 'darwin',
      env: {},
      home: '/Users/example',
      canRun: (path) => path === file,
    }),
    file,
  );
});

test('WindowsのPATHとユーザー別インストールを検索する', () => {
  const env = { PATH: 'C:\\Tools;D:\\Browser', LOCALAPPDATA: 'C:\\Users\\A B\\AppData\\Local' };
  for (const file of [
    'D:\\Browser\\chrome.exe',
    `${env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
  ]) {
    assert.equal(findBrowser({ platform: 'win32', env, canRun: (path) => path === file }), file);
  }
});

test('検出できない場合は実行ファイルの指定方法を案内する', () => {
  assert.throws(() => findBrowser({ env: {}, canRun: () => false }), /見つかりません.*browserPath/);
});
