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

`list`、`search`、`show` の対象は、マイページの連絡一覧を開いたときに表示される分だけです。「もっと見る」で追加される過去の連絡は、`sakura-cli open` でマイページを開いて確認してください。

### 連絡を検索する

```sh
sakura-cli search "休講"
sakura-cli search "保護者会 さくら学校"
```

件名と送信元にキーワードを含む連絡を、`list` と同じ形式で表示します。空白で区切ると、すべての語を含む連絡に絞り込みます。全角と半角、大文字と小文字は区別しません。

本文は検索しません。検索だけで連絡が開封扱いになることもありません。見つかった連絡は `sakura-cli show ID` で読めます。

## コマンド一覧

| コマンド | 操作 |
| --- | --- |
| `sakura-cli login` | ブラウザでログインし、セッションを保存する |
| `sakura-cli status` | 保存したセッションが今も使えるか確認する。連絡は開かない |
| `sakura-cli list` | ID、開封状況、日時、送信元、件名を表示する |
| `sakura-cli list --unread` | 未開封の連絡だけを表示する |
| `sakura-cli search キーワード` | 件名と送信元から連絡を検索する。本文は検索しない |
| `sakura-cli show ID` | 指定した連絡の本文を表示する |
| `sakura-cli open` | マイページを開く。操作を終えたらターミナルで Enter を押す |
| `sakura-cli logout` | このCLIが端末に保存したセッションを削除する |
| `sakura-cli config path` | 設定ファイルの場所を表示する |
| `sakura-cli completion zsh` | Zshの補完スクリプトを出力する |
| `sakura-cli --help` | コマンドの使い方を表示する |

オプションはサブコマンドの後に指定します。`sakura-cli list --help` や `sakura-cli help show` で、各コマンドの引数とオプションを確認できます。

### JSONで取得する

```sh
sakura-cli list --unread --json
sakura-cli search "休講" --json
sakura-cli show ab01234567 --json
```

`list --json` は `id`、`date`、`from`、`title`、`unread` を含むオブジェクトの配列を返します。`search --json` も同じ形式です。どちらも対象がなければ `[]` を返します。`show --json` は `unread` の代わりに `body` を含むオブジェクトを1件返します。

### ログイン状態を確認する

```sh
sakura-cli status --json
```

公式サイトの一覧ページを読み込んで判定し、`{"state":"authenticated"}` のように返します。本文は開かず、認証情報も表示しません。

| `state` | 意味 | 終了コード |
| --- | --- | --- |
| `authenticated` | ログイン中 | `0` |
| `not_logged_in` | 利用できるセッションが保存されていない | `3` |
| `expired` | セッションの期限が切れている | `3` |
| `network_error` | 通信に失敗し、確認できない | `5` |
| `unknown` | 画面の変更やタイムアウトなどで判定できない | `1` |

ログイン中でなければ、理由を標準エラー出力に表示します。設定の誤りやブラウザの未検出では `state` を出力せず、終了コード `4` で終了します。

### 終了コード

スクリプトからは、エラーの文言ではなく終了コードで結果を判別してください。

| コード | 意味 |
| --- | --- |
| `0` | 成功。一覧が空の場合や、検索で該当する連絡がない場合も含む |
| `1` | その他のエラー。タイムアウトなど、原因を特定できない場合も含む |
| `2` | コマンドや引数の誤り |
| `3` | 未ログイン、またはセッションの期限切れ |
| `4` | 設定の誤り、またはブラウザが見つからない |
| `5` | 通信失敗 |
| `6` | 指定したIDの連絡が一覧にない |

エラーメッセージは標準エラー出力に表示します。`--json` を指定しても、標準出力にエラーメッセージは混ざりません。

### セッションの保存先

セッションは、次回もログイン状態を引き継ぐための情報です。CLIは `~/.local/state/sakura-cli/session.json` に保存します。`XDG_STATE_HOME` を設定している場合は、`$XDG_STATE_HOME/sakura-cli/session.json` に保存します。

## AIエージェントから使う

npmパッケージには、連絡の一覧確認・検索・要約の手順をまとめたAgent Skill（[`skills/sakura-cli/SKILL.md`](skills/sakura-cli/SKILL.md)）が入っています。エージェントを使うフォルダーで次のコマンドを実行すると、[`skills`](https://www.npmjs.com/package/skills) がスキルを登録します。

```sh
npm install @vict-lab/sakura-cli
npx skills sync -y
```

登録先を指定する場合は、`npx skills sync -a claude-code -y` のようにエージェント名を付けます。パッケージを更新したら、`npx skills sync -y` をもう一度実行してください。

Google ChromeまたはChromiumが必要です。初回は、[メールでログインする](#メールでログインする)の手順で、自分のターミナルから `npx @vict-lab/sakura-cli login` を実行してください。ログイン用URLとパスコードは、エージェントとのチャットに貼らないでください。

ログインしたら、次のように頼めます。

- 「学校から新しい連絡来てる？」
- 「休講の連絡を探して」
- 「保護者会のお知らせを要約して」

未開封の連絡は、開封扱いになる場合があるため、エージェントが本文を開く前に確認するよう指示しています。読み取った連絡の内容は、利用しているAIサービスに送信されます。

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

### 変更履歴

バージョンタグをプッシュし、npmへのステージングが成功すると、`publish.yml` が `CHANGELOG.md` を生成して [GitHub Releases](https://github.com/virtual-ict-lab/sakura-cli/releases) の下書きにします。メンテナーは移行手順などを補い、npmでの承認と公開を確認してから下書きを公開してください。再実行時は同じタグの下書きや公開済みのリリースを上書きしません。

正式版では前回の正式版以降、プレリリース版では同じバージョンの先行版があればその公開分以降に `main` にマージしたPRを掲載します。起点には公開済みのGitHub Releaseだけを使います。初回の `0.1.0` にはタグがないため、PR #3 のマージ直後から集計します。

破壊的変更を含むPRには `breaking-change` ラベルを付けるか、タイトルを `feat!:` や `fix(cli)!:` で始めてください。GitHub CLIでログイン済みなら、タグを作る前に次のコマンドで内容を確認できます。

```sh
bash scripts/changelog.sh v0.1.1 HEAD
```
