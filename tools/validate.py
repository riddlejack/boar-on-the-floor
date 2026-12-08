#!/usr/bin/env python3
"""Check one or more episode content files against the brief.

usage: python3 -I tools/validate.py s02e07 [s02e08 ...]   (or: all)
Exit code 1 if any file has errors.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TRANSCRIPTS = os.environ.get("BOAR_TRANSCRIPTS", "")
CATS = {"name", "place", "insult", "number", "object", "food", "culture", "org", "line", "deed"}
MAIN = ["logan", "kendall", "roman", "shiv", "siobhan", "connor", "tom", "greg", "ken", "romulus"]
REGULARS = ["marcia", "gerri", "frank", "karl", "hugo", "karolina", "stewy", "sandy", "willa", "rava", "kerry",
            "colin", "jess", "matsson", "lukas", "nan", "rhea", "lawrence", "ewan", "caroline", "naomi",
            "mencken", "gil", "nate", "roy", "wambsgans"]

TITLES = {
    "s01e01": "Celebration", "s01e02": "Shit Show at the Fuck Factory", "s01e03": "Lifeboats",
    "s01e04": "Sad Sack Wasp Trap", "s01e05": "I Went to Market", "s01e06": "Which Side Are You On?",
    "s01e07": "Austerlitz", "s01e08": "Prague", "s01e09": "Pre-Nuptial", "s01e10": "Nobody Is Ever Missing",
    "s02e01": "The Summer Palace", "s02e02": "Vaulter", "s02e03": "Hunting", "s02e04": "Safe Room",
    "s02e05": "Tern Haven", "s02e06": "Argestes", "s02e07": "Return", "s02e08": "Dundee", "s02e09": "DC",
    "s02e10": "This Is Not for Tears",
    "s03e01": "Secession", "s03e02": "Mass in Time of War", "s03e03": "The Disruption",
    "s03e04": "Lion in the Meadow", "s03e05": "Retired Janitors of Idaho", "s03e06": "What It Takes",
    "s03e07": "Too Much Birthday", "s03e08": "Chiantishire", "s03e09": "All the Bells Say",
    "s04e01": "The Munsters", "s04e02": "Rehearsal", "s04e03": "Connor's Wedding",
    "s04e04": "Honeymoon States", "s04e05": "Kill List", "s04e06": "Living+", "s04e07": "Tailgate Party",
    "s04e08": "America Decides", "s04e09": "Church and State", "s04e10": "With Open Eyes",
}


def norm(s, keep_parens=False):
    s = s.lower().replace("’", "'").replace("‘", "'")
    if not keep_parens:
        s = re.sub(r"\([^)]*\)", " ", s)  # caption stage directions
    s = re.sub(r"\b[A-Z][A-Z .']+:", " ", s)  # no-op after lower(); kept for clarity
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def load_transcript(ep, body=None):
    if not TRANSCRIPTS or not os.path.isdir(TRANSCRIPTS):
        sys.exit("Set BOAR_TRANSCRIPTS to a local folder of sXXeYY.txt episode transcripts to run validate.py.")
    lines = open(os.path.join(TRANSCRIPTS, ep + ".txt"), encoding="utf-8").read().split("\n")
    if body:
        lines = lines[max(0, body[0] - 1):body[1]]
    raw = "\n".join(lines)
    full = norm(raw, keep_parens=True)  # speaker labels and stage directions kept
    # drop speaker labels like "LOGAN ROY:" so evidence can span them
    raw = re.sub(r"\b[A-Z][A-Z .'\-]{1,30}:", " ", raw)
    return norm(raw), full


def check(ep):
    errs, warns = [], []
    path = os.path.join(ROOT, "content", "episodes", ep + ".json")
    if not os.path.exists(path):
        return [f"missing file {path}"], warns
    try:
        d = json.load(open(path, encoding="utf-8"))
    except Exception as e:  # noqa
        return [f"JSON does not parse: {e}"], warns
    body = d.get("body") or {}
    if not (isinstance(body.get("start"), int) and isinstance(body.get("end"), int) and 1 <= body["start"] < body["end"]):
        errs.append('body: need {"start": first line of the episode proper, "end": last line} (1-based line numbers of the transcript file)')
        tx, tx_full = load_transcript(ep)
    else:
        tx, tx_full = load_transcript(ep, (body["start"], body["end"]))

    def ev_ok(snip, where, maxwords=12, minwords=3):
        if not isinstance(snip, str) or not snip.strip():
            errs.append(f"{where}: missing evidence"); return
        n = norm(snip)
        wc = len(n.split())
        if wc < minwords or wc > maxwords:
            errs.append(f"{where}: evidence must be {minwords}-{maxwords} words, got {wc}: {snip!r}")
        if n not in tx and norm(snip, keep_parens=True) not in tx_full:
            errs.append(f"{where}: not found verbatim in transcript: {snip!r}")

    if d.get("ep") != ep:
        errs.append(f"ep field should be {ep}")
    if d.get("title") != TITLES[ep]:
        errs.append(f"title should be {TITLES[ep]!r}")

    facts = d.get("facts", [])
    if not 30 <= len(facts) <= 55:
        errs.append(f"facts: want 35-50, got {len(facts)}")
    ids = set()
    n_cryptic = n_open = n_easy = 0
    title_l = TITLES[ep].lower()
    for i, f in enumerate(facts):
        w = f.get("id", f"facts[{i}]")
        if f.get("id") in ids or not re.fullmatch(ep + r"-f\d\d", f.get("id", "")):
            errs.append(f"{w}: id must be unique and look like {ep}-f01")
        ids.add(f.get("id"))
        if f.get("cat") not in CATS:
            errs.append(f"{w}: bad cat {f.get('cat')!r}")
        if f.get("niche") not in (1, 2, 3, 4, 5):
            errs.append(f"{w}: niche must be 1-5")
        elif f["niche"] <= 2:
            n_easy += 1
        for k in ("scene", "plain", "oblique", "note"):
            if not isinstance(f.get(k), str) or len(f[k].strip()) < 4:
                errs.append(f"{w}: missing {k}")
        for k in ("plain", "oblique", "cryptic"):
            q = f.get(k)
            if q is None:
                continue
            if not q.strip().endswith(("?", ".", "\"", "'")):
                warns.append(f"{w}.{k}: does not read as a full sentence: {q!r}")
            if re.search(r":\s*$", q) or "____" in q:
                errs.append(f"{w}.{k}: label-and-colon or blank-stub phrasing")
            if re.search(r"\bs0?\d\s*e0?\d\b|season \w+,? episode", q, re.I):
                errs.append(f"{w}.{k}: names the season/episode")
            if len(title_l) > 3 and re.search(r"\b" + re.escape(title_l) + r"\b", q.lower()) and k != "plain":
                warns.append(f"{w}.{k}: seems to contain this episode's title")
            for a in f.get("answers", []):
                an = norm(a.get("a", ""))
                if len(an) > 3 and re.search(r"\b" + re.escape(an) + r"\b", norm(q)):
                    errs.append(f"{w}.{k}: question contains the answer {a.get('a')!r}")
        c = f.get("cryptic")
        if c is not None:
            if not c.strip():
                errs.append(f"{w}: cryptic must be omitted, not empty")
            n_cryptic += 1
            hit = [m for m in MAIN + REGULARS if re.search(r"\b" + m + r"\b", c.lower())]
            if hit:
                errs.append(f"{w}.cryptic: names a regular character ({', '.join(hit)})")
        ans = f.get("answers")
        if not isinstance(ans, list) or not ans:
            errs.append(f"{w}: answers must be a non-empty list")
        else:
            for a in ans:
                if not isinstance(a.get("a"), str) or not a["a"].strip():
                    errs.append(f"{w}: answer missing 'a'")
                if not isinstance(a.get("alt", []), list):
                    errs.append(f"{w}: alt must be a list")
        if f.get("grade") not in ("exact", "open"):
            errs.append(f"{w}: grade must be exact|open")
        elif f["grade"] == "open":
            n_open += 1
        ev_ok(f.get("ev"), w + ".ev")
    if n_cryptic < 20:
        errs.append(f"facts: need at least 20 with cryptic, got {n_cryptic}")
    if facts and n_open > len(facts) / 4 + 1:
        errs.append(f"facts: too many open-graded ({n_open}); at most a quarter")
    if n_easy > 5:
        errs.append(f"facts: {n_easy} at niche 1-2; at most five")

    lists = d.get("lists", [])
    if not 2 <= len(lists) <= 6:
        errs.append(f"lists: want 2-5, got {len(lists)}")
    for i, l in enumerate(lists):
        w = l.get("id", f"lists[{i}]")
        if not re.fullmatch(ep + r"-l\d\d", l.get("id", "")):
            errs.append(f"{w}: id must look like {ep}-l01")
        for k in ("title", "prompt"):
            if not isinstance(l.get(k), str) or not l[k].strip():
                errs.append(f"{w}: missing {k}")
        items = l.get("items", [])
        if len(items) < 4:
            errs.append(f"{w}: a list needs at least 4 items")
        seen = set()
        for it in items:
            if not isinstance(it.get("a"), str) or not it["a"].strip():
                errs.append(f"{w}: item missing 'a'")
            k = norm(it.get("a", ""))
            if k in seen:
                errs.append(f"{w}: duplicate item {it.get('a')!r}")
            seen.add(k)
        ev_ok(l.get("ev"), w + ".ev")

    for i, p in enumerate(d.get("people", [])):
        w = f"people[{i}] {p.get('name')}"
        if p.get("kind") not in ("seen", "mentioned"):
            errs.append(f"{w}: kind must be seen|mentioned")
        if not isinstance(p.get("role"), str) or not p["role"].strip():
            errs.append(f"{w}: missing role")
        cl = p.get("clues", [])
        if len(cl) != 3:
            errs.append(f"{w}: need exactly 3 clues")
        first = norm(p.get("name", "")).split(" ")
        for c in cl:
            if any(len(part) > 2 and re.search(r"\b" + re.escape(part) + r"\b", norm(c)) for part in first):
                errs.append(f"{w}: a clue contains the name")
        ev_ok(p.get("ev"), w + ".ev", minwords=1)

    beats = d.get("beats", [])
    if not 10 <= len(beats) <= 13:
        errs.append(f"beats: want 10-12, got {len(beats)}")
    if sum(1 for b in beats if b.get("w") == 1) < 3:
        errs.append("beats: need at least three w:1 beats")
    for i, b in enumerate(beats):
        if b.get("w") not in (1, 2, 3) or not isinstance(b.get("t"), str):
            errs.append(f"beats[{i}]: need t and w 1-3")
        elif len(title_l) > 6 and title_l in b["t"].lower():
            errs.append(f"beats[{i}]: contains the episode title")

    quotes = d.get("quotes", [])
    if not 8 <= len(quotes) <= 11:
        errs.append(f"quotes: want 8-10, got {len(quotes)}")
    for i, q in enumerate(quotes):
        if not isinstance(q.get("by"), str) or not q["by"].strip():
            errs.append(f"quotes[{i}]: missing by")
        ev_ok(q.get("q"), f"quotes[{i}].q", maxwords=22, minwords=4)

    odd = d.get("oddities", [])
    if not 8 <= len(odd) <= 13:
        errs.append(f"oddities: want 8-12, got {len(odd)}")
    for i, o in enumerate(odd):
        if not isinstance(o.get("t"), str):
            errs.append(f"oddities[{i}]: missing t")
        ev_ok(o.get("ev"), f"oddities[{i}].ev")

    poorly = d.get("poorly", [])
    if len(poorly) != 4:
        errs.append(f"poorly: want 4, got {len(poorly)}")
    for i, p in enumerate(poorly):
        for k in ("text", "why"):
            if not isinstance(p.get(k), str) or not p[k].strip():
                errs.append(f"poorly[{i}]: missing {k}")
        if len((p.get("text") or "").split()) > 30:
            errs.append(f"poorly[{i}]: over 30 words; aim for 25 or fewer")
        hit = [m for m in MAIN + REGULARS + ["waystar", "royco", "atn", "gojo", "pierce"]
               if re.search(r"\b" + m + r"\b", (p.get("text") or "").lower())]
        if hit:
            errs.append(f"poorly[{i}]: contains show names ({', '.join(hit)})")
    return errs, warns


def main():
    eps = sys.argv[1:]
    if eps == ["all"]:
        eps = sorted(TITLES)
    if not eps:
        print(__doc__); sys.exit(2)
    bad = 0
    for ep in eps:
        if ep not in TITLES:
            print(f"{ep}: unknown episode id"); bad += 1; continue
        errs, warns = check(ep)
        for w in warns:
            print(f"{ep}  warn  {w}")
        for e in errs:
            print(f"{ep}  ERROR {e}")
        print(f"{ep}: {'OK' if not errs else str(len(errs)) + ' error(s)'}")
        bad += bool(errs)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
