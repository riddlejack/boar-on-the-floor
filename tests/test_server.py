import json
import os
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "server"))
_tmp = tempfile.mkdtemp(prefix="boar-test-")
os.environ["BOAR_DATA"] = _tmp
import app  # noqa: E402


class ServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = app.ThreadingHTTPServer(("127.0.0.1", 0), app.Handler)
        cls.base = "http://127.0.0.1:%d" % cls.srv.server_address[1]
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def call(self, path, body=None, headers=None):
        h = {"X-Boar": "1", "Content-Type": "application/json"} if body is not None else {}
        h.update(headers or {})
        req = urllib.request.Request(self.base + path, data=None if body is None else json.dumps(body).encode(), headers=h)
        try:
            with urllib.request.urlopen(req) as r:
                raw = r.read()
                return r.status, (json.loads(raw) if "json" in r.headers.get("Content-Type", "") else raw)
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read() or b"{}")

    def test_health_and_state(self):
        self.assertEqual(self.call("/healthz")[0], 200)
        code, st = self.call("/api/state")
        self.assertEqual(code, 200)
        self.assertIn("items", st)

    def test_attempt_stores_state_and_is_idempotent(self):
        a = {"cid": "c1", "at": 1000, "item": "s01e01-f01", "kind": "fact", "mode": "cold-read",
             "right": True, "state": {"b": 1, "d": 5, "n": 1, "r": 1, "t": 1000}}
        self.assertEqual(self.call("/api/attempt", a)[1]["stored"], 1)
        self.call("/api/attempt", a)  # retried send
        rows = self.call("/api/attempts?since=0")[1]["rows"]
        self.assertEqual(len([r for r in rows if r[1] == "s01e01-f01"]), 1)
        self.assertEqual(self.call("/api/state")[1]["items"]["s01e01-f01"]["b"], 1)

    def test_two_devices_on_one_item_both_count(self):
        at = {"item": "two", "kind": "fact", "mode": "m"}
        first = {"b": 1, "d": 9, "n": 1, "r": 1, "t": 1000}
        self.call("/api/attempt", dict(at, cid="d0", right=True, state=first, base={"t": 0}))
        # the phone and the computer each answer it from there; the phone, offline, is heard from last
        mac = dict(at, cid="d1", right=False, state={"b": 0, "d": 3000, "n": 2, "r": 1, "t": 3000}, base=first)
        phone = dict(at, cid="d2", right=True, state={"b": 2, "d": 99, "n": 2, "r": 2, "t": 2000}, base=first)
        again = dict(at, cid="d3", right=True, state={"b": 3, "d": 500, "n": 3, "r": 3, "t": 2500}, base=phone["state"])
        for a in (mac, phone, phone, again, again):
            self.call("/api/attempt", a)
        s = self.call("/api/state")[1]["items"]["two"]
        self.assertEqual((s["n"], s["r"], s["b"], s["t"]), (4, 3, 0, 3000))    # four answers, three right; the newest schedules

    def test_state_token_and_todays_log(self):
        st = self.call("/api/state?rev=&since=0")[1]
        self.assertEqual(self.call("/api/state?rev=%s&since=0" % st["rev"])[1].get("same"), True)
        a = {"cid": "tok", "at": 5000, "item": "tk", "kind": "fact", "mode": "mixed", "right": True, "state": {"n": 1, "t": 5000}}
        out = self.call("/api/attempts", {"attempts": [a]}, {"X-Boar-Dev": "iPhone"})[1]
        self.assertEqual(out["prev"], st["rev"])
        st2 = self.call("/api/state?rev=%s&since=4999" % st["rev"])[1]
        self.assertEqual(st2["rev"], out["rev"])
        self.assertIn([5000, "tk", "fact", "mixed", 1, 0, None, None, "tok", "iPhone"], st2["log"])
        self.assertEqual([d for d in st2["devs"] if d[0] == "iPhone"], [["iPhone", 1, 5000]])
        self.call("/api/note", {"cid": "nt", "text": "x"})
        st3 = self.call("/api/state?rev=%s" % st2["rev"])[1]
        self.assertTrue(st3["same"])
        self.assertNotEqual(st3["nrev"], st2["nrev"])

    def test_a_database_from_before_devices_is_upgraded(self):
        import sqlite3
        d = tempfile.mkdtemp(prefix="boar-old-")
        con = sqlite3.connect(os.path.join(d, "boar.sqlite"))
        con.executescript(app.SCHEMA.replace("detail TEXT,                 -- small JSON, optional", "detail TEXT")
                          .replace("  dev    TEXT                  -- the device it was answered on: iPhone, Mac, ...\n", ""))
        con.execute("INSERT INTO attempts(cid, at, item, kind, mode, right) VALUES('o', 1, 'i', 'fact', 'm', 1)")
        con.commit()
        self.assertNotIn("dev", [c[1] for c in con.execute("PRAGMA table_info(attempts)")])
        con.close()
        keep, mine = app.DATA, getattr(app._local, "con", None)
        try:
            app.DATA, app._local.con = d, None
            self.assertEqual(app.get_state(None, 0)["log"][0][8:], ("o", None))
        finally:
            app._local.con.close()
            app.DATA, app._local.con = keep, mine

    def test_older_state_does_not_overwrite(self):
        new = {"item": "x1", "kind": "fact", "mode": "m", "right": True, "cid": "n1", "state": {"b": 3, "t": 9000}}
        old = {"item": "x1", "kind": "fact", "mode": "m", "right": False, "cid": "n2", "state": {"b": 0, "t": 100}}
        self.call("/api/attempt", new)
        self.call("/api/attempt", old)
        self.assertEqual(self.call("/api/state")[1]["items"]["x1"]["b"], 3)

    def test_state_only_write_is_not_logged(self):
        self.call("/api/attempt", {"item": "q9", "kind": "fact", "mode": "m", "log": False, "state": {"b": 2, "t": 5}})
        rows = self.call("/api/attempts?since=0")[1]["rows"]
        self.assertFalse([r for r in rows if r[1] == "q9"])
        self.assertEqual(self.call("/api/state")[1]["items"]["q9"]["b"], 2)

    def test_batch_and_kv(self):
        batch = {"attempts": [{"cid": "b%d" % i, "at": 2000 + i, "item": "b-item", "kind": "quote", "mode": "mix",
                               "right": i % 2 == 0} for i in range(5)]}
        self.assertEqual(self.call("/api/attempts", batch)[1]["stored"], 5)
        self.call("/api/kv", {"key": "settings", "value": {"reg": "plain"}, "t": 10})
        self.call("/api/kv", {"key": "settings", "value": {"reg": "old"}, "t": 5})
        self.assertEqual(self.call("/api/state")[1]["kv"]["settings"]["value"]["reg"], "plain")

    def test_post_needs_header_and_reset_needs_confirm(self):
        code, _ = self.call("/api/kv", {"key": "k", "value": 1}, headers={"X-Boar": "0"})
        self.assertEqual(code, 403)
        self.assertEqual(self.call("/api/reset", {})[0], 400)

    def test_static_stays_inside_web(self):
        self.assertEqual(self.call("/../server/app.py")[0], 404)
        self.assertEqual(self.call("/%2e%2e/server/app.py")[0], 404)

    def test_notes_are_stored_once_updated_and_survive_reset(self):
        n1 = {"cid": "note-1", "at": 5000, "item": "s02e03-f29", "route": "#/mixed", "text": " Ask for both names. ",
              "snap": {"kind": "fact", "label": "Name the two consultants"}}
        code, out = self.call("/api/note", n1)
        self.assertEqual(code, 200)
        self.assertEqual(self.call("/api/note", n1)[1]["n"], out["n"])       # a retried send
        self.call("/api/note", {"cid": "note-2", "text": "Dark mode"})          # general feedback
        self.assertEqual(self.call("/api/note", {"cid": "note-3", "text": "  "})[0], 400)
        rows = self.call("/api/notes")[1]["rows"]
        mine = [r for r in rows if r["cid"] in ("note-1", "note-2")]
        self.assertEqual(len(mine), 2)
        self.assertEqual(mine[0]["text"], "Ask for both names.")
        self.assertEqual(mine[0]["snap"]["kind"], "fact")
        self.assertIsNone(mine[1]["item"])
        self.call("/api/note/update", {"n": out["n"], "status": "done", "reply": "Now asks for both."})
        done = self.call("/api/notes?status=done")[1]["rows"]
        self.assertEqual([r["cid"] for r in done if r["cid"] == "note-1"], ["note-1"])
        self.assertEqual([r["reply"] for r in done if r["cid"] == "note-1"], ["Now asks for both."])
        self.assertNotIn("note-1", [r["cid"] for r in self.call("/api/notes?status=open")[1]["rows"]])
        self.call("/api/reset", {"confirm": "reset", "scope": "all"})
        self.assertIn("note-2", [r["cid"] for r in self.call("/api/notes")[1]["rows"]])
        self.call("/api/note/update", {"cid": "note-2", "delete": True})
        self.assertNotIn("note-2", [r["cid"] for r in self.call("/api/notes")[1]["rows"]])
        self.assertEqual(self.call("/api/note", {"text": "x"}, headers={"X-Boar": "0"})[0], 403)


if __name__ == "__main__":
    unittest.main()
