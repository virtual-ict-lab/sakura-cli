import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { stripVTControlCharacters } from 'node:util';
import width from 'string-width';
import { formatRows, useColor } from '../src/terminal.js';

const items = [
  { id: '1234567890', unread: true, date: '4月1日', from: '学校🏫'.repeat(12), title: '連絡A' },
  { id: 'abcdef1234', unread: false, date: '12月15日', from: 'ABC', title: '連絡B' },
];

test('日付と送信元の表示幅を揃え、色を外しても開封状態が分かる', () => {
  const plain = formatRows(items, 72, false);
  const colored = formatRows(items, 72, true);
  assert.notEqual(colored[0], plain[0]);
  assert.deepEqual(colored.map(stripVTControlCharacters), plain);
  assert.match(plain[0], /未開封.*…/);
  assert.match(plain[1], /開封済/);
  assert.equal(width(plain[0].split('連絡')[0]), width(plain[1].split('連絡')[0]));
  for (const columns of [12, 35, 56, 80]) {
    const rows = formatRows(items, columns, false);
    for (const [index, row] of rows.entries()) {
      assert.ok(row.startsWith(items[index].id));
      for (const line of row.split('\n')) assert.ok(width(line) <= columns);
    }
  }
});

test('色の設定よりNO_COLORと出力先を優先する', () => {
  assert.equal(useColor('always', true, { NO_COLOR: '1' }), false);
  assert.equal(useColor('always', false, {}), false);
  assert.equal(useColor('never', true, {}), false);
  assert.equal(useColor('auto', true, { TERM: 'dumb' }), false);
  assert.equal(useColor('always', true, { TERM: 'dumb' }), true);
  assert.equal(useColor('auto', true, {}), true);
});

test('JSONとパイプ出力は省略も着色もせず、本文は直接出力する', () => {
  const module = new URL('../src/terminal.js', import.meta.url);
  const result = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `
    import {printList, printMessage} from '${module.href}';
    const items = ${JSON.stringify(items)};
    printList(items, true, 'always');
    printList(items, false, 'always');
    printMessage({...items[1], body: '本文'});
  `,
    ],
    { encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout.split('\n')[0]), items);
  assert.ok(result.stdout.includes(`  ${items[0].from}  連絡A`));
  assert.ok(result.stdout.endsWith('本文\n'));
  assert.equal(stripVTControlCharacters(result.stdout), result.stdout);
});
