#!/usr/bin/env python3
"""Check curated series-level files in content/series/. usage: python3 -I tools/validate_series.py"""
import glob, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def norm(s): return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", s.lower())).strip()
errs = []
for p in sorted(glob.glob(os.path.join(ROOT, "content", "series", "*.json"))):
    name = os.path.basename(p)
    try: recs = json.load(open(p, encoding="utf-8"))
    except Exception as e: errs.append(f"{name}: does not parse: {e}"); continue
    if not isinstance(recs, list): errs.append(f"{name}: must be a JSON array of records"); continue
    ids = set()
    for i, r in enumerate(recs):
        w = f"{name}[{i}] {r.get('id')}"
        if not r.get("id") or r["id"] in ids: errs.append(f"{w}: missing or duplicate id")
        ids.add(r.get("id")); k = r.get("k")
        if k == "person":
            for f in ("name", "role"):
                if not isinstance(r.get(f), str) or not r[f].strip(): errs.append(f"{w}: missing {f}")
            if r.get("kind") not in ("seen", "mentioned"): errs.append(f"{w}: kind must be seen|mentioned")
            if not r.get("eps") or not all(re.fullmatch(r"s0[1-4]e\d\d", e) for e in r["eps"]): errs.append(f"{w}: bad eps")
            if len(r.get("clues", [])) != 3: errs.append(f"{w}: need exactly 3 clues")
            parts = [x for x in norm(r.get("name", "")).split() if len(x) > 2 and x not in ("the", "mrs", "mr", "dr")]
            for c in r.get("clues", []) + [r.get("role", "")]:
                if any(re.search(r"\b" + re.escape(x) + r"\b", norm(c)) for x in parts):
                    errs.append(f"{w}: clue/role contains the name: {c!r}")
        elif k == "list":
            if len(r.get("items", [])) < 4: errs.append(f"{w}: needs at least 4 items")
            seen = set()
            for it in r.get("items", []):
                n = norm(it.get("a", ""))
                if not n or n in seen: errs.append(f"{w}: empty or duplicate item {it.get('a')!r}")
                seen.add(n)
                if n and re.search(r"\b" + re.escape(n) + r"\b", norm(r.get("prompt", ""))) and len(n) > 3:
                    errs.append(f"{w}: prompt contains the answer {it.get('a')!r}")
            for f in ("title", "prompt"):
                if not r.get(f): errs.append(f"{w}: missing {f}")
        elif k == "wall":
            g = r.get("groups", [])
            if len(g) != 4 or any(len(x.get("items", [])) != 4 or not x.get("label") for x in g):
                errs.append(f"{w}: need 4 groups of 4 with labels")
            tiles = [norm(t) for x in g for t in x.get("items", [])]
            if len(set(tiles)) != 16: errs.append(f"{w}: tiles must be 16 distinct strings")
            if any(len(t) > 22 for x in g for t in x.get("items", [])): errs.append(f"{w}: a tile is over 22 characters")
        elif k == "poorly":
            if not r.get("text") or not r.get("why"): errs.append(f"{w}: missing text/why")
            if len(r.get("text", "").split()) > 30: errs.append(f"{w}: over 30 words")
            if "who" in r:
                if not r["who"].get("a"): errs.append(f"{w}: who.a missing")
                for x in norm(r["who"]["a"]).split():
                    if len(x) > 2 and re.search(r"\b" + re.escape(x) + r"\b", norm(r["text"])): errs.append(f"{w}: text contains the name")
            elif not re.fullmatch(r"s0[1-4]e\d\d", r.get("ep", "")): errs.append(f"{w}: needs ep or who")
        else: errs.append(f"{w}: unknown kind {k!r}")
    print(f"{name}: {len(recs)} records")
for e in errs: print("ERROR", e)
print("OK" if not errs else f"{len(errs)} error(s)"); sys.exit(1 if errs else 0)
