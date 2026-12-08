#!/usr/bin/env python3
"""Merge content/episodes/*.json + content/series/*.json into web/data.json.

web/data.json is ONE JSON array with one record per line; each record has a
kind field `k`: ep | fact | list | person | beat | quote | poorly | wall.
Evidence snippets (`ev`) and oddities stay out of the published file.

usage: python3 -I tools/build.py [--no-transcripts]

When BOAR_TRANSCRIPTS points to a local folder of aired episode captions (sXXeYY.txt),
the build also attaches verbatim script excerpts and writes web/tx/<ep>.json for the
in-episode transcript reader. Without BOAR_TRANSCRIPTS (or with --no-transcripts), it
builds a clean public web/data.json with all game modes and zero transcript dumps.
"""
import glob
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from validate import TITLES  # noqa: E402
from quotes import around, clusters, context, episode_lines, excerpt, has_transcripts, line_at, line_for, passage, stretch, where_lines  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


SPEAKER = {"Matsson": "Lukas Matsson", "Rhea": "Rhea Jarrell", "Nan": "Nan Pierce", "Lisa": "Lisa Arthur",
           "Sandi": "Sandi Furness", "Sandy": "Sandy Furness", "Lawrence": "Lawrence Yee",
           "Mencken": "Jeryd Mencken", "Darwin": "Darwin Perry", "Tabitha": "Tabitha Hayes"}


def _load(name, default):
    p = os.path.join(ROOT, "content", name)
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else default


PATCH = _load("patches.json", {})       # id -> small hand fixes: a fact (drop or rewrite a wording, note, tier, alt+/alt-)
                                        # or a line of dialogue (by, to, ctx, or drop: reason)
LINES = _load("lines.json", {})         # where in the captions an item rests on, picked by reading the scene:
                                        # items: id (a beat, a Bad Coverage line, "<person>#<clue>", "<person>#name") ->
                                        #   [{ep, from, to, at, silent?}]; tiles: wall -> tile -> [ep, line, words?];
                                        # titles: ep -> [line, words?] or null (never said); answers: list -> answer -> as tiles
BAD = []                                # entries of lines.json that the captions do not bear out: the build stops
ELDEST = re.compile(r"\b(?:eldest|oldest) (?:son|boy|child)\b|\bfirst-?born(?: son)?\b", re.I)


def fix_roles(f, reg):
    """Connor is the eldest son. Many oblique and cryptic wordings call Kendall that; repair or drop them."""
    for k in ("oblique", "cryptic"):
        q = reg.get(k)
        if not q or not ELDEST.search(q):
            continue
        plain = f["plain"]
        if "Connor" in plain and "Kendall" not in plain:
            continue
        if "Kendall" in plain and "Connor" not in plain:
            reg[k] = ELDEST.sub("second son", q)
        else:
            del reg[k]


GRADES = _load("grades.json", {})      # id -> {grade, basic, leak[], unfair, core, why}; absent = ungraded
DROP = _load("drop.json", {})          # id -> reason: duplicates and hand cuts
CUTS = []
PEV = {}                                # person slug -> (ep, body, evidence) from the first episode that has them


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


BODIES = {}                             # ep -> (start, end) of the episode proper


def _forms(part):
    """An answer and its accepted forms, longest first, then without a leading article."""
    c = [part["a"]] + sorted(part.get("alt", []), key=len, reverse=True)
    return c + [re.sub(r"^(a|an|the) ", "", x, flags=re.I) for x in c if re.match(r"^(a|an|the) ", x, re.I)]


def item_line(part, eps, near=None):
    """(line, ep, [first line, last line], where): the sentence in which this answer is said, looking through eps in order."""
    for labels in (False, True):            # spoken first; a caption's speaker label only as a last resort
        for t in _forms(part):
            for e in eps:
                if e in BODIES:
                    ln, lr, w = line_for(e, BODIES[e], [t], near, labels=labels)
                    if ln:
                        return ln, e, lr, w
    return "", None, None, None


def passages(key):
    """The passages picked for an item, as published: [{ep, lr, hr, t: [before, words, after], silent?}]."""
    got = []
    for p in LINES.get("items", {}).get(key) or []:
        x = passage(p["ep"], BODIES[p["ep"]], p["from"], p["to"], p["at"])
        if not x:
            BAD.append((key, p))
            continue
        x["ep"], x["at"] = p["ep"], p["at"]
        if p.get("silent"):
            x["silent"] = True
        got.append(x)
    return got


def put_line(it, key, ep, row, at=None, scene=False):
    """The line of an answer whose place was picked by hand: ln, lr and ep on the item."""
    ln, lr, w = line_at(ep, BODIES[ep], row, at or it["a"])
    if not ln or not lr[0] - 2 <= row <= lr[1] + 2:
        BAD.append((key, it["a"], ep, row, ln))
        return
    it["ln"], it["lr"], it["ep"], it["_w"] = ln, lr, ep, w
    if at:
        it["at"] = at
    if scene:                       # and the lines around it, with the answer's words marked
        x = passage(ep, BODIES[ep], *around(ep, BODIES[ep], lr), at or it["a"])
        if x:
            it["t"], it["tr"] = x["t"], x["lr"] + x["hr"]
            it["_w"] = where_lines(ep, BODIES[ep], *x["lr"], at=at or it["a"])


def put_title(it, ep, scene=False):
    """An episode title: the line in which somebody says it, or that nobody does."""
    t = LINES.get("titles", {}).get(ep)
    it["ep"] = ep
    if t:
        put_line(it, "titles", ep, *t, scene=scene)
    else:
        it["nt"] = "Nobody says it in the episode."


def attach_lines(out):
    ep_of_title = {v: k for k, v in TITLES.items()}
    for r in out:
        if r["k"] in ("beat", "poorly"):
            src = passages(r["id"])
            if src:
                r["src"] = src
        elif r["k"] == "person":
            c = [passages(f"{r['id']}#{i}") for i in range(len(r["clues"]))]
            if any(c):
                r["csrc"] = c
            if "quote" not in r:
                nm = passages(r["id"] + "#name")
                if nm:
                    r["src"] = nm
        elif r["k"] == "list":
            for it in r["items"]:
                pick = LINES.get("answers", {}).get(r["id"], {}).get(it["a"])
                if pick:
                    put_line(it, r["id"], *pick)
                    if r.get("ep"):
                        it.pop("ep", None)
                elif re.match(r"x-titles-s\d$", r["id"]):
                    put_title(it, ep_of_title[it["a"]])
        elif r["k"] == "wall":
            for g in r["groups"]:
                g["src"] = []
                for t in g["items"]:
                    it = {"a": t}
                    if g.get("why", {}).get(t):
                        it["w"] = g["why"][t]
                    pick = LINES.get("tiles", {}).get(r["id"], {}).get(t)
                    if pick:
                        put_line(it, r["id"], *pick, scene=True)
                    else:
                        BAD.append((r["id"], t, "no line picked"))
                    g["src"].append(it)
                g.pop("why", None)


def join_lines(out):
    """Where several answers come from the same stretch of script, that stretch once with each of them marked, so the
    page need not print it again for each: gp on a list and on a Fours group, cg on a person (for the clues)."""
    def gp(items, ep=None, breaks=False):
        at = [(it.get("ep") or ep, it["_w"]) if it.get("_w") else None for it in items]
        got = []
        for c in clusters(at):
            if len(c) > 1:
                e = at[c[0]][0]
                x = stretch(e, BODIES[e], [at[i][1] for i in c], breaks)
                for g in x["t"]:                    # which of the pieces -> which of the items
                    if len(g) > 1:
                        g[1] = sorted(c[i] for i in g[1])
                got.append({"i": sorted(c), "ep": e, **x})
        return got

    for r in out:
        if r["k"] == "list":
            got = gp(r["items"], r.get("ep"))
            if got:
                r["gp"] = got
        elif r["k"] == "wall":
            for g in r["groups"]:
                got = gp(g["src"], breaks=True)
                if got:
                    g["gp"] = got
        elif r["k"] == "person" and r.get("csrc"):
            join_clues(r)
        for it in r.get("items", []) + [x for g in r.get("groups", []) if r["k"] == "wall" for x in g["src"]]:
            if isinstance(it, dict):
                it.pop("_w", None)


def join_clues(r):
    """A person's clues that share a stretch of script, and the line the name is heard in if it is in there too."""
    own = [(i, p) for i, c in enumerate(r["csrc"]) for p in c]
    at = [(p["ep"], where_lines(p["ep"], BODIES[p["ep"]], *p["lr"], at=p["at"])) for _, p in own]
    if r.get("qr") and r.get("qep"):
        at.append((r["qep"], where_lines(r["qep"], BODIES[r["qep"]], *r["qr"])))
    cl, name = clusters(at), len(own)           # name: the index of the name's own line, not a clue
    row = list(range(len(r["csrc"])))           # clue -> the first clue it is shown with
    for c in cl:
        of = sorted({row[own[i][0]] for i in c if i != name})
        row = [of[0] if x in of else x for x in row]
    if any(name in c and len(c) > 1 for c in cl):
        r["qin"] = True                         # the line the name is heard in is shown among the clues
    elif len(set(row)) == len(row):
        return
    r["cg"] = []
    for first in sorted(set(row)):
        mine = [c for c in cl if any(i != name and row[own[i][0]] == first for i in c)]
        mine.sort(key=lambda c: min(i for i in c if i != name))
        ps = []
        for c in mine:
            e = at[c[0]][0]
            x = {"ep": e, **stretch(e, BODIES[e], [at[i][1] for i in c], True)}
            for g in x["t"]:
                if len(g) > 1:
                    g[1] = sorted({own[c[i]][0] for i in g[1]})
            if all(own[i][1].get("silent") for i in c if i != name):
                x["silent"] = True
            ps.append(x)
        if ps:
            r["cg"].append({"i": [i for i, x in enumerate(row) if x == first and r["csrc"][i]], "p": ps})


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    with_tx = ("--no-transcripts" not in argv) and has_transcripts()
    out = []
    for ep in sorted(TITLES):
        out.append({"k": "ep", "id": ep, "s": int(ep[1:3]), "e": int(ep[4:6]), "title": TITLES[ep]})

    people = {}
    counts = {}
    for ep in sorted(TITLES):
        p = os.path.join(ROOT, "content", "episodes", ep + ".json")
        if not os.path.exists(p):
            continue
        d = json.load(open(p, encoding="utf-8"))
        body = (d["body"]["start"], d["body"]["end"]) if d.get("body") else None
        BODIES[ep] = body
        for f in d.get("facts", []):
            g = GRADES.get(f["id"])
            reg = {k: f[k] for k in ("plain", "oblique", "cryptic") if f.get(k)}
            tier = "core"
            fix_roles(f, reg)
            if g:
                # The quality gate (brief/GRADING.md), with one departure from the graders: a minor
                # character's name is a deep cut the owner asked for, not "throwaway" trivia, so an
                # "unfair" name goes to the bench instead of being cut.
                deep_name = bool(g.get("unfair")) and f["cat"] == "name" and not g.get("basic")
                for k in g.get("leak") or []:
                    reg.pop(k, None)
                cut = (g.get("basic") or not reg or (g.get("unfair") and not deep_name)
                       or (g["grade"] == "D" and not deep_name))
                if cut:
                    CUTS.append({"id": f["id"], "grade": g["grade"], "basic": bool(g.get("basic")),
                                 "unfair": bool(g.get("unfair")), "leak": g.get("leak") or [],
                                 "why": g.get("why", "")})
                    continue
                if "plain" not in reg:          # the plain wording leaked: promote the next one
                    reg["plain"] = reg.pop("oblique", None) or reg.pop("cryptic")
                tier = "core" if (g["grade"] in ("A", "B") and not deep_name) else "bench"
            pat = PATCH.get(f["id"], {})
            for k in ("plain", "oblique", "cryptic"):
                if k != "plain" and k in pat and pat[k] is None:
                    reg.pop(k, None)
                elif isinstance(pat.get(k), str) and (k == "plain" or k in reg):
                    reg[k] = pat[k]                  # a hand rewrite of one wording
            if f["id"] in DROP:
                CUTS.append({"id": f["id"], "why": DROP[f["id"]]})
                continue
            r = {"k": "fact", "id": f["id"], "ep": ep, "scene": f["scene"], "cat": f["cat"],
                 "niche": f["niche"], "tier": pat.get("tier", tier), "plain": reg["plain"]}
            for k in ("oblique", "cryptic"):
                if reg.get(k):
                    r[k] = reg[k]
            if with_tx:
                q, qr = excerpt(ep, body, f["ev"], where=True)
                if q:
                    r["quote"], r["qr"] = q, qr
            drop = {x.lower() for x in pat.get("alt-", [])}
            r["answers"] = [{"a": a["a"], "alt": [x for x in a.get("alt", []) if x.lower() not in drop]}
                            for a in f["answers"]]
            if with_tx and len(r["answers"]) > 1:
                flat = lambda x: re.sub(r"[^a-z0-9]+", " ", x.lower()).strip()
                have = flat(r.get("quote", ""))
                for a in r["answers"]:
                    if not any(flat(t) and flat(t) in have for t in _forms(a)):
                        ln, _, lr, _ = item_line(a, [ep], f["ev"])
                        k = next((k for k in range(len(ln), 7, -1) if r.get("quote", "").endswith(ln[:k])), 0)
                        if k:               # it carries on from the quote: one passage
                            r["quote"] += ln[k:]
                            r["qr"] = [min(r["qr"][0], lr[0]), max(r["qr"][1], lr[1])]
                        elif ln:
                            a["ln"], a["lr"] = ln, lr
            if pat.get("alt+"):
                r["answers"][0]["alt"] += pat["alt+"]
            r["_g"] = (g or {}).get("grade", "B")
            r["grade"] = f["grade"]
            r["note"] = pat.get("note", f["note"])
            out.append(r)
        for l in d.get("lists", []):
            r = {"k": "list", "id": l["id"], "ep": ep, "title": l["title"], "prompt": l["prompt"]}
            if l.get("oblique"):
                r["oblique"] = l["oblique"]
            r["items"] = [{kk: v for kk, v in (("a", it["a"]), ("alt", it.get("alt", [])), ("clue", it.get("clue"))) if v is not None}
                          for it in l["items"]]
            if with_tx:
                for it in r["items"]:               # the sentence each answer is said in
                    ln, _, lr, w = item_line(it, [ep], l.get("ev"))
                    if ln:
                        it["ln"], it["lr"], it["_w"] = ln, lr, w
            r["ordered"] = bool(l.get("ordered"))
            if l.get("note"):
                r["note"] = l["note"]
            if with_tx:
                q, qr = excerpt(ep, body, l["ev"], where=True) if l.get("ev") else ("", None)
                if q:
                    r["quote"], r["qr"] = q, qr
            out.append(r)
        for i, b in enumerate(d.get("beats", [])):
            out.append({"k": "beat", "id": f"{ep}-b{i + 1:02d}", "ep": ep, "i": i, "t": b["t"], "w": b["w"]})
        for i, q in enumerate(d.get("quotes", [])):
            # the id is the line's position in the episode file: cut a line with patches.json
            # ("drop": reason), never by deleting it, or every later line changes id
            qid = f"{ep}-q{i + 1:02d}"
            pat = PATCH.get(qid, {})
            if pat.get("drop"):
                CUTS.append({"id": qid, "why": pat["drop"]})
                continue
            q = dict(q, **{k: pat[k] for k in ("by", "to", "ctx") if k in pat})   # speaker corrections
            r = {"k": "quote", "id": qid, "ep": ep, "q": q["q"], "by": SPEAKER.get(q["by"], q["by"])}
            if q.get("to"):
                r["to"] = q["to"]
            if q.get("ctx"):
                r["ctx"] = q["ctx"]
            if with_tx:
                c = context(ep, body, q["q"])
                if c:
                    r["sc"], r["scr"] = [c["pre"], c["hit"], c["post"]], c["lines"]
            out.append(r)
        for person in d.get("people", []):
            key = slug(person["name"])
            if person.get("ev"):
                PEV.setdefault(key, (ep, body, person["ev"]))
            if key in people:
                cur = people[key]
                if ep not in cur["eps"]:
                    cur["eps"].append(ep)
                cur["alt"] = sorted(set(cur["alt"]) | set(person.get("alt", [])))
            else:
                people[key] = {"k": "person", "id": "p-" + key, "name": person["name"],
                               "alt": person.get("alt", []), "kind": person["kind"], "eps": [ep],
                               "role": person["role"], "clues": person["clues"]}
    if not os.path.exists(os.path.join(ROOT, "content", "series", "people.json")):
        out.extend(people.values())   # naive merge, replaced by the curated file when present

    for sn in (1, 2, 3, 4):
        eps = [e for e in sorted(TITLES) if int(e[1:3]) == sn]
        out.append({"k": "list", "id": f"x-titles-s{sn}", "ep": None, "title": f"Season {sn}, in order",
                    "prompt": f"Name the {len(eps)} episode titles of season {sn}, in order.",
                    "items": [{"a": TITLES[e], "alt": [], "clue": f"Episode {int(e[4:6])}"} for e in eps],
                    "ordered": True})

    # curated series-level content: each file is a JSON array of finished records
    for p in sorted(glob.glob(os.path.join(ROOT, "content", "series", "*.json"))):
        out.extend(json.load(open(p, encoding="utf-8")))
    if with_tx:
        for r in out:
            # a list across the series: each answer's line and the episode it is said in. The item's clue names the
            # episode ("S2E2: ..."); failing that the list's note does ("Sources: s03e03, ..."); failing that, anywhere.
            if r["k"] == "list" and r.get("ep") is None and not re.match(r"x-titles-s\d$", r["id"]):
                src = re.findall(r"\bs0\de\d\d\b", r.get("note") or "")
                for it in r["items"]:
                    if it.get("ln"):
                        continue
                    named = [f"s0{a}e{int(b):02d}" for a, b in re.findall(r"S(\d)\s*E(\d+)", it.get("clue") or "")]
                    ln, e, lr, w = item_line(it, named or src or sorted(BODIES))
                    if ln:
                        it["ln"], it["ep"], it["lr"], it["_w"] = ln, e, lr, w
        for r in out:
            if r["k"] == "person" and "quote" not in r:     # where the name is first heard or seen
                hit = PEV.get(slug(r["name"]))
                q, qr = excerpt(*hit, where=True) if hit else ("", None)
                if q:
                    r["quote"], r["qep"], r["qr"] = q, hit[0], qr

        attach_lines(out)
        if BAD:
            print("content/lines.json does not match the captions:")
            for b in BAD:
                print("  ", b)
            sys.exit(1)
        join_lines(out)
        for r in out:
            for p in r.get("src", []) + [p for c in r.get("csrc", []) for p in c]:
                p.pop("at", None)
    else:
        for r in out:
            if r["k"] == "wall":
                for g in r["groups"]:
                    g["src"] = []
                    for t in g["items"]:
                        it = {"a": t}
                        if g.get("why", {}).get(t):
                            it["w"] = g["why"][t]
                        g["src"].append(it)
                    g.pop("why", None)

    for r in out:
        counts[r["k"]] = counts.get(r["k"], 0) + 1
    order = {"A": 0, "B": 1, "C": 2, "D": 3}
    seen = {}
    for r in sorted((r for r in out if r["k"] == "fact"), key=lambda r: (order[r["_g"]], r["id"])):
        key = " + ".join(sorted(re.sub(r"^(a|an|the) ", "", re.sub(r"[^a-z0-9]+", " ", a["a"].lower()).strip())
                                for a in r["answers"]))
        if key in seen:
            r["tier"] = "bench"
            r["dup"] = seen[key]
        else:
            seen[key] = r["id"]
    for r in out:
        r.pop("_g", None)
    json.dump(CUTS, open(os.path.join(ROOT, "content", "audit", "cuts.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=0)
    facts = [r for r in out if r["k"] == "fact"]
    print("facts kept", len(facts), "core", sum(r["tier"] == "core" for r in facts), "bench",
          sum(r["tier"] == "bench" for r in facts), "cut", len(CUTS),
          "with quote", sum("quote" in r for r in facts))
    if with_tx:
        # the episodes themselves, for the pop-up that opens a snippet in place: web/tx/<ep>.json. Every line range in
        # data.json (qr, lr, scr) counts lines of these files.
        txdir = os.path.join(ROOT, "web", "tx")
        os.makedirs(txdir, exist_ok=True)
        for e in sorted(BODIES):
            with open(os.path.join(txdir, e + ".json"), "w", encoding="utf-8") as fh:
                json.dump({"ep": e, "lines": episode_lines(e, BODIES[e])}, fh, ensure_ascii=False, separators=(",", ":"))
    else:
        print("building without local transcripts (set BOAR_TRANSCRIPTS to include script excerpts and web/tx/)")
    dst = os.path.join(ROOT, "web", "data.json")
    with open(dst, "w", encoding="utf-8") as fh:
        fh.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in out) + "\n]\n")
    print(dst, os.path.getsize(dst), "bytes", counts)


if __name__ == "__main__":
    main()
