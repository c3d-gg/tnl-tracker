#!/usr/bin/env bash
#
# Publish the production build (dist/) to the `gh-pages` branch.
# Usage: npm run deploy   (runs `vite build` first, then this script)
#
# This is the manual deploy path used because the gh token lacks the `workflow`
# scope needed to push a GitHub Actions workflow. If that scope is added later,
# push .github/workflows/deploy.yml and let Actions deploy on push instead.
set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -d dist ]; then
  echo "dist/ not found — run 'npm run build' first." >&2
  exit 1
fi

REMOTE_URL="$(git config --get remote.origin.url)"
STAMP="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

cp -r dist/. "$TMP"/
# Prevent GitHub Pages' Jekyll processing from dropping files.
touch "$TMP/.nojekyll"

cd "$TMP"
git init -q -b gh-pages
git add -A
git -c user.name="gh-pages bot" -c user.email="noreply@github.com" \
  commit -qm "Deploy $STAMP"
git push -qf "$REMOTE_URL" gh-pages

echo "Published dist/ to gh-pages ($STAMP)."
