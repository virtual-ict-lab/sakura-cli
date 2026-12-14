#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { Argument, Command, InvalidArgumentError } from '@commander-js/extra-typings';
import { configPath } from './config.js';
import { describeError, ExitCode } from './errors.js';
import { login } from './pages/login.js';
import { listMessages, readMessage, searchMessages, site } from './pages/messages.js';
import { withPage } from './session.js';
import { checkStatus } from './status.js';
import { cacheIds, clearIds, clearSession } from './storage.js';
import { ask, printList, printMessage } from './terminal.js';

const cli = new Command()
  .name('sakura-cli')
  .description('さくら連絡網（受信者用・非公式）')
  .helpOption('-h, --help', '使い方を表示')
  .helpCommand('help [command]', 'コマンドごとの使い方を表示')
  .showHelpAfterError()
  // サブコマンドにも引き継がれるよう、command() より先に設定する。
  .exitOverride((error) => process.exit(error.exitCode === 0 ? ExitCode.success : ExitCode.usage));

cli
  .command('login')
  .description('通知メールのリンクでログイン')
  .action(async () => {
    await withPage('login', async (page) => {
      await clearIds();
      await login(page);
    });
    console.log('ログインしました。sakura-cli list で連絡を確認できます。');
  });

cli
  .command('status')
  .description('ログイン状態を確認（連絡は開きません）')
  .option('--json', 'JSONで出力')
  .action(async (options) => {
    const { state, message, exitCode } = await checkStatus();
    if (options.json) console.log(JSON.stringify({ state }));
    if (exitCode !== ExitCode.success) console.error(message);
    else if (!options.json) console.log(message);
    process.exitCode = exitCode;
  });

cli
  .command('list')
  .description('最新の連絡を一覧表示（初期表示分）')
  .option('--unread', '未開封の連絡だけを表示')
  .option('--json', 'JSONで出力')
  .action((options) =>
    withPage('headless', async (page) => {
      const items = await listMessages(page, options.unread);
      await cacheIds(items);
      printList(items, options.json);
    }),
  );

cli
  .command('search')
  .description('一覧の初期表示分から、件名と送信元を検索（本文は検索せず、連絡も開きません）')
  .argument('<キーワード>', '空白で区切ると、すべての語を含む連絡に絞り込む', (value) => {
    if (!value.trim()) throw new InvalidArgumentError('キーワードを指定してください。');
    return value;
  })
  .option('--json', 'JSONで出力')
  .action((query, options) =>
    withPage('headless', async (page) => {
      printList(searchMessages(await listMessages(page), query), options.json);
    }),
  );

cli
  .command('show')
  .description('本文を表示（開封扱いになる場合があります）')
  .argument('<ID>', 'list または search に表示された連絡ID', (value) => {
    if (!/^[a-f0-9]{10}$/.test(value)) {
      throw new InvalidArgumentError('連絡IDは10桁の小文字の16進数で指定してください。');
    }
    return value;
  })
  .option('--json', 'JSONで出力')
  .action((id, options) =>
    withPage('headless', async (page) => {
      printMessage(await readMessage(page, id), options.json);
    }),
  );

cli
  .command('open')
  .description('マイページをブラウザで開く')
  .action(async () => {
    await withPage('interactive', async (page) => {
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

cli
  .command('completion')
  .description('シェルの補完スクリプトを出力')
  .addArgument(new Argument('<shell>', 'シェル名').choices(['zsh']))
  .action(async () => {
    process.stdout.write(await readFile(new URL('../../completions/_sakura-cli', import.meta.url)));
  });

if (process.argv.length === 2) cli.help();
cli.parseAsync().catch((error) => {
  const { message, exitCode } = describeError(error);
  console.error(message);
  process.exitCode = exitCode;
});
