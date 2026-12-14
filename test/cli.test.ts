import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/sakura-cli.js', import.meta.url));
const home = mkdtempSync(join(tmpdir(), 'sakura-cli-'));
after(() => rmSync(home, { recursive: true, force: true }));

function run(...args: string[]) {
  return spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      HOME: home,
      APPDATA: home,
      XDG_CONFIG_HOME: home,
      XDG_STATE_HOME: home,
      XDG_CACHE_HOME: home,
    },
  });
}

test('ログイン前でも引数なしでヘルプを表示し、コマンド別にオプションを案内する', () => {
  const root = run();
  assert.equal(root.status, 0);
  assert.match(root.stdout, /sakura-cli/);
  const list = run('list', '--help');
  assert.equal(list.status, 0);
  assert.match(list.stdout, /--unread/);
  const show = run('help', 'show');
  assert.equal(show.status, 0);
  assert.match(show.stdout, /<ID>/);
  assert.doesNotMatch(show.stdout, /--unread/);
});

test('誤った引数はセッションの読み込みやブラウザ起動より先に拒否する', () => {
  for (const args of [
    ['show'],
    ['show', 'invalid'],
    ['show', '0123456789', '--unread'],
    ['login', '--json'],
    ['search'],
    ['search', '　'],
    ['list', 'extra'],
    ['completion', 'bash'],
    ['config'],
    ['unknown'],
  ]) {
    const result = run(...args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /Usage: sakura-cli/);
    assert.doesNotMatch(result.stderr, /ログインしてください|browserPath/);
  }
});

test('未ログインは認証エラーとし、JSON指定時も標準出力には何も出さない', () => {
  for (const args of [
    ['list', '--json'],
    ['show', '0123456789', '--json'],
  ]) {
    const result = run(...args);
    assert.equal(result.status, 3);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /sakura-cli login/);
  }
  const status = run('status', '--json');
  assert.equal(status.status, 3);
  assert.deepEqual(JSON.parse(status.stdout), { state: 'not_logged_in' });
});

test('設定に誤りがあっても設定先を確認でき、ログイン時は誤った設定を無視しない', () => {
  const file = join(
    home,
    ...(process.platform === 'darwin'
      ? ['Library', 'Preferences', 'sakura-cli']
      : process.platform === 'win32'
        ? ['sakura-cli', 'Config']
        : ['sakura-cli']),
    'config.json',
  );
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, '{"browserPath":"relative"}');
  assert.equal(run('config', 'path').stdout.trim(), file);
  const result = run('login');
  assert.equal(result.status, 4);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /browserPath/);
});
