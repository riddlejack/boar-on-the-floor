#!/usr/bin/env python3
"""Pull the script excerpt behind a fact: the sentence(s) of the aired captions that contain its
evidence snippet. Used by build.py; `python3 -I tools/quotes.py s02e07` prints a few to eyeball."""
import json
import os
import re
import sys

TRANSCRIPTS = os.environ.get("BOAR_TRANSCRIPTS", "")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_cache = {}
TOK = re.compile(r"[a-z0-9]+")


def has_transcripts():
    return bool(TRANSCRIPTS and os.path.isdir(TRANSCRIPTS) and os.path.isfile(os.path.join(TRANSCRIPTS, "s01e01.txt")))


def _load(ep, body):
    """(text, tokens, tokens without speaker labels and stage directions) for the episode body.
    Same text as _load_lines, so a character offset means the same thing everywhere here."""
    return _load_lines(ep, body)[2:]


def _find(tokens, want):
    n = len(want)
    if not n:
        return None
    first = want[0]
    for i in range(len(tokens) - n + 1):
        if tokens[i][0] == first and all(tokens[i + j][0] == want[j] for j in range(1, n)):
            return tokens[i][1], tokens[i + n - 1][2]
    return None


def _find_all(tokens, want):
    n = len(want)
    out = []
    if not n:
        return out
    first = want[0]
    for i in range(len(tokens) - n + 1):
        if tokens[i][0] == first and all(tokens[i + j][0] == want[j] for j in range(1, n)):
            out.append((tokens[i][1], tokens[i + n - 1][2]))
    return out


def _sentence(text, a, b, max_words, min_words):
    """The sentence(s) of `text` around the span a..b, grown to a readable size."""
    # a full stop ends a sentence, but not the one in "Mr. Furness", "N. Bonaparte" or "D. C."
    ends = [m.end() for m in re.finditer(r"[.?!]+[\"')\]]*\s", text)
            if not re.search(r"(?:\b(?:Mr|Mrs|Ms|Dr|St|Sr|Jr)|(?<![\w'])[A-HJ-Z])\.$", text[max(0, m.start() - 4):m.start() + 1])]

    def left(pos):
        prev = [e for e in ends if e <= pos]
        return prev[-1] if prev else 0

    def right(pos):
        nxt = [e for e in ends if e >= pos]
        return nxt[0] if nxt else len(text)

    s, e = left(a), right(b)
    words = lambda x, y: len(text[x:y].split())
    # grow to a readable size: one sentence back first (the set-up), then one forward
    for _ in range(3):
        if words(s, e) >= min_words:
            break
        s2 = left(max(0, s - 2))
        if s2 < s and words(s2, e) <= max_words:
            s = s2
        e2 = right(min(len(text), e + 1))
        if words(s, e) < min_words and e2 > e and words(s, e2) <= max_words:
            e = e2
    out = text[s:e].strip()
    if len(out.split()) > max_words:      # a run-on caption: keep a window around the evidence
        s2, e2 = max(s, a - 140), min(e, b + 140)
        out = ("… " if s2 > s else "") + text[s2:e2].strip() + (" …" if e2 < e else "")
        s, e = s2, e2
    out = re.sub(r"^[-\s]+", "", out)
    out = re.sub(r"\s+-(?!-)\s*", " — ", out)   # caption dashes mark a change of speaker
    return re.sub(r"\s+", " ", out).strip(), s, e


def _where(out, s, e, a=None, b=None):
    """Where a piece of script is, so that pieces that overlap can be shown as one: the characters shown (s, e), the
    words to mark in them (a, b), and whether a sentence was cut short at its start or end."""
    return {"s": s, "e": e, "a": a, "b": b, "lead": out.startswith("… "), "trail": out.endswith(" …")}


def where_lines(ep, body, first, last, at=None):
    """The same for whole caption lines, with the words `at` marked."""
    lines, starts, text, full, clean = _load_lines(ep, body)
    lo, hi = starts[first], starts[last] + len(lines[last])
    span = _find([t for t in full if lo <= t[1] and t[2] <= hi], TOK.findall(at.lower())) if at else None
    w = _where("", lo, hi, *(span or (None, None)))
    while span and w["b"] < hi and text[w["b"]] in ".?!,;:\"')…":
        w["b"] += 1
    return w


def clusters(wheres, gap=40):
    """Which of [(episode, where)] come from one stretch of script: lists of indexes, those that overlap or all but
    touch together, each in the order they come in the episode."""
    out, end = [], None
    for i in sorted((i for i, w in enumerate(wheres) if w), key=lambda i: (wheres[i][0], wheres[i][1]["s"], wheres[i][1]["e"])):
        ep, w = wheres[i]
        if end and end[0] == ep and w["s"] - end[1] <= gap:
            out[-1].append(i)
            end = (ep, max(end[1], w["e"]))
        else:
            out.append([i])
            end = (ep, w["e"])
    return out


def stretch(ep, body, wheres, breaks=False):
    """One stretch of script that covers several pieces, each piece's words marked:
    {'t': [[text], [marked text, [which pieces]], …], 'r': [first line, last line], 'h': the lines the marks span}.
    A dash on a new line marks a change of speaker; breaks=True keeps the caption line breaks too."""
    import bisect
    lines, starts, text = _load_lines(ep, body)[:3]
    s, e = min(w["s"] for w in wheres), max(w["e"] for w in wheres)
    first, last = _lines_of_span(ep, body, s, e)
    buf = list(text)
    if breaks:
        for i in range(first + 1, last + 1):
            buf[starts[i] - 1] = "\n"
    marks = []                              # [a, b, [pieces]], in order, none overlapping
    for i, w in sorted(((i, w) for i, w in enumerate(wheres) if w["a"] is not None), key=lambda x: (x[1]["a"], -x[1]["b"])):
        a = max(w["a"], marks[-1][1]) if marks else w["a"]
        while a < w["b"] and text[a] in " ,;":          # what is left of a mark that starts inside another
            a += 1
        if a < w["b"]:
            marks.append([a, w["b"], [i]])
        else:
            marks[-1][2].append(i)
    out, pos = "", s
    for a, b, _ in marks:
        out += "".join(buf[pos:a]) + "\x01" + "".join(buf[a:b]) + "\x02"
        pos = b
    out += "".join(buf[pos:e])
    if any(re.match(r"\s*-", x) or " - " in x for x in lines[first:last + 1]):
        out = re.sub(r"(^|\s)(\x01?)-(?!-)\s*(?=[^\s-])", lambda m: ("" if m.start() == 0 else "\n") + "— " + m.group(2), out)
    out = re.sub(r"[ \t]+", " ", re.sub(r"[ \t]*\n\s*", "\n", out)).strip()
    if any(w["lead"] for w in wheres if w["s"] == s):
        out = "… " + out
    if any(w["trail"] for w in wheres if w["e"] == e):
        out += " …"
    seg = []
    for k, x in enumerate(re.split("[\x01\x02]", out)):
        if k % 2:
            seg.append([x, marks[k // 2][2]])
        elif x:
            seg.append([x])
    row = lambda p: bisect.bisect_right(starts, p) - 1
    return {"t": seg, "r": [first, last], "h": [row(marks[0][0]), row(marks[-1][1] - 1)] if marks else None}


def _lines_of_span(ep, body, s, e):
    """[first, last] caption line (0-based, within the episode body) that the span s..e touches."""
    import bisect
    starts = _load_lines(ep, body)[1]
    while s < e and _load_lines(ep, body)[2][s] == " ":
        s += 1
    return [max(0, bisect.bisect_right(starts, s) - 1), max(0, bisect.bisect_right(starts, max(s, e - 1)) - 1)]


def episode_lines(ep, body):
    """The episode body as cleaned caption lines: what the transcript viewer shows, and what every
    line range in data.json indexes."""
    return _load_lines(ep, body)[0]


def excerpt(ep, body, ev, max_words=46, min_words=9, where=False):
    """The sentence(s) around `ev` in the episode body, or '' if it cannot be located.
    where=True: (excerpt, [first line, last line]) instead."""
    text, full, clean = _load(ep, body)
    want = TOK.findall(ev.lower().replace("’", "'"))
    span = _find(clean, want) or _find(full, want)
    if not span:
        return ("", None) if where else ""
    out, s, e = _sentence(text, span[0], span[1], max_words, min_words)
    return (out, _lines_of_span(ep, body, s, e)) if where else out


def line_for(ep, body, texts, near=None, max_words=34, min_words=5, labels=False):
    """The sentence in which one answer is said: the first of `texts` (the answer, then its accepted
    forms) that occurs in the episode. With `near` (an evidence snippet from the same scene) the
    occurrence closest to it wins; otherwise the first. Returns (line, [first line, last line], where): see _where."""
    text, full, clean = _load(ep, body)
    anchor = None
    if near:
        w = TOK.findall(near.lower().replace("’", "'"))
        sp = _find(clean, w) or _find(full, w)
        anchor = sp[0] if sp else None
    for t in texts:
        want = TOK.findall(t.lower().replace("’", "'"))
        # dialogue only, unless labels=True (then a speaker label or stage direction may match too)
        hits = _find_all(full if labels else clean, want)
        # not the title card the captions open with ("Succession 2x01 The Summer Palace")
        hits = [h for h in hits if not re.search(r"Succession \dx\d\d\s*$", text[max(0, h[0] - 24):h[0]])]
        if not hits:
            continue
        a, b = min(hits, key=lambda h: abs(h[0] - anchor)) if anchor is not None else hits[0]
        out, s, e = _sentence(text, a, b, max_words, min_words)
        return out, _lines_of_span(ep, body, s, e), _where(out, s, e, a, b)
    return "", None, None


def line_at(ep, body, row, at, max_words=34, min_words=5):
    """The sentence in which `at` is said at (or nearest to) caption line `row`: (line, [first, last], where).
    For an answer whose place has been picked by hand; ('', None, None) if the words are nowhere in the episode."""
    lines, starts, text, full, clean = _load_lines(ep, body)
    hits = _find_all(full, TOK.findall(at.lower()))
    if not hits or not 0 <= row < len(lines):
        return "", None, None
    a, b = min(hits, key=lambda h: abs(h[0] - starts[row]))
    out, s, e = _sentence(text, a, b, max_words, min_words)
    return out, _lines_of_span(ep, body, s, e), _where(out, s, e, a, b)


def around(ep, body, lr, want_words=34, most=58):
    """Lines lr grown to a passage that shows who is talking about what: earlier lines first, then later ones."""
    lines = _load_lines(ep, body)[0]
    a, b = lr
    words = lambda x, y: sum(len(l.split()) for l in lines[x:y + 1])
    for _ in range(4):
        if words(a, b) >= want_words:
            break
        if a > 0 and words(a - 1, b) <= most:
            a -= 1
        if b + 1 < len(lines) and words(a, b) < want_words and words(a, b + 1) <= most:
            b += 1
    return a, b


def passage(ep, body, first, last, at):
    """Caption lines first..last as shown under an answer, split around the words `at`:
    {'t': [before, the words, after], 'lr': [first, last], 'hr': the lines the words are on}, or None if
    those lines do not hold the words. A line break is kept; a dash marks a change of speaker."""
    import bisect
    lines, starts, text, full, clean = _load_lines(ep, body)
    if not 0 <= first <= last < len(lines):
        return None
    lo, hi = starts[first], starts[last] + len(lines[last])
    want = TOK.findall(at.lower())
    span = _find([t for t in full if lo <= t[1] and t[2] <= hi], want)
    if not span:
        return None
    a, b = span
    while b < hi and text[b] in ".?!,;:\"')…":
        b += 1
    row = lambda pos: bisect.bisect_right(starts, pos) - 1
    out = []
    for i in range(first, last + 1):            # joins between caption lines become newlines, marks go round the words
        s, e = starts[i], starts[i] + len(lines[i])
        seg = text[s:e]
        for pos, m in ((b, "\x02"), (a, "\x01")):
            if s <= pos <= e and (pos < e or m == "\x02" or i == last) and not (m == "\x02" and pos == s):
                seg = seg[:pos - s] + m + seg[pos - s:]
        out.append(seg)
    block = "\n".join(out)
    block = re.sub(r"(^|\n|[ \t])(\x01?)-\s*(?=[^\s-])", lambda m: ("" if m.start() == 0 else "\n") + "— " + m.group(2), block) \
        if any(re.match(r"\s*-", x) or " - " in x for x in lines[first:last + 1]) else block
    block = re.sub(r"[ \t]+", " ", re.sub(r" ?\n ?", "\n", block))
    pre, rest = block.split("\x01")
    hit, post = rest.split("\x02")
    return {"t": [pre, hit, post], "lr": [first, last], "hr": [row(a), row(b - 1)]}


_lcache = {}


def _load_lines(ep, body):
    key = (ep, tuple(body) if body else None)
    if key not in _lcache:
        if not TRANSCRIPTS or not os.path.isdir(TRANSCRIPTS):
            raise FileNotFoundError("Set BOAR_TRANSCRIPTS to a local folder of sXXeYY.txt episode transcripts.")
        raw = open(os.path.join(TRANSCRIPTS, ep + ".txt"), encoding="utf-8").read().split("\n")
        if body:
            raw = raw[max(0, body[0] - 1):body[1]]
        lines = []
        for l in raw:
            l = re.sub(r"\s+", " ", l.replace("’", "'").replace("‘", "'").replace("♪", " ")).strip()
            if not l:
                continue
            if lines and re.search(r"\b(Mr|Mrs|Ms|Dr|St|Sr|Jr)\.$", lines[-1]):   # the source breaks after "Mr."
                lines[-1] += " " + l
            else:
                lines.append(l)
        starts, pos = [], 0
        for l in lines:
            starts.append(pos)
            pos += len(l) + 1
        text = " ".join(lines)
        full = [(m.group(0), m.start(), m.end()) for m in TOK.finditer(text.lower())]
        blank = re.sub(r"\([^)]*\)", lambda m: " " * len(m.group(0)), text)
        blank = re.sub(r"\b[A-Z][A-Z .'\-]{1,30}:", lambda m: " " * len(m.group(0)), blank)
        clean = [(m.group(0), m.start(), m.end()) for m in TOK.finditer(blank.lower())]
        _lcache[key] = (lines, starts, text, full, clean)
    return _lcache[key]


def context(ep, body, ev, before=4, after=3, pre_words=60, post_words=40):
    """The caption lines around `ev`: {'pre', 'hit', 'post'}, newline-separated, or None if it
    cannot be located. The captions carry no speaker names; a leading dash marks a change of
    speaker inside one caption."""
    lines, starts, text, full, clean = _load_lines(ep, body)
    want = TOK.findall(ev.lower().replace("’", "'"))
    span = _find(clean, want) or _find(full, want)
    if not span:
        return None
    a, b = span
    while b < len(text) and text[b] in ".?!,;:\"')…":      # keep the closing punctuation with the line
        b += 1
    import bisect
    la, lb = bisect.bisect_right(starts, a) - 1, bisect.bisect_right(starts, b - 1) - 1

    def piece(x, y):          # text[x:y] with the joins between caption lines turned back into newlines
        out = []
        for i in range(bisect.bisect_right(starts, x) - 1, len(lines)):
            s, e = starts[i], starts[i] + len(lines[i])
            if s >= y:
                break
            seg = text[max(s, x):min(e, y)]
            if seg.strip():
                out.append(seg.strip())
        return "\n".join(out)

    pre_lines = lines[max(0, la - before):la]
    while pre_lines and sum(len(l.split()) for l in pre_lines) > pre_words:
        pre_lines.pop(0)
    post_lines = lines[lb + 1:lb + 1 + after]
    while post_lines and sum(len(l.split()) for l in post_lines) > post_words:
        post_lines.pop()
    head, tail = piece(starts[la], a), piece(b, starts[lb] + len(lines[lb]))
    pre = "\n".join(pre_lines + ([head] if head else []))
    post = "\n".join(([tail] if tail else []) + post_lines)
    hit = piece(a, b)
    block = pre + ("\n" if pre and not head else " " if pre else "") + "\x01" + hit + "\x02" + \
        (" " if tail else "\n" if post else "") + post
    block = re.sub(r"(^|\n|\s)-\s+(?=\S)", lambda m: ("" if m.start() == 0 else "\n") + "— ", block)
    block = re.sub(r"[ \t]+", " ", block)
    block = re.sub(r" ?\n ?", "\n", block)
    pre, rest = block.split("\x01")
    hit, post = rest.split("\x02")
    return {"pre": pre, "hit": hit, "post": post,
            "lines": [la - len(pre_lines), lb + len(post_lines), la, lb]}   # shown from, to; the line itself from, to


if __name__ == "__main__":
    ep = sys.argv[1]
    d = json.load(open(os.path.join(ROOT, "content", "episodes", ep + ".json"), encoding="utf-8"))
    b = (d["body"]["start"], d["body"]["end"]) if d.get("body") else None
    for f in d["facts"][:12]:
        print(f["id"], "|", f["ev"], "\n   ->", excerpt(ep, b, f["ev"]))
