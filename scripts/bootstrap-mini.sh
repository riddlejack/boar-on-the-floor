#!/bin/bash
# Runs ON THE MACBOOK, once. Creates the repo, checkout, data folder, launchd agent and the
# tailnet-only `tailscale serve` entry on the mini. Touches nothing that belongs to Study Hub.
set -euo pipefail
cd "$(dirname "$0")/.."
# shellcheck disable=SC1091
[ -f scripts/hosting.env ] || { echo "missing scripts/hosting.env (copy scripts/hosting.env.example)" >&2; exit 1; }
. scripts/hosting.env
sha="$(git rev-parse HEAD)"
ssh "$MINI_HOST" "test -d \$HOME/$MINI_GIT || git init -q --bare \$HOME/$MINI_GIT"
git push -q "$MINI_HOST:$MINI_GIT" HEAD:refs/heads/main
ssh "$MINI_HOST" bash -s -- "$MINI_GIT" "$MINI_CODE" "$MINI_DATA" "$SERVICE" "$PORT" "$SERVE_PORT" "$sha" <<'REMOTE'
set -euo pipefail
git_dir="$HOME/$1"; code="$HOME/$2"; data="$HOME/$3"; service="$4"; port="$5"; serve_port="$6"; sha="$7"
mkdir -p "$data"
if [ ! -d "$code/.git" ]; then git clone -q "$git_dir" "$code"; fi
cd "$code" && git fetch -q "$git_dir" main && git checkout -q --detach "$sha"
plist="$HOME/Library/LaunchAgents/$service.plist"
cat > "$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$service</string>
  <key>ProgramArguments</key><array><string>/usr/bin/python3</string><string>$code/server/app.py</string></array>
  <key>EnvironmentVariables</key><dict>
    <key>PORT</key><string>$port</string>
    <key>BOAR_BIND</key><string>127.0.0.1</string>
    <key>BOAR_DATA</key><string>$data</string>
  </dict>
  <key>WorkingDirectory</key><string>$code</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>$data/server.log</string>
  <key>StandardErrorPath</key><string>$data/server.log</string>
</dict></plist>
PLIST
launchctl bootout "gui/$(id -u)/$service" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$plist"
for i in $(seq 1 20); do curl -fsS "http://127.0.0.1:$port/healthz" >/dev/null 2>&1 && break; sleep 1; done
curl -fsS "http://127.0.0.1:$port/api/version"; echo
ts=/Applications/Tailscale.app/Contents/MacOS/Tailscale
"$ts" serve --bg --https="$serve_port" "http://127.0.0.1:$port"
"$ts" serve status
REMOTE
echo "bootstrapped. $PUBLIC_URL"
