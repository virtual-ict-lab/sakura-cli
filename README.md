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
| `npm run check` | BiomeでLint、書式、インポートの並び順を検査する |
| `npm run fix` | Biomeで書式を整え、安全に自動修正できる指摘を直す |
| `npm run typecheck` | `src/` と `test/` の型をチェックする |
| `npm run build` | TypeScriptをJavaScriptに変換し、ログイン画面のHTMLとともに `dist/` に出力する |
| `npm test` | ビルドして単体テストとPlaywrightの統合テストを実行する |

統合テストには自動検出できる Chromium または Google Chrome が必要です。架空の連絡と一時ディレクトリに保存したセッションを使い、公式サイトには接続しません。

Biomeの対象は `src/` と `test/` のTypeScript、`scripts/` の `.mjs` ファイルです。`npm run fix` の後に `npm run check` で残った指摘を確認してください。

`npm link` で登録したコマンドは `dist/` のファイルを使います。ソースを変更したら、もう一度 `npm run build` を実行してください。

npmのパッケージ名は `@vict-lab/sakura-cli` です。スコープのない `sakura-cli` は別のプロジェクトです。

### ブラウザを指定する

通常は設定不要です。`sakura-cli` は `PATH`、OSごとの標準的なインストール先の順に Chromium または Google Chrome を探します。

ブラウザを指定するには、次のコマンドで設定ファイルの場所を確認します。ファイルがまだなくてもパスを表示できます。

```sh
sakura-cli config path
```

表示された場所に `config.json` を作り、`browserPath` に実行ファイルの絶対パスを指定してください。Linuxでは通常 `~/.config/sakura-cli/config.json` です。`XDG_CONFIG_HOME` を設定している場合は、その下の `sakura-cli/config.json` を使います。

```json
{
  "browserPath": "/usr/bin/chromium"
}
```

macOSの指定例は `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`、Windowsの指定例は `"C:/Program Files/Google/Chrome/Application/chrome.exe"` です。

以前の環境変数 `SAKURA_CLI_BROWSER` は読み取りません。使っていた場合は、同じパスを `browserPath` に移してください。指定したファイルを実行できない場合はエラーで終了します。自動検出に戻すには `browserPath` を削除して `{}` にします。

### Tab補完を使う

使っているシェルに合わせて、次の行を設定ファイルに追加します。Zshでは `~/.zshrc` の `compinit` より後に追加してください。

```zsh
source <(sakura-cli completion zsh)
```

Bash（`~/.bashrc`）：

```bash
source <(sakura-cli completion bash)
```

Fish（`~/.config/fish/config.fish`）：

```fish
sakura-cli completion fish | source
```

PowerShell（`$PROFILE`）：

```powershell
sakura-cli completion powershell | Out-String | Invoke-Expression
```

補完のたびに `sakura-cli` が起動し、コマンドとオプションの定義から候補を返します。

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

端末では日付と未開封の連絡に色を付けます。表示幅に合わせて長い項目は `…` で省略し、狭い端末では複数行に分けます。IDは省略しません。JSONやパイプへの出力では色を付けず、全文を出力します。

`sakura-cli --no-color list` または空でない環境変数 `NO_COLOR` で色を無効にできます。どちらも `config.json` の `color` より優先します。`color` は `auto`（既定。`TERM=dumb` 以外の端末で着色）、`always`（端末なら着色）、`never`（常に無効）から選べます。

本文を読むには、行の先頭にある10桁のIDを指定します。

```sh
sakura-cli show ab01234567
```

対話端末では、1画面に収まらない本文を `less` で表示します。終了するには `q` を押します。`show ID --no-pager` を指定した場合や `less` がない場合、JSONやパイプに出力する場合は直接表示します。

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
| `sakura-cli config path` | 設定ファイルの場所を表示する |
| `sakura-cli completion <shell>` | `zsh`、`bash`、`fish`、`powershell` の補完スクリプトを出力する |
| `sakura-cli --help` | コマンドの使い方を表示する |
| `sakura-cli --version` | インストール済みのバージョンを表示する |

`sakura-cli list --help` や `sakura-cli help show` で、各コマンドの引数とオプションを確認できます。

処理がどこで止まったかを調べるには、`sakura-cli --verbose list --json` のように `--verbose` を指定します。設定の読み込みやブラウザの検出などの診断情報は標準エラー出力に表示されるため、標準出力のJSONと分けて扱えます。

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

[npmへのリリース手順（GitHub Wiki）](https://github.com/virtual-ict-lab/sakura-cli/wiki/Releasing)

### バージョンの指定

`main` に取り込んだコミットに Git タグを付けてプッシュします。事前に `package.json` や `package-lock.json` を更新する必要はありません。例えば `v0.1.2` は `0.1.2`（`latest`）、`v0.2.0-beta.1` は `0.2.0-beta.1`（`beta`）としてステージングされます。

タグから起動したCIはビルド前に両ファイルのバージョンを設定します。変更はCI環境内だけに反映されます。ステージングの直前に、検証済みのアーカイブ内のバージョンがタグと一致することを確認します。

### 変更履歴

バージョンタグをプッシュし、npmへのステージングが成功すると、`publish.yml` が `CHANGELOG.md` を生成して [GitHub Releases](https://github.com/virtual-ict-lab/sakura-cli/releases) の下書きにします。メンテナーは移行手順などを補い、npmでの承認と公開を確認してから下書きを公開してください。再実行時は同じタグの下書きや公開済みのリリースを上書きしません。

正式版では前回の正式版以降、プレリリース版では同じバージョンの先行版があればその公開分以降に `main` にマージしたPRを掲載します。起点には公開済みのGitHub Releaseだけを使います。初回の `0.1.0` にはタグがないため、PR #3 のマージ直後から集計します。

破壊的変更を含むPRには `breaking-change` ラベルを付けるか、タイトルを `feat!:` や `fix(cli)!:` で始めてください。GitHub CLIでログイン済みなら、タグを作る前に次のコマンドで内容を確認できます。

```sh
bash scripts/changelog.sh v0.1.1 HEAD
```
