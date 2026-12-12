import { createInterface } from 'node:readline/promises';

export function clean(text) {
  return text.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, ' ').trim();
}

export async function ask(prompt) {
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  try {
    return await rl.question(prompt);
  } finally {
    rl.close();
  }
}

export function printList(items, json) {
  if (json) return console.log(JSON.stringify(items));
  if (!items.length) return console.log('該当する連絡はありません。');
  for (const item of items) {
    const status = item.unread ? '未開封' : '開封済';
    console.log(`${item.id}  ${status}  ${item.date}  ${item.from}  ${item.title}`);
  }
}

export function printMessage(item, json) {
  if (json) return console.log(JSON.stringify(item));
  console.log(`${item.title}\n${item.from}  ${item.date}\n\n${item.body}`);
}
