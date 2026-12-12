import { parseArgs } from 'node:util';

export const help = `sakura-cli — さくら連絡網（受信者用・非公式）
  sakura-cli login            通知メールのリンクでログイン
  sakura-cli list [--unread]  最新の連絡を一覧表示（初期表示分）
  sakura-cli show ID          本文を表示（開封扱いになる場合があります）
  sakura-cli open             マイページをブラウザで開く
  sakura-cli logout           このCLIの保存済みセッションを削除
  sakura-cli completion zsh   Zshの補完スクリプトを出力
list / show は --json に対応。`;

export type BrowserCommand =
  | { command: 'login' | 'open' }
  | { command: 'list'; json?: boolean; unread?: boolean }
  | { command: 'show'; id: string; json?: boolean };

type Command = BrowserCommand | { command: 'help' } | { command: 'completion' } | { command: 'logout' };

export function parseCommand(args: string[]): Command {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      json: { type: 'boolean' },
      unread: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const [command, argument] = positionals;
  if (!command || values.help || command === 'help') return { command: 'help' };
  if (values.unread && command !== 'list') throw new Error(help);
  if (values.json && !['list', 'show'].includes(command)) throw new Error(help);

  switch (command) {
    case 'completion':
      if (positionals.length !== 2 || argument !== 'zsh') throw new Error(help);
      return { command };
    case 'show':
      if (positionals.length !== 2 || !/^[a-f0-9]{10}$/.test(argument)) throw new Error(help);
      return { command, id: argument, json: values.json };
    case 'login':
    case 'open':
    case 'list':
    case 'logout':
      if (positionals.length !== 1) throw new Error(help);
      return { command, ...values };
    default:
      throw new Error(help);
  }
}
