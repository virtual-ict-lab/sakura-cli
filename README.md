# sakura-cli

さくら連絡網の通知をメールで受け取っている人向けの非公式CLIです。ターミナルで連絡の一覧や本文を読んだり、未開封の連絡だけをJSONで取得したりできます。

1. 初回は `sakura-cli login` でログインします。ログイン用メールは、登録したアドレスから空メールを送って取り寄せます。
2. `sakura-cli list` で連絡の一覧を表示します。
3. `sakura-cli show ID` で本文を開きます。**本文を開くと、開封扱いになる場合があります。**

初めて使うときは「連絡を読む」まで順に進めてください。ログイン状態が残っていれば、次回は `sakura-cli list` から始められます。

## インストール

Git、Node.js 20以上、npm、ChromiumまたはGoogle Chromeが必要です。`login` と `open` はブラウザのウィンドウを表示できる環境で実行してください。

```sh
git clone https://github.com/virtual-ict-lab/sakura-cli.git
cd sakura-cli
npm ci
npm run build
npm link
sakura-cli --help
```

`npm link` で `sakura-cli` コマンドを登録します。登録せずに試す場合は、ビルド後に `node dist/src/sakura-cli.js --help` を実行してください。

### 開発用コマンド

| コマンド | 内容 |
| --- | --- |
| `npm run typecheck` | `src/` と `test/` の型をチェックする |
| `npm run build` | TypeScriptをJavaScriptに変換し、ログイン画面のHTMLとともに `dist/` に出力する |
| `npm test` | ビルドしてテストを実行する |

`npm link` で登録したコマンドは `dist/` のファイルを使います。ソースを変更したら、もう一度 `npm run build` を実行してください。

npmのパッケージ名は `@vict-lab/sakura-cli` です。スコープのない `sakura-cli` は別のプロジェクトです。

### ブラウザを指定する

`sakura-cli` は、まず `PATH` にある Chromium または Google Chrome を探します。見つからなければ、Linuxでは `/usr/bin` など、macOSでは `Applications`、Windowsでは `Program Files` や `LOCALAPPDATA` の下を探します。

自動検出できない場合や使うブラウザを選びたい場合は、環境変数 `SAKURA_CLI_BROWSER` に実行ファイルの絶対パスを指定してください。指定したファイルが見つからない場合は、自動検出に切り替えずに終了します。

```sh
# Linux
export SAKURA_CLI_BROWSER=/usr/bin/chromium

# macOS
export SAKURA_CLI_BROWSER="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
```

```powershell
# Windows（PowerShell）
$env:SAKURA_CLI_BROWSER = "C:\Program Files\Google\Chrome\Application\chrome.exe"
```

### ZshでTab補完を使う

`compinit` の実行後に次の行を `~/.zshrc` で読み込むと、サブコマンドやオプションを補完できます。

```zsh
source <(sakura-cli completion zsh)
```

`sakura-cli show ` の後で Tab を押すと、直近の `sakura-cli list` に表示されたIDが候補になります。`list --unread` の直後は未開封のIDだけが対象です。補完時に通信は行いません。

CLIは候補のIDだけを `${XDG_CACHE_HOME:-$HOME/.cache}/sakura-cli/ids` に保存します。`login` と `logout` で候補を消去します。

## メールでログインする

`sakura-cli login` を実行するだけではメールは届きません。次の手順でログイン用URLとワンタイムパスコードを取得します。

1. さくら連絡網の通知を受け取っているアドレスから、`login@school-i.net` に空メールを送ります。
2. 返信の「マイページのご案内」を開き、ログイン用URLをコピーします。
3. ターミナルで `sakura-cli login` を実行します。
4. CLIが開いたウィンドウの入力欄にURLを貼り付け、「公式サイトを開く」を押します。
5. パスコードを求められたら、**URLと同じメールにあるワンタイムパスコード**を入力します。学校の登録手順書にある認証コードとは別です。

連絡一覧が表示されると、CLIがログイン状態を保存してウィンドウを閉じます。ターミナルに「ログインしました」と表示されたら完了です。

## 連絡を読む

```sh
sakura-cli list
```

表示例（架空の連絡）：

```text
ab01234567  未開封  2026/4/10(金) 15:30  さくら学校  保護者会のお知らせ
```

本文を読むには、行の先頭にある10桁のIDを指定します。

```sh
sakura-cli show ab01234567
```

`list` と `show` の対象は、マイページの連絡一覧を開いたときに表示される分だけです。「もっと見る」で追加される過去の連絡は、`sakura-cli open` でマイページを開いて確認してください。

## コマンド一覧

| コマンド | 操作 |
| --- | --- |
| `sakura-cli login` | ブラウザでログインし、セッションを保存する |
| `sakura-cli list` | ID、開封状況、日時、送信元、件名を表示する |
| `sakura-cli list --unread` | 未開封の連絡だけを表示する |
| `sakura-cli show ID` | 指定した連絡の本文を表示する |
| `sakura-cli open` | マイページを開く。操作を終えたらターミナルで Enter を押す |
| `sakura-cli logout` | このCLIが端末に保存したセッションを削除する |
| `sakura-cli completion zsh` | Zshの補完スクリプトを出力する |
| `sakura-cli --help` | コマンドの使い方を表示する |

オプションはサブコマンドの後に指定します。`sakura-cli list --help` や `sakura-cli help show` で、各コマンドの引数とオプションを確認できます。

### JSONで取得する

```sh
sakura-cli list --unread --json
sakura-cli show ab01234567 --json
```

`list --json` は `id`、`date`、`from`、`title`、`unread` を含むオブジェクトの配列を返します。対象がなければ `[]` です。`show --json` は `unread` の代わりに `body` を含むオブジェクトを1件返します。

### セッションの保存先

セッションは、次回もログイン状態を引き継ぐための情報です。CLIは `~/.local/state/sakura-cli/session.json` に保存します。`XDG_STATE_HOME` を設定している場合は、`$XDG_STATE_HOME/sakura-cli/session.json` に保存します。

## 困ったときは

| 症状 | 確認すること |
| --- | --- |
| 「マイページのご案内」が届かない | 送信済みフォルダで、登録したアドレスから空メールを送ったか確認します。迷惑メールフォルダも確認してください。 |
| ログインボタンを押しても画面が変わらない | ターミナルに公式サイトの警告や確認メッセージが出ていないか確認します。 |
| ログイン用URLの期限が切れた | もう一度空メールを送り、新しく届いたURLとパスコードを使います。 |
| `show` で連絡を特定できない | `sakura-cli list` で現在の一覧にIDがあるか確認します。 |

ログイン方法は[公式の利用者マニュアル](https://xn--y8jl1nm041aulav72g.jp/manual/articles/マイページへのログイン方法/)、メールの受信設定は[公式FAQ](https://xn--y8jl1nm041aulav72g.jp/faq/)を参照してください。

CLIの不具合は [GitHub Issues](https://github.com/virtual-ict-lab/sakura-cli/issues) に報告してください。ログイン用URL、パスコード、`session.json`、学校からの連絡内容は掲載しないでください。

## メンテナー向け

[npmへのリリース手順](RELEASING.md)
