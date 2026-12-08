# Self-hosting

Boar on the Floor is designed as a small single-player service with no sign-in. It binds to `127.0.0.1` by default and pairs cleanly with a private network such as `tailscale serve`.

## Configuration

Copy the example config and edit it for your machine:

```bash
cp scripts/hosting.env.example scripts/hosting.env
```

`scripts/hosting.env` is gitignored so hostnames and tailnet URLs stay out of version control.

| Setting | Purpose |
|---|---|
| `MINI_HOST` | SSH host alias for your always-on Mac |
| `MINI_GIT` | Bare git repository path relative to `$HOME` on the server |
| `MINI_CODE` | Detached checkout directory the service runs from |
| `MINI_DATA` | Directory holding `boar.sqlite` and `server.log` |
| `SERVICE` | macOS `launchd` agent label (e.g. `com.example.boar`) |
| `PORT` | Local bind port (`127.0.0.1:8410`) |
| `SERVE_PORT` | Tailscale HTTPS port proxying to `PORT` |
| `PUBLIC_URL` | Private tailnet URL used by `scripts/notes.py` |

Every device shares that one SQLite database. Open tabs poll `/api/state?rev=<token>` every 8 seconds (and immediately on focus) to pick up answers from other devices. Answers recorded offline queue in `localStorage` and flush automatically once the server is reachable again.

## First-time setup (macOS + Tailscale)

```bash
scripts/bootstrap-mini.sh
```

This creates the bare repo, checkout, data directory, `launchd` agent (`~/Library/LaunchAgents/$SERVICE.plist`), and a tailnet-only `tailscale serve` entry.

## Deploy updates

With changes committed locally:

```bash
scripts/deploy.sh            # runs tests, pushes, applies, rolls back if health checks fail
scripts/deploy.sh --check    # compare live commit with local HEAD
```

`ops/apply.sh` runs on the host: it checks out the new commit, restarts the `launchd` service, and waits up to 30 seconds for `/healthz` and `/api/version` to report the expected commit before rolling back on failure.

## Maintenance

```bash
launchctl kickstart -k gui/$(id -u)/$SERVICE          # restart service
tail -f ~/$MINI_DATA/server.log                       # inspect logs
cp ~/$MINI_DATA/boar.sqlite ~/$MINI_DATA/boar-$(date +%F).sqlite  # backup progress
```

To stop and remove the service:

```bash
launchctl bootout gui/$(id -u)/$SERVICE
/Applications/Tailscale.app/Contents/MacOS/Tailscale serve --https=$SERVE_PORT off
```
