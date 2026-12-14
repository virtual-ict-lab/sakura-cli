import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { loadConfig } from '../src/config.js';

test('設定がなければ自動検出し、指定されたパスの空白は保持する', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'sakura-config-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'config.json');
  assert.deepEqual(await loadConfig(file), {});
  await writeFile(file, '{}');
  assert.deepEqual(await loadConfig(file), {});
  await writeFile(file, '{"browserPath":"/opt/Google Chrome"}');
  assert.deepEqual(await loadConfig(file), { browserPath: '/opt/Google Chrome' });
  await writeFile(file, '{"color":"never"}');
  assert.deepEqual(await loadConfig(file), { color: 'never' });
});

test('不正なJSONや設定項目の誤記は設定先を添えて通知する', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'sakura-config-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'config.json');
  for (const content of [
    '{',
    'null',
    '{"browserPat":"/bin/example"}',
    '{"browserPath":false}',
    '{"browserPath":""}',
    '{"color":"invalid"}',
  ]) {
    await writeFile(file, content);
    await assert.rejects(loadConfig(file), /config\.json: .*?(JSON|browserPath)/);
  }
});
