# npmへのリリース手順

`@vict-lab/sakura-cli` の初回公開は、npmで `@vict-lab` に公開権限を持つメンテナーが手元で行います。2回目以降は、GitHubにバージョンタグをプッシュすると [GitHub Actions](https://github.com/virtual-ict-lab/sakura-cli/actions/workflows/publish.yml) が公開します。

## 初回のみ：0.1.0 を手元から公開する

[npmの仕様](https://docs.npmjs.com/cli/v11/commands/npm-trust/)では、Trusted Publisherを登録する前にパッケージを公開しておく必要があります。

1. `main` を最新にし、`git status --short` で作業中の変更がないことを確認します。
2. `npm login` でnpmにログインし、`npm whoami` で公開に使うアカウントを確認します。npmの組織 `@vict-lab` への参加と公開権限、アカウントの[二要素認証](https://docs.npmjs.com/configuring-two-factor-authentication/)を確認してください。
3. `npm test` でTypeScriptをビルドしてテストを実行し、その成果物をアーカイブにまとめます。`--ignore-scripts` を指定すると `prepack` は実行されないため、`npm test` が成功してから `npm pack` を実行してください。

   ```sh
   npm ci --ignore-scripts
   npm test
   npm pack --ignore-scripts
   npm publish ./vict-lab-sakura-cli-0.1.0.tgz --dry-run --access public --ignore-scripts
   ```

4. パッケージ名とバージョンが `@vict-lab/sakura-cli@0.1.0` であることを確認します。`dist/src/sakura-cli.js`、`dist/src/pages/login.html`、`completions/_sakura-cli` が含まれていれば、確認したアーカイブを公開します。

   ```sh
   npm publish ./vict-lab-sakura-cli-0.1.0.tgz --access public --ignore-scripts
   npm view @vict-lab/sakura-cli@0.1.0 version
   ```

手動で `0.1.0` を公開した後に `v0.1.0` タグをプッシュすると、同じバージョンの公開を再度試みます。タグによる公開は次のバージョンから始めてください。

## 次のリリース直前：Trusted Publisherを登録する

**登録後2日以内に、GitHub Actionsからの初回公開を成功させる必要があります。** 期限が切れた場合は、古い設定を削除して再登録します。

npmのパッケージ設定で「Trusted publishing」から「GitHub Actions」を選び、次の内容で登録します。

| 項目 | 設定値 |
| --- | --- |
| Organization or user | `virtual-ict-lab` |
| Repository | `sakura-cli` |
| Workflow filename | `publish.yml` |
| Environment name | 空欄 |
| Allowed actions | `npm publish` による直接公開を許可 |

GitHub Actionsは実行時に短時間だけ有効な認証情報を取得します。GitHub Secretsにnpmトークンを登録する必要はありません。詳しくは[npmのTrusted Publishingガイド](https://docs.npmjs.com/trusted-publishers/)を参照してください。

## 2回目以降：タグをプッシュして公開する

例として `0.1.0` から `0.1.1` に更新します。

1. 作業ブランチで `npm version patch --no-git-tag-version` を実行します。
2. `package.json` と `package-lock.json` の変更をPRに含め、テストが成功したら `main` にマージします。
3. リリースするコミットでバージョンを確認し、そのコミットにタグを付けてプッシュします。

   ```sh
   git switch main
   git pull --ff-only
   npm pkg get version
   git tag v0.1.1
   git push origin v0.1.1
   ```

4. GitHub Actionsで `publish` の成功を確認し、`npm view @vict-lab/sakura-cli@0.1.1 version` で公開結果を確認します。

### プレリリース版（dist-tag）を公開する

`latest` を更新せずにテスト版を公開したい場合は、プレリリース識別子付きのバージョンを使います。例として `0.1.1-beta.0` を `beta` タグで公開します。

1. 作業ブランチで `npm version prerelease --preid=beta --no-git-tag-version`（同じ識別子で番号を進める場合は `npm version prerelease --no-git-tag-version`）を実行します。
2. `package.json` と `package-lock.json` の変更をPRに含め、テストが成功したら `main` にマージします。
3. `main` の該当コミットに `v0.1.1-beta.0` タグを付けてプッシュします。
4. GitHub Actionsの完了後、`npm view @vict-lab/sakura-cli dist-tags` で `beta` に `0.1.1-beta.0` が割り当てられ、`latest` が変わっていないことを確認します。

`publish.yml` は `v数字.数字.数字`（`latest` として公開）または `v数字.数字.数字-<識別子>`（先頭の `<識別子>` を npm の `--tag` に指定して公開）の形式を受け付けます。プレリリースの `<識別子>` は英小文字から始まる英数字・ハイフン（`[a-z][a-z0-9-]*`）で、`latest` 以外の名前にしてください。また、タグが `package.json` のバージョンと一致し、コミットが `main` の履歴に含まれることを確認したうえで、PRと共通の `ci.yml` で検証したアーカイブを再ビルドせずに公開します。PRでは `ci.yml` だけを実行します。
