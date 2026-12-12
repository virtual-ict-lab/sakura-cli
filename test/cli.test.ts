import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, test } from 'node:test';

const cli = fileURLToPath(new URL('../src/sakura-cli.js', import.meta.url));
const home = mkdtempSync(join(tmpdir(), 'sakura-cli-'));
after(() => rmSync(home, { recursive: true, force: true }));

function run(...args: string[]) {
  return spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8',
    env: { ...process.env, XDG_STATE_HOME: home, XDG_CACHE_HOME: home, SAKURA_CLI_BROWSER: 'invalid' },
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
  for (const args of [['show'], ['show', 'invalid'], ['show', '0123456789', '--unread'],
    ['login', '--json'], ['list', 'extra'], ['completion', 'bash']]) {
    const result = run(...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /Usage: sakura-cli/);
    assert.doesNotMatch(result.stderr, /ログインしてください|SAKURA_CLI_BROWSER/);
  }
});
