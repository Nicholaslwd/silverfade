#!/bin/bash
# Copies the last commit into the separate publishing repository as one new
# commit, without this repository's history. Does not upload anything.
#   scripts/publish.sh /path/to/publishing-repo
set -euo pipefail
cd "$(dirname "$0")/.."
dest="${1:?Give the path of the publishing repository}"

[ -d "$dest/.git" ] || { echo "$dest is not a git repository"; exit 1; }
[ "$(cd "$dest" && pwd -P)" != "$(pwd -P)" ] || { echo "That is this repository"; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "Commit your changes first"; exit 1; }
[ -z "$(git -C "$dest" status --porcelain)" ] || { echo "$dest has uncommitted changes"; exit 1; }

listed="$(sed -n '/^const FILES = \[/,/^\];/p' web/sw.js | sed -n 's/^  "\(.*\)",*$/\1/p' | grep -v '^\./$' | sort)"
actual="$(cd web && git ls-files | grep -v '^sw\.js$' | sort)"
if [ "$listed" != "$actual" ]; then
  echo "FILES in web/sw.js does not match web/:"
  diff <(echo "$listed") <(echo "$actual") || true
  exit 1
fi

git -C "$dest" rm -rq --ignore-unmatch .
git archive HEAD | tar -x -C "$dest"
version="$(date -u +%Y%m%d%H%M%S)"
sed -i.bak "s/^const VERSION = \"dev\";/const VERSION = \"$version\";/" "$dest/web/sw.js" && rm "$dest/web/sw.js.bak"
grep -q "VERSION = \"$version\"" "$dest/web/sw.js" || { echo "Could not set the version"; exit 1; }
git -C "$dest" add -A
git -C "$dest" commit -qm "Release $version"
echo "Prepared release $version in $dest (not uploaded)"
