#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import tab from '@bomb.sh/tab/commander';
import { Command, InvalidArgumentError } from '@commander-js/extra-typings';
import { Command as Commander } from 'commander';
import { configPath } from './config.js';
import { login } from './pages/login.js';
import { listMessages, readMessage, site } from './pages/messages.js';
import { withPage } from './session.js';
import { cachedIds, cacheIds, clearIds, clearSession, messageId } from './storage.js';
import { ask, printList, printMessage } from './terminal.js';

const cli = new Command()
  .name('sakura-cli')
  .version(
    createRequire(import.meta.url)('../../package.json').version,
    '-V, --version',
    'バージョンを表示',
  )
  .option('--verbose', '処理の進み具合を標準エラー出力に表示')
  .option('--no-color', '色を付けずに表示')
  .description('さくら連絡網（受信者用・非公式）')
  .helpOption('-h, --help', '使い方を表示')
  .helpCommand('help [command]', 'コマンドごとの使い方を表示')
  .showHelpAfterError();

cli
  .command('login')
  .description('通知メールのリンクでログイン')
  .action(async () => {
    await withPage('login', cli.opts(), async (page) => {
      await clearIds();
      await login(page);
    });
    console.log('ログインしました。sakura-cli list で連絡を確認できます。');
  });

cli
  .command('list')
  .description('最新の連絡を一覧表示（初期表示分）')
  .option('--unread', '未開封の連絡だけを表示')
  .option('--json', 'JSONで出力')
  .action((options) =>
    withPage('headless', cli.opts(), async (page, config) => {
      const items = await listMessages(page, options.unread);
      await cacheIds(items);
      printList(items, options.json, cli.opts().color === false ? 'never' : config.color);
    }),
  );

cli
  .command('show')
  .description('本文を表示（開封扱いになる場合があります）')
  .argument('<ID>', 'sakura-cli list に表示された連絡ID', (value) => {
    if (!messageId.test(value)) {
      throw new InvalidArgumentError('連絡IDは10桁の小文字の16進数で指定してください。');
    }
    return value;
  })
  .option('--json', 'JSONで出力')
  .option('--no-pager', 'ページャーを使わずに本文を表示')
  .action(async (id, options) => {
    const item = await withPage('headless', cli.opts(), (page) => readMessage(page, id));
    printMessage(item, options.json, options.pager);
  });

cli
  .command('open')
  .description('マイページをブラウザで開く')
  .action(async () => {
    await withPage('interactive', cli.opts(), async (page) => {
      await page.goto(`${site}/home/`);
      await ask('操作が終わったらここで Enter: ');
    });
    console.log('セッションを保存しました。');
  });

cli
  .command('logout')
  .description('このCLIの保存済みセッションを削除')
  .action(async () => {
    await clearSession();
    console.log('保存済みセッションを削除しました。');
  });

cli
  .command('config')
  .description('設定ファイルの場所を確認')
  .command('path')
  .description('config.json の絶対パスを表示')
  .action(() => console.log(configPath));

// extra-typings は Commander の実装を再エクスポートするが、型定義は異なる。
if (!(cli instanceof Commander)) throw new TypeError('Commanderの読み込みに失敗しました。');
registerCompletion(cli);

function registerCompletion(program: Commander) {
  const completion = tab(program, { completionCommandName: 'completion' });
  // tab 0.0.24 の Bash 版は入力を eval するため、引数を配列のまま渡す。
  const description = 'シェルの補完スクリプトを出力';
  program.commands
    .find((cmd) => cmd.name() === 'completion')
    ?.description(description)
    .action(async (shell: string) => {
      if (shell === 'bash') {
        process.stdout.write(
          await readFile(new URL('../../completions/sakura-cli.bash', import.meta.url)),
        );
      } else {
        completion.setup(program.name(), program.name(), shell);
      }
    });
  const setup = completion.commands.get('completion');
  if (setup) setup.description = description;
  completion.commands.get('show')?.argument('ID', (complete) => {
    for (const id of cachedIds()) complete(id, '');
  });
}

if (process.argv.length === 2) cli.help();
cli.parseAsync().catch((error) => {
  console.error(
    error.name === 'TimeoutError'
      ? '表示がタイムアウトしました。sakura-cli open で画面を確認してください。'
      : error.message,
  );
  process.exitCode = 1;
});
