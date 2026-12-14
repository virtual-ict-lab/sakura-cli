#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# npm test already built dist/. Package that build without running prepack again.
archive=$(npm pack --ignore-scripts --silent --pack-destination "$tmp")
tar -tzf "$tmp/$archive" | grep -Fx 'package/dist/src/pages/login.html'
npm install --prefix "$tmp/cli" --ignore-scripts "$tmp/$archive"

cli="$tmp/cli/node_modules/.bin/sakura-cli"
test "$("$cli" --version)" = "$(node -p "require('./package.json').version")"
"$cli" list --help | grep -F -- '--unread'
"$cli" completion zsh | cmp - completions/_sakura-cli
for shell in bash fish; do
  "$cli" completion "$shell" | cmp - "completions/sakura-cli.$shell"
done

mv "$tmp/$archive" dist/sakura-cli.tgz
