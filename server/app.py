#!/usr/bin/env python3
"""Boar on the Floor: the whole server. Standard library only, Python 3.9+.

Serves web/ and a small JSON API that stores one player's progress and his notes in SQLite.
There is no sign-in: it binds to 127.0.0.1 and is meant to sit behind
`tailscale serve` (tailnet only). See HOSTING.md.

  PORT        port to listen on (default 8410)
  BOAR_BIND   address to bind (default 127.0.0.1)
  BOAR_DATA   folder for boar.sqlite (default ./data)
"""
import gzip
import json
import mimetypes
import os
import sqlite3
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, "web")
DATA = os.environ.get("BOAR_DATA") or os.path.join(ROOT, "data")
PORT = int(os.environ.get("PORT", "8410"))
BIND = os.environ.get("BOAR_BIND", "127.0.0.1")
MAX_BODY = 2 * 1024 * 1024

SCHEMA = """
CREATE TABLE IF NOT EXISTS items (
  id    TEXT PRIMARY KEY,      -- content id, e.g. s02e07-f13, or L:<list>, W:<wall>
  state TEXT NOT NULL,         -- JSON the client owns (box, due, counts)
  t     INTEGER NOT NULL       -- client timestamp (ms) of the last change; newest wins
);
CREATE TABLE IF NOT EXISTS attempts (
  n      INTEGER PRIMARY KEY AUTOINCREMENT,
  cid    TEXT UNIQUE,          -- client-made id, so a retried send is stored once
  at     INTEGER NOT NULL,     -- ms since epoch
  item   TEXT NOT NULL,
  kind   TEXT NOT NULL,        -- fact | list | person | quote | poorly | beat | order | wall
  mode   TEXT NOT NULL,        -- the screen it was played on
  right  INTEGER NOT NULL,     -- 1 right, 0 wrong
  near   INTEGER NOT NULL DEFAULT 0,
  how    TEXT,                 -- e.g. hard, second, overturned
  ms     INTEGER,              -- time taken, if known
  detail TEXT,                 -- small JSON, optional
  dev    TEXT                  -- the device it was answered on: iPhone, Mac, ...
);
CREATE INDEX IF NOT EXISTS attempts_at ON attempts(at);
CREATE INDEX IF NOT EXISTS attempts_item ON attempts(item);
CREATE TABLE IF NOT EXISTS kv (
  key   TEXT PRIMARY KEY,      -- settings, retired, best:<mode>, ...
  value TEXT NOT NULL,         -- JSON
  t     INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS notes (
  n       INTEGER PRIMARY KEY AUTOINCREMENT,
  cid     TEXT UNIQUE,         -- client-made id, so a retried send is stored once
  at      INTEGER NOT NULL,    -- ms since epoch
  item    TEXT,                -- the card it is about; NULL for general feedback
  route   TEXT,                -- the page it was written on
  text    TEXT NOT NULL,
  snap    TEXT,                -- JSON: what the card said when the note was written
  status  TEXT NOT NULL DEFAULT 'open',   -- open | done
  reply   TEXT,                -- what was done about it
  done_at INTEGER
);
"""

_local = threading.local()
_write = threading.Lock()


def db():
    con = getattr(_local, "con", None)
    if con is None:
        os.makedirs(DATA, exist_ok=True)
        con = sqlite3.connect(os.path.join(DATA, "boar.sqlite"), timeout=10)
        con.execute("PRAGMA journal_mode=WAL")
        con.execute("PRAGMA synchronous=NORMAL")
        con.executescript(SCHEMA)
        if not any(c[1] == "dev" for c in con.execute("PRAGMA table_info(attempts)")):   # a database from before it
            try:
                con.execute("ALTER TABLE attempts ADD COLUMN dev TEXT")
            except sqlite3.OperationalError:
                pass                    # another thread just added it
        _local.con = con
    return con


def now_ms():
    return int(time.time() * 1000)


def version():
    try:
        out = subprocess.run(["git", "-C", ROOT, "rev-parse", "--short", "HEAD"],
                             capture_output=True, text=True, timeout=3)
        return out.stdout.strip() or "dev"
    except Exception:
        return "dev"


VERSION = version()

# What has been written since this process started, as a token: a device sends back the one it has, and if nothing has
# changed the answer is one line. Every write goes through this process, so counting them here is enough.
_start = "%x" % now_ms()
_rev = {"progress": 0, "notes": 0}


def rev():
    return "%s.%d" % (_start, _rev["progress"])


def bump(what="progress"):
    """Called under _write once a change is in. Returns the tokens before and after it."""
    prev = rev()
    _rev[what] += 1
    return {"prev": prev, "rev": rev()}


# ---- API ---------------------------------------------------------------------

def get_state(have=None, since=None):
    """Everything a device needs. have: the token of the state it already holds. since: also the attempts from then on
    (its midnight), which is how each mode counts today's answers on every device."""
    out = {"now": now_ms(), "version": VERSION, "rev": rev(), "nrev": "%s.%d" % (_start, _rev["notes"])}
    if have and have == out["rev"]:
        out["same"] = True
        return out
    con = db()
    items = {}
    for i, s in con.execute("SELECT id, state FROM items"):
        try:
            items[i] = json.loads(s)
        except ValueError:
            pass
    kv = {}
    for k, v, t in con.execute("SELECT key, value, t FROM kv"):
        try:
            kv[k] = {"value": json.loads(v), "t": t}
        except ValueError:
            pass
    out.update(items=items, kv=kv)
    if since is not None:
        out["log"] = con.execute("SELECT at, item, kind, mode, right, near, how, ms, cid, dev FROM attempts "
                                 "WHERE at >= ? ORDER BY at", (since,)).fetchall()
        out["devs"] = con.execute("SELECT dev, COUNT(*), MAX(at) FROM attempts WHERE dev IS NOT NULL "
                                  "GROUP BY dev ORDER BY 3 DESC").fetchall()
    return out


COUNTS = ("n", "r", "pe", "px", "pn")       # what a state counts; the rest of it is the schedule


def _put_item(con, item, state, base=None):
    """The newest answer decides the schedule. base is the state the answer was graded from: if another device has
    answered the item since, both answers still count."""
    if not isinstance(item, str) or not item or len(item) > 200 or not isinstance(state, dict):
        return
    t = int(state.get("t") or 0)
    row = con.execute("SELECT t, state FROM items WHERE id=?", (item,)).fetchone()
    if row is not None and isinstance(base, dict):
        if t == row[0]:
            return                          # the same answer again
        have = json.loads(row[1])
        both = dict(state if t > row[0] else have)
        for k in COUNTS:
            v = int(have.get(k) or 0) + int(state.get(k) or 0) - int(base.get(k) or 0)
            if v > 0 or k in both:
                both[k] = max(0, v)
        both["t"] = t = max(t, row[0])
        state = both
    if row is None or t >= row[0]:
        con.execute("INSERT INTO items(id, state, t) VALUES(?,?,?) "
                    "ON CONFLICT(id) DO UPDATE SET state=excluded.state, t=excluded.t",
                    (item, json.dumps(state, separators=(",", ":")), t))


def _put_attempt(con, a, dev=None):
    item, kind, mode = a.get("item"), a.get("kind"), a.get("mode")
    if not all(isinstance(x, str) and x and len(x) <= 200 for x in (item, kind, mode)):
        return False
    detail = a.get("detail")
    con.execute(
        "INSERT OR IGNORE INTO attempts(cid, at, item, kind, mode, right, near, how, ms, detail, dev) "
        "VALUES(?,?,?,?,?,?,?,?,?,?,?)",
        (str(a.get("cid") or "")[:80] or None, int(a.get("at") or now_ms()), item, kind, mode,
         1 if a.get("right") else 0, 1 if a.get("near") else 0,
         (str(a["how"])[:40] if a.get("how") else None),
         (int(a["ms"]) if isinstance(a.get("ms"), (int, float)) else None),
         (json.dumps(detail, separators=(",", ":"))[:2000] if detail is not None else None), dev))
    return True


def post_attempts(body, dev=None):
    """One attempt, or {"attempts": [...]} for a queue being flushed. Each may carry the
    item's new state as "state"; an attempt with "log": false only saves the state."""
    batch = body.get("attempts") if isinstance(body.get("attempts"), list) else [body]
    stored = 0
    with _write:
        con = db()
        for a in batch[:2000]:
            if not isinstance(a, dict):
                continue
            logged = a.get("log") is not False
            if logged and a.get("cid") and con.execute("SELECT 1 FROM attempts WHERE cid=?", (str(a["cid"])[:80],)).fetchone():
                stored += 1                 # a retried send: its state went in with it the first time
                continue
            if isinstance(a.get("state"), dict):
                _put_item(con, a.get("item"), a["state"], a.get("base"))
            if logged and _put_attempt(con, a, dev):
                stored += 1
        con.commit()
        return {"ok": True, "stored": stored, **bump()}


def post_kv(body):
    key, t = body.get("key"), int(body.get("t") or now_ms())
    if not isinstance(key, str) or not key or len(key) > 120 or "value" not in body:
        return None
    with _write:
        con = db()
        row = con.execute("SELECT t FROM kv WHERE key=?", (key,)).fetchone()
        if row is None or t >= row[0]:
            con.execute("INSERT INTO kv(key, value, t) VALUES(?,?,?) "
                        "ON CONFLICT(key) DO UPDATE SET value=excluded.value, t=excluded.t",
                        (key, json.dumps(body["value"], separators=(",", ":")), t))
            con.commit()
        return {"ok": True, **bump()}


def get_attempts(since, limit):
    """Compact rows for the Record page: [at, item, kind, mode, right, near, how, ms]."""
    rows = db().execute(
        "SELECT at, item, kind, mode, right, near, how, ms FROM attempts WHERE at > ? ORDER BY at LIMIT ?",
        (since, limit)).fetchall()
    return {"now": now_ms(), "rows": rows}


def post_reset(body):
    """Wipe progress. scope "all" clears items and the attempt log; "items" keeps the log."""
    if body.get("confirm") != "reset":
        return None
    with _write:
        con = db()
        con.execute("DELETE FROM items")
        if body.get("scope", "all") == "all":
            con.execute("DELETE FROM attempts")
            con.execute("DELETE FROM kv WHERE key LIKE 'best:%' OR key LIKE 'run:%' OR key = 'retired'")
        con.commit()
        return {"ok": True, **bump()}


NOTE_COLS = ("n", "cid", "at", "item", "route", "text", "snap", "status", "reply", "done_at")


def _note_row(r):
    d = dict(zip(NOTE_COLS, r))
    try:
        d["snap"] = json.loads(d["snap"]) if d["snap"] else None
    except ValueError:
        d["snap"] = None
    return d


def get_notes(status=None):
    """The feedback log, oldest first. Reset never touches it."""
    sql = "SELECT %s FROM notes" % ", ".join(NOTE_COLS)
    args = ()
    if status in ("open", "done"):
        sql += " WHERE status = ?"
        args = (status,)
    return {"now": now_ms(), "rows": [_note_row(r) for r in db().execute(sql + " ORDER BY n", args)]}


def post_note(body):
    """A note on one card ("item") or general feedback (no item)."""
    text = body.get("text")
    if not isinstance(text, str) or not text.strip():
        return None
    item, route, snap = body.get("item"), body.get("route"), body.get("snap")
    cid = str(body.get("cid") or "")[:80] or None
    with _write:
        con = db()
        con.execute("INSERT OR IGNORE INTO notes(cid, at, item, route, text, snap) VALUES(?,?,?,?,?,?)",
                    (cid, int(body.get("at") or now_ms()),
                     item[:200] if isinstance(item, str) and item else None,
                     route[:200] if isinstance(route, str) and route else None,
                     text.strip()[:8000],
                     json.dumps(snap, separators=(",", ":"))[:4000] if isinstance(snap, dict) else None))
        con.commit()
        bump("notes")
        row = con.execute("SELECT n FROM notes WHERE cid IS ?", (cid,)).fetchone() if cid else None
    return {"ok": True, "n": row[0] if row else None}


def post_note_update(body):
    """Change a note by "n" or "cid": status (open | done), reply, text, or delete: true."""
    key, val = ("n", body.get("n")) if isinstance(body.get("n"), int) else ("cid", body.get("cid"))
    if not val or not isinstance(val, (int, str)):
        return None
    with _write:
        con = db()
        if con.execute("SELECT 1 FROM notes WHERE %s = ?" % key, (val,)).fetchone() is None:
            return {"ok": True, "found": False}
        if body.get("delete") is True:
            con.execute("DELETE FROM notes WHERE %s = ?" % key, (val,))
        else:
            if body.get("status") in ("open", "done"):
                con.execute("UPDATE notes SET status = ?, done_at = ? WHERE %s = ?" % key,
                            (body["status"], now_ms() if body["status"] == "done" else None, val))
            if isinstance(body.get("reply"), str):
                con.execute("UPDATE notes SET reply = ? WHERE %s = ?" % key, (body["reply"].strip()[:4000] or None, val))
            if isinstance(body.get("text"), str) and body["text"].strip():
                con.execute("UPDATE notes SET text = ? WHERE %s = ?" % key, (body["text"].strip()[:8000], val))
        con.commit()
        bump("notes")
    return {"ok": True, "found": True}


# ---- HTTP --------------------------------------------------------------------

TEXTY = ("text/", "application/json", "application/javascript", "image/svg+xml", "application/manifest+json")
CSP = ("default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
       "base-uri 'none'; form-action 'none'; frame-ancestors 'none'")


class Handler(BaseHTTPRequestHandler):
    server_version = "boar"
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        if self.path.startswith("/api/") or "error" in fmt.lower():
            if self.path.startswith("/api/state?rev=") and not self.path.startswith("/api/state?rev=&"):
                return                      # the every-few-seconds check for news is not worth a line
            sys.stderr.write("%s %s %s\n" % (time.strftime("%Y-%m-%d %H:%M:%S"), fmt % args, self._dev() or "-"))

    def _dev(self):
        """What the device calls itself: a short plain label, or None."""
        d = (getattr(self, "headers", None) or {}).get("X-Boar-Dev") or ""
        return d if 0 < len(d) <= 20 and d.replace(" ", "").isalnum() else None

    def _send(self, code, body, ctype, cache="no-cache", extra=None):
        accepts = "gzip" in (self.headers.get("Accept-Encoding") or "")
        headers = {"Content-Type": ctype, "Cache-Control": cache, "X-Content-Type-Options": "nosniff"}
        if accepts and len(body) > 1024 and ctype.startswith(TEXTY):
            body = gzip.compress(body, 6)
            headers["Content-Encoding"] = "gzip"
            headers["Vary"] = "Accept-Encoding"
        headers["Content-Length"] = str(len(body))
        headers.update(extra or {})
        self.send_response(code)
        for k, v in headers.items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _json(self, obj, code=200):
        self._send(code, json.dumps(obj, separators=(",", ":")).encode("utf-8"),
                   "application/json; charset=utf-8", cache="no-store")

    def _static(self, path):
        rel = path.lstrip("/") or "index.html"
        full = os.path.realpath(os.path.join(WEB, rel))
        if not (full == WEB or full.startswith(WEB + os.sep)):
            return self._json({"error": "not found"}, 404)
        if os.path.isdir(full):
            full = os.path.join(full, "index.html")
        if not os.path.isfile(full):
            return self._json({"error": "not found"}, 404)
        st = os.stat(full)
        etag = '"%x-%x"' % (int(st.st_mtime), st.st_size)
        if self.headers.get("If-None-Match") == etag:
            self.send_response(304)
            self.send_header("ETag", etag)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        ctype = mimetypes.guess_type(full)[0] or "application/octet-stream"
        if full.endswith((".js", ".mjs")):
            ctype = "application/javascript"
        if ctype.startswith(TEXTY) or ctype == "application/javascript":
            ctype += "; charset=utf-8"
        with open(full, "rb") as fh:
            body = fh.read()
        extra = {"ETag": etag}
        if full.endswith(".html"):
            extra["Content-Security-Policy"] = CSP
        cache = "public, max-age=31536000, immutable" if "/fonts/" in full else "no-cache"
        self._send(200, body, ctype, cache=cache, extra=extra)

    def do_GET(self):
        u = urlparse(self.path)
        try:
            if u.path == "/healthz":
                return self._send(200, b"ok\n", "text/plain; charset=utf-8", cache="no-store")
            if u.path == "/api/version":
                return self._json({"version": VERSION})
            if u.path == "/api/state":
                q = parse_qs(u.query)
                since = (q.get("since") or [""])[0]
                return self._json(get_state((q.get("rev") or [None])[0], int(since) if since.isdigit() else None))
            if u.path == "/api/attempts":
                q = parse_qs(u.query)
                since = int((q.get("since") or ["0"])[0] or 0)
                limit = max(1, min(200000, int((q.get("limit") or ["200000"])[0] or 200000)))
                return self._json(get_attempts(since, limit))
            if u.path == "/api/notes":
                return self._json(get_notes((parse_qs(u.query).get("status") or [None])[0]))
            if u.path.startswith("/api/"):
                return self._json({"error": "not found"}, 404)
            return self._static(u.path)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as e:  # noqa: BLE001
            sys.stderr.write("error GET %s: %r\n" % (self.path, e))
            try:
                self._json({"error": "server error"}, 500)
            except Exception:
                pass

    do_HEAD = do_GET

    def do_POST(self):
        u = urlparse(self.path)
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if n > MAX_BODY:
                return self._json({"error": "too large"}, 413)
            try:
                body = json.loads(self.rfile.read(n) or b"{}")
            except ValueError:
                return self._json({"error": "bad json"}, 400)
            if not isinstance(body, dict):
                return self._json({"error": "bad json"}, 400)
            # Same-origin only: a cross-site form cannot send JSON with this header.
            if self.headers.get("X-Boar") != "1":
                return self._json({"error": "forbidden"}, 403)
            route = {"/api/attempt": post_attempts, "/api/attempts": post_attempts,
                     "/api/kv": post_kv, "/api/reset": post_reset,
                     "/api/note": post_note, "/api/note/update": post_note_update}.get(u.path)
            if route is None:
                return self._json({"error": "not found"}, 404)
            out = route(body, self._dev()) if route is post_attempts else route(body)
            if out is None:
                return self._json({"error": "bad request"}, 400)
            return self._json(out)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as e:  # noqa: BLE001
            sys.stderr.write("error POST %s: %r\n" % (self.path, e))
            try:
                self._json({"error": "server error"}, 500)
            except Exception:
                pass


def main():
    db()
    srv = ThreadingHTTPServer((BIND, PORT), Handler)
    srv.daemon_threads = True
    sys.stderr.write("boar %s on http://%s:%d  data %s\n" % (VERSION, BIND, PORT, DATA))
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
