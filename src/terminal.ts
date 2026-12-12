import { createInterface } from 'node:readline/promises';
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

export function printList(items: MessageSummary[], json = false) {
  if (json) return console.log(JSON.stringify(items));
  if (!items.length) return console.log('該当する連絡はありません。');
  for (const item of items) {
    const status = item.unread ? '未開封' : '開封済';
    console.log(`${item.id}  ${status}  ${item.date}  ${item.from}  ${item.title}`);
  }
}

export function printMessage(item: Message, json = false) {
  if (json) return console.log(JSON.stringify(item));
  console.log(`${item.title}\n${item.from}  ${item.date}\n\n${item.body}`);
}
