import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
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

test('ログイン前でもパッケージのバージョンを表示する', () => {
  const result = run('--version');
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), createRequire(import.meta.url)('../../package.json').version);
  assert.equal(result.stderr, '');
  assert.match(run('--help').stdout, /--version/);
});

test('診断の有無でJSONの標準出力と終了コードを変えない', () => {
  const plain = run('list', '--json');
  const verbose = run('--verbose', 'list', '--json');
  assert.equal(verbose.status, plain.status);
  assert.equal(verbose.stdout, '');
  assert.equal(verbose.stdout, plain.stdout);
  assert.equal(verbose.stderr, `[sakura-cli] セッションの読み込み\n${plain.stderr}`);
});

test('誤った引数はセッションの読み込みやブラウザ起動より先に拒否する', () => {
  for (const args of [
    ['show'],
    ['show', 'invalid'],
    ['show', '0123456789', '--unread'],
    ['login', '--json'],
    ['list', 'extra'],
    ['completion', 'unknown'],
  ]) {
    const result = run(...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /Usage: sakura-cli/);
    assert.doesNotMatch(result.stderr, /ログインしてください|browserPath/);
  }
});

function candidates(...words: string[]) {
  const result = run('complete', '--', ...words);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  return result.stdout
    .split('\n')
    .filter((line) => line.includes('\t'))
    .map((line) => line.split('\t')[0]);
}

test('ログイン前でもCommanderのサブコマンド、選択肢、オプションを補完できる', () => {
  assert.deepEqual(candidates('config', 'p'), ['path']);
  assert.deepEqual(candidates('completion', 'f'), ['fish']);
  assert.deepEqual(candidates('list', '--un'), ['--unread']);
  assert.deepEqual(candidates('--vers'), ['--version']);
  assert.deepEqual(candidates('show', '--no-p'), ['--no-pager']);
});

test('showの補完は直近のキャッシュから正しい形式のIDだけを返す', () => {
  const ids = join(home, 'sakura-cli', 'ids');
  assert.deepEqual(candidates('show', ''), []);
  mkdirSync(dirname(ids), { recursive: true });
  writeFileSync(ids, 'ab01234567\ninvalid\n123456789a\n');
  assert.deepEqual(candidates('show', ''), ['ab01234567', '123456789a']);
  assert.deepEqual(candidates('--verbose', 'show', '--json', 'ab'), ['ab01234567']);
  assert.deepEqual(candidates('show', 'ab01234567', ''), []);
  writeFileSync(ids, 'fedcba9876\n');
  assert.deepEqual(candidates('show', ''), ['fedcba9876']);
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
  assert.equal(result.status, 1);
  assert.match(result.stderr, /browserPath/);
  const secret =
    'https://example.invalid/login?cookie=fake&passcode=123456&to=架空の宛名&body=架空の本文';
  writeFileSync(file, JSON.stringify({ browserPath: secret }));
  const verbose = run('login', '--verbose');
  assert.match(verbose.stderr, /設定の読み込み[\s\S]*ブラウザの検出/);
  assert.doesNotMatch(verbose.stderr, /https:|cookie|123456|架空の宛名|架空の本文/);
});
