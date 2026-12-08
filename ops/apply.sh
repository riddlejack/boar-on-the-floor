#!/bin/bash
# Runs ON THE MINI. Check out one commit, restart the service, and roll back if it does not come up.
#   ops/apply.sh <sha>
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck disable=SC1091
[ -f "$here/scripts/hosting.env" ] || { echo "missing scripts/hosting.env (copy scripts/hosting.env.example)" >&2; exit 1; }
. "$here/scripts/hosting.env"
sha="${1:?usage: apply.sh <sha>}"
code="$HOME/$MINI_CODE"
cd "$code"
prev="$(git rev-parse HEAD)"
git fetch -q "$HOME/$MINI_GIT" main
git checkout -q --detach "$sha"

up() {  # wait up to 30 s for the service to answer with the commit we expect
  local want="$1" i
  for i in $(seq 1 30); do
    if curl -fsS "http://127.0.0.1:$PORT/healthz" >/dev/null 2>&1 &&
       curl -fsS "http://127.0.0.1:$PORT/api/version" 2>/dev/null | grep -q "\"${want:0:7}" &&
       curl -fsS "http://127.0.0.1:$PORT/" 2>/dev/null | grep -qi "<title>"; then
      return 0
    fi
    sleep 1
  done
  return 1
}

launchctl kickstart -k "gui/$(id -u)/$SERVICE"
if up "$sha"; then
  echo "applied $(git rev-parse --short HEAD) at $PUBLIC_URL"
else
  echo "new commit did not come up; rolling back to ${prev:0:7}" >&2
  git checkout -q --detach "$prev"
  launchctl kickstart -k "gui/$(id -u)/$SERVICE"
  up "$prev" && echo "rolled back" >&2
  exit 1
fi
