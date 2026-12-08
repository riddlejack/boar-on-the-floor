#!/bin/bash
# Runs ON THE MACBOOK. Push the current commit to the mini and apply it.
#   scripts/deploy.sh            deploy HEAD
#   scripts/deploy.sh --check    say what is live and whether it matches HEAD
set -euo pipefail
cd "$(dirname "$0")/.."
# shellcheck disable=SC1091
[ -f scripts/hosting.env ] || { echo "missing scripts/hosting.env (copy scripts/hosting.env.example)" >&2; exit 1; }
. scripts/hosting.env
sha="$(git rev-parse HEAD)"
if [ "${1:-}" = "--check" ]; then
  live="$(ssh "$MINI_HOST" "curl -fsS http://127.0.0.1:$PORT/api/version" || true)"
  echo "live: $live   head: ${sha:0:7}"
  exit 0
fi
if [ -n "$(git status --porcelain)" ]; then
  echo "uncommitted changes; commit first" >&2; exit 1
fi
python3 -m unittest discover -s tests -q
if ls tests/*.test.mjs >/dev/null 2>&1; then node --test tests/*.test.mjs >/dev/null; fi
git push -q "$MINI_HOST:$MINI_GIT" HEAD:refs/heads/main
# apply.sh on the mini is the copy from the previous deploy; it checks out and verifies the new commit
ssh "$MINI_HOST" "\$HOME/$MINI_CODE/ops/apply.sh $sha"
