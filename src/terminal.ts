import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import pc from 'picocolors';
import width from 'string-width';
import type { Config } from './config.js';
import type { Message, MessageSummary } from './pages/messages.js';

export function clean(text: string) {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: 改行以外の制御文字を端末に出力しないために検出する。
  return text.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, ' ').trim();
}

export async function ask(prompt: string) {
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  try {
    return await rl.question(prompt);
  } finally {
    rl.close();
  }
}

export function useColor(mode: Config['color'], tty: boolean, env: NodeJS.ProcessEnv) {
  if (!tty || mode === 'never' || env.NO_COLOR) return false;
  return mode === 'always' || env.TERM !== 'dumb';
}

const graphemes = new Intl.Segmenter('ja', { granularity: 'grapheme' });

function truncate(value: string, size: number) {
  if (width(value) <= size) return value;
  let used = width('…');
  for (const { segment, index } of graphemes.segment(value)) {
    used += width(segment);
    if (used > size) return `${value.slice(0, index)}…`;
  }
  return value;
}

function column(value: string, size: number) {
  const text = truncate(value, size);
  return text + ' '.repeat(Math.max(0, size - width(text)));
}

export function formatRows(items: MessageSummary[], columns: number, color: boolean) {
  const colors = pc.createColors(color);
  const rows = items.map(({ id, unread, date, from, title }) => ({
    id,
    unread,
    date: date.replaceAll('\n', ' '),
    from: from.replaceAll('\n', ' '),
    title: title.replaceAll('\n', ' '),
  }));
  // ID、開封状態、4か所の区切りに計24桁を使う。
  const space = columns - 24;
  const dateWidth = Math.min(
    Math.max(...rows.map((row) => width(row.date))),
    Math.floor(space * 0.45),
  );
  const fromWidth = Math.min(
    Math.max(...rows.map((row) => width(row.from))),
    Math.floor(space * 0.3),
  );
  return rows.map(({ id, unread, date, from, title }) => {
    const status = unread ? colors.bold(colors.yellow('未開封')) : '開封済';
    if (columns < 56) {
      const heading = columns < 18 ? `${id}\n${status}` : `${id}  ${status}`;
      return `${heading}\n${colors.cyan(truncate(date, columns))}\n${truncate(from, columns)}\n${truncate(title, columns)}`;
    }
    return [
      id,
      status,
      colors.cyan(column(date, dateWidth)),
      column(from, fromWidth),
      truncate(title, space - dateWidth - fromWidth),
    ].join('  ');
  });
}

export function printList(items: MessageSummary[], json = false, mode: Config['color'] = 'auto') {
  if (json) return console.log(JSON.stringify(items));
  if (!items.length) return console.log('該当する連絡はありません。');
  if (process.stdout.isTTY) {
    const color = useColor(mode, true, process.env);
    for (const row of formatRows(items, process.stdout.columns || 80, color)) console.log(row);
    return;
  }
  for (const item of items) {
    const status = item.unread ? '未開封' : '開封済';
    console.log(`${item.id}  ${status}  ${item.date}  ${item.from}  ${item.title}`);
  }
}

export function printMessage(item: Message, json = false, pager = true) {
  if (json) return console.log(JSON.stringify(item));
  const text = `${item.title}\n${item.from}  ${item.date}\n\n${item.body}`;
  if (pager && process.stdout.isTTY && process.stdin.isTTY && process.env.TERM !== 'dumb') {
    // less -F は1画面に収まる場合にそのまま終了する。
    const result = spawnSync('less', ['-F', '-X'], {
      input: `${text}\n`,
      stdio: ['pipe', 'inherit', 'inherit'],
    });
    if (result.status === 0 || result.signal) return;
  }
  console.log(text);
}
