#!/usr/bin/env bash
set -euo pipefail

tag=${1:?Usage: bash scripts/changelog.sh vX.Y.Z [commit]}
target=${2:-$tag}
repo=${GITHUB_REPOSITORY:-virtual-ict-lab/sakura-cli}

# 0.1.0 was published without a tag. Start after the merge of #3.
base=8eb69bec350b4650f8843993346eb4ae027e81b6
releases=$(gh api --paginate "repos/$repo/releases?per_page=100" \
  --jq '.[] | select(.draft == false) | .tag_name')
while read -r candidate; do
  [[ "$candidate" != "$tag" ]] || continue
  # Stable releases include changes from all intervening prereleases.
  if [[ ! "$candidate" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    [[ "$tag" == *-* && "$candidate" == "${tag%%-*}"-* ]] || continue
  fi
  ref="refs/tags/$candidate"
  if git merge-base --is-ancestor "$ref" "$target" && git merge-base --is-ancestor "$base" "$ref"; then
    base=$ref
  fi
done <<< "$releases"

commits=$(git rev-list --first-parent "$base..$target")
gh api --paginate "repos/$repo/pulls?state=closed&base=main&per_page=100" \
  --jq '.[] | select(.merged_at) | {number, title, merge_commit_sha, labels: [.labels[].name]}' |
  jq -sr --arg commits "$commits" --arg tag "$tag" '
    def breaking:
      (.labels | index("breaking-change")) or (.title | test("^[a-z]+(\\([^)]*\\))?!:"));
    def section($name; $items):
      if ($items | length) > 0 then
        "## \($name)\n", ($items[] | "- \(.title) (#\(.number))"), ""
      else empty end;
    ($commits | split("\n")) as $range |
    map(select(.merge_commit_sha as $sha | $range | index($sha))) | unique_by(.number) |
    "# \($tag)\n",
    section("破壊的変更"; map(select(breaking))),
    section("その他の変更"; map(select(breaking | not))),
    if length == 0 then "対象のPRはありません。" else empty end
  '
