#!/usr/bin/env python3
"""Read the feedback log from the live site, and mark notes done.

  scripts/notes.py                    open notes
  scripts/notes.py all                every note
  scripts/notes.py done 3 5 -m "..."  mark notes 3 and 5 done, with what was changed (shown under the note)
  scripts/notes.py reopen 3

Reads PUBLIC_URL from scripts/hosting.env; BOAR_URL overrides it (default: http://127.0.0.1:8410).
"""
import json
import os
import shlex
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))


def base():
    if os.environ.get("BOAR_URL"):
        return os.environ["BOAR_URL"].rstrip("/")
    env_path = os.path.join(HERE, "hosting.env")
    if os.path.exists(env_path):
        for line in open(env_path, encoding="utf-8"):
            if line.startswith("PUBLIC_URL="):
                return shlex.split(line.split("=", 1)[1], comments=True)[0].rstrip("/")
    return "http://127.0.0.1:8410"


def call(path, body=None):
    req = urllib.request.Request(base() + path, data=None if body is None else json.dumps(body).encode(),
                                 headers={"X-Boar": "1", "Content-Type": "application/json"} if body is not None else {})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read())


def show(rows):
    if not rows:
        print("No notes.")
    for r in rows:
        when = time.strftime("%Y-%m-%d %H:%M", time.localtime(r["at"] / 1000))
        snap = r.get("snap") or {}
        print("#%s  %s  %s  %s" % (r["n"], when, r["status"], r["item"] or "general"))
        if r.get("item"):
            print("    card: [%s%s] %s" % (snap.get("kind", "?"), " " + snap["ep"] if snap.get("ep") else "", snap.get("label", "")))
        if r.get("route"):
            print("    page: %s" % r["route"])
        for line in r["text"].split("\n"):
            print("    > " + line)
        if r.get("reply"):
            print("    done: " + r["reply"])
        print()


def main(argv):
    cmd = argv[0] if argv else "open"
    if cmd in ("open", "all", "done") and len(argv) <= 1:
        return show(call("/api/notes" + ("" if cmd == "all" else "?status=" + cmd))["rows"])
    if cmd in ("done", "reopen"):
        reply = None
        if "-m" in argv:
            i = argv.index("-m")
            reply = argv[i + 1]
            argv = argv[:i] + argv[i + 2:]
        for n in argv[1:]:
            body = {"n": int(n), "status": "done" if cmd == "done" else "open"}
            if reply is not None:
                body["reply"] = reply
            out = call("/api/note/update", body)
            print("#%s %s" % (n, ("marked " + body["status"]) if out.get("found") else "not found"))
        return None
    sys.exit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
