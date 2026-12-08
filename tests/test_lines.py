"""Script lines in web/data.json: a stretch of script that several answers come from is shown once, with each marked."""
import json
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import quotes  # noqa: E402

with open(os.path.join(ROOT, "web", "data.json"), encoding="utf-8") as fh:
    DATA = json.load(fh)


def shown(text):
    return " ".join(text.replace("—", " ").replace("…", " ").split())


class SharedLinesTest(unittest.TestCase):
    def rows(self, items, gp):
        """What itemLines prints: each shared stretch once, and the line of every other answer."""
        taken = {i for g in gp for i in g["i"]}
        return ["".join(s[0] for s in g["t"]) for g in gp] + \
            ["".join(it["t"]) if it.get("t") else it["ln"] for i, it in enumerate(items) if i not in taken and it.get("ln")]

    def test_no_line_is_printed_twice(self):
        for r in DATA:
            sets = [(r["items"], r.get("gp", []))] if r["k"] == "list" else \
                [(g["src"], g.get("gp", [])) for g in r["groups"]] if r["k"] == "wall" else []
            for items, gp in sets:
                rows = [shown(x) for x in self.rows(items, gp)]
                for i, a in enumerate(rows):
                    for j, b in enumerate(rows):
                        if i != j and len(a.split()) > 6:
                            self.assertNotIn(a, b, r["id"])

    def test_every_answer_in_a_shared_stretch_is_marked(self):
        for r in DATA:
            for g in r.get("gp", []) + [g for x in r.get("groups", []) if r["k"] == "wall" for g in x.get("gp", [])]:
                self.assertEqual(sorted({i for s in g["t"] if len(s) > 1 for i in s[1]}), g["i"], r["id"])

    def test_every_clue_keeps_its_row(self):
        for r in DATA:
            if r.get("cg"):
                self.assertEqual(sorted(i for g in r["cg"] for i in g["i"]), [i for i, c in enumerate(r["csrc"]) if c], r["id"])

    def test_clusters(self):
        w = lambda s, e: {"s": s, "e": e}
        got = quotes.clusters([("a", w(100, 150)), ("a", w(0, 40)), ("b", w(0, 40)), None, ("a", w(140, 200)), ("a", w(60, 80))])
        self.assertEqual(got, [[1, 5, 0, 4], [2]])


if __name__ == "__main__":
    unittest.main()
