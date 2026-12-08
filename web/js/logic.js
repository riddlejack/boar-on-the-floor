// The game's rules as pure functions: no DOM, no storage, no network. Ported from version one (site/index.html, the
// block between LOGIC-BEGIN and LOGIC-END): answer matching, Leitner scheduling, queue building, placement and order
// scoring are that code unchanged, apart from an optional interval scale on grade(). Below them, the pieces this
// version adds: tier and retire filters, register fallback, the in-session return rule, Continuity's insertion game,
// the offline send queue, and the counts the Record page draws. tests/logic.test.mjs runs all of it under node.

export const DAY = 86400000;
export const INTERVALS = [0, 1, 3, 7, 21];          // Leitner boxes 0-4, in days

/* ---------- answer matching (version one) ---------- */

export function norm(s) {
  let t = String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  t = t.replace(/&/g, ' and ');
  t = t.replace(/(\d),(?=\d)/g, '$1');                 // 1,000,000 -> 1000000
  t = t.replace(/(\d)\.(?=\d)/g, '$1_');               // keep decimals distinct: 2.5 != 25
  t = t.replace(/['‘’ʼ`.]/g, '');       // logan's -> logans, u.s. -> us
  t = t.replace(/[^a-z0-9_]+/g, ' ').trim();
  return t.replace(/^(a|an|the) /, '');
}

export function lev(a, b, max) {
  if (max == null) max = Infinity;
  if (a === b) return 0;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > max) return max + 1;
  let prev = new Array(lb + 1), cur = new Array(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;
  for (let i = 1; i <= la; i++) {
    cur[0] = i;
    let rowMin = i;
    for (let j = 1; j <= lb; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (cur[j] < rowMin) rowMin = cur[j];
    }
    if (rowMin > max) return max + 1;
    const tmp = prev; prev = cur; cur = tmp;
  }
  return prev[lb];
}

// How many typos an accepted form tolerates: none for numbers or short strings.
export function allowance(form) {
  if (/\d/.test(form)) return 0;
  if (form.length >= 9) return 2;
  if (form.length >= 5) return 1;
  return 0;
}

function forms(part) {
  const out = [];
  if (!part) return out;
  const list = [part.a].concat(Array.isArray(part.alt) ? part.alt : []);
  for (const x of list) { const n = norm(x); if (n && out.indexOf(n) < 0) out.push(n); }
  return out;
}

// fuzzy=false: exact after normalising (used on every keystroke).
// fuzzy=true: also within edit distance (used when the player presses Enter).
export function matchPart(input, part, fuzzy) {
  const t = norm(input);
  if (!t) return false;
  const fs = forms(part);
  if (fs.indexOf(t) >= 0) return true;
  if (!fuzzy || t.length < 5 || /\d/.test(t)) return false;
  for (const f of fs) {
    const k = allowance(f);
    if (k && lev(t, f, k) <= k) return true;
  }
  return false;
}

// First unfilled part the input matches. Exact matches win over fuzzy ones.
// strict: only the next unfilled part may be taken (ordered lists).
export function matchFirst(input, parts, filled, o) {
  o = o || {};
  const res = { i: -1, later: false, dup: false };
  const passes = o.fuzzy ? [false, true] : [false];
  for (const fz of passes) {
    for (let i = 0; i < parts.length; i++) {
      if (!matchPart(input, parts[i], fz)) continue;
      if (filled[i]) { res.dup = true; continue; }
      if (o.strict && i !== filled.indexOf(false)) { res.later = true; continue; }
      res.i = i;
      return res;
    }
  }
  return res;
}

// Speaker names: the usual rule, plus a surname added to a one-word cue ("logan roy" for LOGAN). Never the reverse.
export function matchSpeaker(input, by) {
  if (matchPart(input, { a: by, alt: [] }, true)) return true;
  const t = norm(input), b = norm(by);
  if (!t || !b || b.indexOf(' ') >= 0) return false;
  const w = t.split(' ');
  return w.length >= 2 && w.length <= 3 && w[0] === b;
}

// The names on offer for what has been typed: those that start with it, or have a word that does, in the given order.
export function suggest(names, typed, max = 6) {
  const t = norm(typed);
  if (!t) return [];
  return names.filter((nm) => { const k = norm(nm); return k.indexOf(t) === 0 || k.indexOf(` ${t}`) >= 0; }).slice(0, max);
}
// Tab through k suggestions: from nothing chosen (-1) to the first, then round; step -1 goes back.
export function cycle(at, k, step = 1) {
  if (k <= 0) return -1;
  if (at < 0) return step > 0 ? 0 : k - 1;
  return (at + step + k) % k;
}

/* ---------- spaced repetition (version one, plus the review-load scale) ---------- */

// The review load setting scales every interval: heavy brings items back sooner, relaxed later.
export const LOADS = { relaxed: 1.75, standard: 1, heavy: 0.5 };
export const loadScale = (load) => LOADS[load] || 1;

// how: undefined for right/wrong; 'hard' = right but the box does not move. scale: the review load (1 = as before).
export function grade(rec, right, now, how, scale) {
  const k = scale > 0 ? scale : 1;
  const r = Object.assign({ b: 0, d: 0, n: 0, r: 0, t: 0 }, rec || {});
  r.n += 1;
  if (right && how === 'hard') {
    r.r += 1;
    r.d = now + Math.round(Math.max(1, INTERVALS[r.b]) * DAY * k);
  } else if (right) {
    r.r += 1;
    r.b = Math.min(4, r.b + 1);
    r.d = now + Math.round(INTERVALS[r.b] * DAY * k);
  } else {
    r.b = 0;
    r.d = now;
  }
  r.t = now;
  return r;
}

export function isDue(rec, now) { return !!rec && typeof rec.d === 'number' && rec.d <= now; }

export function shuffle(a, rng) {
  rng = rng || Math.random;
  const out = a.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = out[i]; out[i] = out[j]; out[j] = t;
  }
  return out;
}

// A miss is due at once, so a rebuilt queue used to open with his misses in the order he made them. Now: what is due
// comes in a shuffled order with one or two new items between each; a miss made in the last half hour ("fresh") is
// held back by the in-session return rule (returns: the setting; 'due' keeps it out until the queue runs dry); then
// the rest of the unseen, then what is not due yet, by due date.
export const FRESH_MS = 30 * 60 * 1000;
export function buildQueue(ids, recs, now, rng, returns) {
  rng = rng || Math.random;
  const due = [], fresh = [], unseen = [], rest = [];
  for (const id of ids) {
    const r = recs[id];
    if (!r || !r.n) unseen.push(id);
    else if (!isDue(r, now)) rest.push(id);
    else if (r.b === 0 && now - (r.t || 0) < FRESH_MS && now >= (r.t || 0)) fresh.push(id);
    else due.push(id);
  }
  rest.sort((a, b) => recs[a].d - recs[b].d);
  const news = shuffle(unseen, rng);
  let out = [];
  for (const id of shuffle(due, rng)) {
    out.push(id);
    const k = 1 + Math.floor(rng() * 2);
    for (let i = 0; i < k && news.length; i++) out.push(news.shift());
  }
  out = out.concat(news);
  const hold = returns === 'due' ? [] : shuffle(fresh, rng);
  const pending = new Set();
  for (const id of hold) { out = insertReturn(out, 0, id, returns || 'later', rng, pending); pending.add(id); }
  return out.concat(returns === 'due' ? shuffle(fresh, rng) : [], rest);
}

export function queueCounts(ids, recs, now) {
  let due = 0, unseen = 0, right = 0;
  for (const id of ids) {
    const r = recs[id];
    if (!r || !r.n) unseen++;
    else { if (isDue(r, now)) due++; if (r.r > 0) right++; }
  }
  return { total: ids.length, due, unseen, right };
}

/* ---------- the in-session return rule ---------- */

// When a missed item comes back within a session: after a number of other items drawn at random from a range, so
// misses do not come back in the order he made them. 'due': not in this session (it waits for its due date).
export const RETURNS = { soon: [10, 18], later: [25, 40], far: [50, 80], due: null };
export const RETURN_DEFAULT = 'later';
export function returnGap(mode, rnd) {
  const r = Object.prototype.hasOwnProperty.call(RETURNS, mode) ? RETURNS[mode] : RETURNS[RETURN_DEFAULT];
  if (!r) return 0;
  return r[0] + Math.floor((rnd || Math.random)() * (r[1] - r[0] + 1));
}

// The queue with x put back about a gap past pos (at the end if the queue is shorter). mode: a setting, or the gap
// itself as a number. pending: the ids of other misses on their way back; x never lands next to one of them when
// there is anywhere else near to go, so two misses in a row do not return in a row. Entries may be ids or {id}. Pure.
export function insertReturn(queue, pos, x, mode, rnd, pending) {
  const k = typeof mode === 'number' ? mode : returnGap(mode, rnd);
  if (!k) return queue.slice();
  const out = queue.slice();
  const idOf = (e) => (e && typeof e === 'object' ? e.id : e);
  const hot = (e) => !!pending && e != null && pending.has(idOf(e));
  const clear = (at) => !hot(out[at - 1]) && !hot(out[at]);
  const want = Math.min(pos + k, out.length);
  let at = want;
  if (pending && pending.size && !clear(at)) {
    for (let d = 1; d <= 6; d++) {
      if (want + d <= out.length && clear(want + d)) { at = want + d; break; }
      if (want - d >= pos + 2 && clear(want - d)) { at = want - d; break; }
    }
  }
  out.splice(at, 0, x);
  return out;
}

// An overturn to "right" takes back the return: the next copy of id at or after pos goes.
export function cancelReturn(queue, pos, id) {
  const k = queue.indexOf(id, pos);
  if (k < 0) return queue.slice();
  const out = queue.slice();
  out.splice(k, 1);
  return out;
}

/* ---------- what is in play: tier, retired, register ---------- */

// Bench facts are weaker and stay out unless "Include the bench" is on.
export const tierOk = (f, bench) => !f || f.tier !== 'bench' || !!bench;

// Items whose id is not retired. retired: an array or a Set of ids.
export function notRetired(items, retired) {
  const set = retired instanceof Set ? retired : new Set(retired || []);
  if (!set.size) return items.slice();
  return items.filter((x) => !set.has(x.id));
}

// The register actually shown for a fact: cryptic falls back to oblique, oblique to plain.
export function registerUsed(f, reg) {
  if (reg === 'cryptic' && f.cryptic) return 'cryptic';
  if ((reg === 'cryptic' || reg === 'oblique') && f.oblique) return 'oblique';
  return f.plain ? 'plain' : f.oblique ? 'oblique' : 'cryptic';
}
export const questionText = (f, reg) => f[registerUsed(f, reg)] || f.plain || f.oblique || f.cryptic || '';

/* ---------- episodes, placement, ordering (version one) ---------- */

export function seasonOfId(id) { const m = /^s0*(\d+)e/i.exec(String(id || '')); return m ? +m[1] : 0; }
export function epNum(id) { const m = /^s0*(\d+)e0*(\d+)/i.exec(String(id || '')); return m ? (+m[1]) * 100 + (+m[2]) : 0; }

export function placeScore(guess, truth) {
  if (!guess || !truth) return 'miss';
  if (guess === truth) return 'exact';
  const s = seasonOfId(guess);
  return s && s === seasonOfId(truth) ? 'near' : 'miss';
}

export function scoreOrder(placed, correct) {
  const marks = placed.map((id, i) => id === correct[i]);
  return { right: marks.filter(Boolean).length, marks };
}

export function sortBeats(bs) {
  return bs.slice().sort((x, y) => (epNum(x.ep) - epNum(y.ep)) || ((x.i || 0) - (y.i || 0)));
}

function groupBy(arr, key) {
  const out = {};
  for (const x of arr) { const k = key(x); (out[k] = out[k] || []).push(x); }
  return out;
}

export function orderScopes(beats, n) {
  n = n || 5;
  const byEp = groupBy(beats.filter((b) => b && b.ep), (b) => b.ep);
  const eps = Object.keys(byEp);
  const bySeason = groupBy(eps, seasonOfId);
  return {
    episode: eps.some((e) => byEp[e].length >= n),
    season: Object.keys(bySeason).some((s) => bySeason[s].length >= n),
    series: eps.length >= n,
  };
}

function heaviest(list, rng) {
  const w = Math.max.apply(null, list.map((b) => b.w || 0));
  const top = list.filter((b) => (b.w || 0) === w);
  return top[Math.floor(rng() * top.length)];
}

// Returns n beats in their true order, or null when the data cannot support the scope. (Version one's five-beat pick;
// the gauntlet still uses it for its three-beat orders.)
export function pickOrderSet(beats, scope, rng, n) {
  rng = rng || Math.random; n = n || 5;
  const byEp = groupBy(beats.filter((b) => b && b.ep), (b) => b.ep);
  const eps = Object.keys(byEp);
  if (scope === 'episode') {
    const ok = eps.filter((e) => byEp[e].length >= n);
    if (!ok.length) return null;
    const ep = ok[Math.floor(rng() * ok.length)];
    return sortBeats(shuffle(byEp[ep], rng).slice(0, n));
  }
  let pool = eps;
  if (scope === 'season') {
    const bySeason = groupBy(eps, seasonOfId);
    const ok = Object.keys(bySeason).filter((s) => bySeason[s].length >= n);
    if (!ok.length) return null;
    pool = bySeason[ok[Math.floor(rng() * ok.length)]];
  }
  if (pool.length < n) return null;
  return sortBeats(shuffle(pool, rng).slice(0, n).map((e) => heaviest(byEp[e], rng)));
}

export function betterList(old, neu) {
  if (!old) return true;
  if (neu.f !== old.f) return neu.f > old.f;
  return neu.s < old.s;
}

export function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(sec / 60), s = sec % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
}

/* ---------- what to show: which cards a drill draws from, and Roll Call's filters, orders and queue ---------- */

// Which of a drill's cards: due (missed, or its interval is up), new (never answered), missed (the last answer was
// wrong). '' is all of them.
export function pickCards(list, which, recs, now) {
  if (!which) return list;
  return list.filter((x) => {
    const r = recs[x.id], seen = !!(r && r.n);
    return which === 'new' ? !seen : which === 'due' ? seen && isDue(r, now) : seen && r.b === 0;
  });
}

// A list as Roll Call's index sees it. l: the list; best: kv best:list:<id>; rec: its scheduling record.
// state: new (never played here), part (best is short of all of them), done (all of them at least once).
export function listRow(l, best, rec, now, ep) {
  const k = l.items.length, f = best ? Math.min(best.f, k) : 0;
  return { l, id: l.id, k, f, s: best ? best.s : null, state: !best ? 'new' : f >= k ? 'done' : 'part',
    due: !!(rec && rec.n) && isDue(rec, now), d: (rec && rec.d) || 0, t: (rec && rec.t) || 0,
    ep: ep ? ep.id : '', season: ep ? ep.s : 0,
    hay: ` ${norm([l.title, l.prompt, l.oblique, ep ? `s${ep.s}e${ep.e} s${ep.s} e${ep.e} ${ep.title}` : 'series'].filter(Boolean).join(' '))} ` };
}
const HOUR = 3600000;
export const LIST_SIZES = [['4', '4', 4, 4], ['5', '5', 5, 5], ['6', '6 or 7', 6, 7], ['8', '8 or more', 8, Infinity]];
// f: { q, scope ('', 'series', '1'-'4' or an episode id), state ('', new, part, done, due), size, order ('', any, in) }
export function filterLists(rows, f = {}) {
  const toks = norm(f.q || '').split(' ').filter(Boolean);
  const size = LIST_SIZES.find((x) => x[0] === f.size);
  return rows.filter((r) => (!f.scope || (f.scope === 'series' ? !r.ep : /^[1-4]$/.test(f.scope) ? r.season === +f.scope : r.ep === f.scope))
    && (!f.state || (f.state === 'due' ? r.due : r.state === f.state))
    && (!size || (r.k >= size[2] && r.k <= size[3]))
    && (!f.order || (f.order === 'in') === !!r.l.ordered)
    && toks.every((t) => r.hay.indexOf(/^(s\d|e\d+|s\de\d+)$/.test(t) ? ` ${t} ` : t) >= 0));
}
// A number for an id that looks random, the same for the same seed: a shuffle that holds still between redraws.
export function hashOf(id, seed) {
  let x = 2166136261 ^ seed;
  for (let i = 0; i < id.length; i++) x = Math.imul(x ^ id.charCodeAt(i), 16777619);
  x = Math.imul(x ^ (x >>> 15), 2246822507);
  return (x ^ (x >>> 13)) >>> 0;
}
export const LIST_SORTS = [['next', 'Suggested'], ['ep', 'Episode'], ['mix', 'Shuffled'], ['short', 'Shortest'], ['long', 'Longest'], ['close', 'Nearly there'],
  ['fast', 'Fastest time'], ['recent', 'Last played'], ['old', 'Longest ago'], ['az', 'A to Z']];
export function sortLists(rows, sort, seed = 1, now = Date.now()) {
  const ep = (r) => (r.ep ? epNum(r.ep) : 99999);
  const mix = (r) => hashOf(r.id, seed);
  if (sort === 'next') {
    // Ones to go back to (due, or short of complete; longest ago first) with two untried between each; then what was
    // played in the last hour and is not finished with; then the complete ones, longest ago first.
    const back = [], news = [], fresh = [], done = [];
    for (const r of rows) (r.state === 'new' && !r.due ? news : !r.due && r.state === 'done' ? done : r.t && now - r.t < HOUR ? fresh : back).push(r);
    back.sort((a, b) => a.t - b.t);
    news.sort((a, b) => mix(a) - mix(b));
    fresh.sort((a, b) => a.t - b.t);
    done.sort((a, b) => a.t - b.t);
    const out = [];
    while (back.length || news.length) { if (back.length) out.push(back.shift()); out.push(...news.splice(0, back.length || out.length < 2 ? 2 : news.length)); }
    return out.concat(fresh, done);
  }
  const by = {
    ep: (r) => [ep(r)],
    mix: (r) => [mix(r)],
    short: (r) => [r.k, mix(r)],
    long: (r) => [-r.k, mix(r)],
    close: (r) => [r.state === 'part' ? 0 : r.state === 'new' ? 1 : 2, r.state === 'part' ? r.k - r.f : mix(r), -r.k],
    fast: (r) => [r.state === 'done' ? 0 : 1, r.state === 'done' ? r.s : mix(r)],
    recent: (r) => [-r.t, ep(r)],
    old: (r) => [r.t ? 0 : 1, r.t, ep(r)],
    az: (r) => [r.l.title.replace(/^(a|an|the) /i, '').toLowerCase()],
  }[sort] || (() => [0]);
  return rows.map((r, i) => ({ r, i, k: by(r) })).sort((a, b) => {
    for (let j = 0; j < a.k.length; j++) if (a.k[j] !== b.k[j]) return a.k[j] < b.k[j] ? -1 : 1;
    return a.i - b.i;
  }).map((x) => x.r);
}
// The lists lined up to be played: { ids, mixed, label, res: { id: { f, k } } }. Where one is and what is either side.
export function queueAt(q, id) {
  const ids = (q && q.ids) || [], i = ids.indexOf(id);
  return { i, n: ids.length, prev: i > 0 ? ids[i - 1] : null, next: i >= 0 && i < ids.length - 1 ? ids[i + 1] : null };
}

// A wall left half done, as kept: { o: the sixteen tiles as they lay, s: groups found, m: mistakes, t: the guesses as
// groups, k: the guesses tried }. null when there is none or the wall has changed since.
export function wallRun(r, w) {
  if (!r || !Array.isArray(r.o) || !Array.isArray(r.s) || !Array.isArray(r.t) || !r.t.length) return null;
  const now = w.groups.flatMap((g) => g.items);
  if (r.o.length !== now.length || now.some((t) => r.o.indexOf(t) < 0)) return null;
  if (!(r.m >= 0 && r.m < 4) || r.s.length >= 4 || r.s.some((g) => !w.groups[g])) return null;
  return { o: r.o, s: r.s, m: r.m, t: r.t, k: Array.isArray(r.k) ? r.k : [] };
}

/* ---------- Continuity, reworked ---------- */

// The beats in a scope: 'episode' (key: an episode id), 'season' (key: '1'-'4'), 'series'. key '' picks one at random
// among those that can deal `min` beats.
export function scopeBeats(beats, scope, key, rng, min) {
  rng = rng || Math.random; min = min || 5;
  const ok = beats.filter((b) => b && b.ep);
  if (scope === 'series') return ok.length >= min ? sortBeats(ok) : [];
  const keyOf = scope === 'episode' ? (b) => b.ep : (b) => String(seasonOfId(b.ep));
  const groups = groupBy(ok, keyOf);
  let k = key;
  if (!k) {
    const keys = Object.keys(groups).filter((g) => groups[g].length >= min);
    if (!keys.length) return [];
    k = keys[Math.floor(rng() * keys.length)];
  }
  const list = groups[k] || [];
  return list.length >= min ? sortBeats(list) : [];
}

// size beats from a scope's beats, in true order: spread over as many episodes as possible (the heaviest beat of each
// first), so a season's ten come from ten episodes where it has them. size 'all' (or more than there are) is every beat.
export function dealBeats(scopeList, size, rng) {
  rng = rng || Math.random;
  if (size === 'all' || !(size > 0) || size >= scopeList.length) return sortBeats(scopeList);
  const byEp = groupBy(scopeList, (b) => b.ep);
  const eps = shuffle(Object.keys(byEp), rng);
  if (eps.length === 1) return sortBeats(shuffle(scopeList, rng).slice(0, size));
  const left = {};
  for (const e of eps) left[e] = shuffle(byEp[e], rng).sort((a, b) => (b.w || 0) - (a.w || 0));
  const out = [];
  while (out.length < size) {
    let took = false;
    for (const e of eps) {
      if (out.length >= size) break;
      const b = left[e].shift();
      if (b) { out.push(b); took = true; }
    }
    if (!took) break;
  }
  return sortBeats(out);
}

// A beat's place in the show: episode, then order within it.
export const beatKey = (b) => epNum(b.ep) * 1000 + (b.i || 0);

// Where a beat belongs in a timeline that is already in true order: the number of beats before it.
export function correctGap(lineBeats, beat) {
  const k = beatKey(beat);
  let g = 0;
  while (g < lineBeats.length && beatKey(lineBeats[g]) < k) g++;
  return g;
}

// A new insertion run: the beats dealt in a random order; the first goes onto the timeline as it is.
export function newRun(beats, rng, meta) {
  const deck = shuffle(beats.map((b) => b.id), rng);
  const first = deck.shift();
  return Object.assign({ v: 1, deck, line: first ? [first] : [], marks: first ? { [first]: 'given' } : {}, right: 0, wrong: 0, n: beats.length }, meta || {});
}

// Place the next dealt beat at gap g (0 = before everything). The timeline stays in true order whatever he chose:
// right, it goes where he put it; wrong, it goes where it belonged and is marked a miss. Pure: returns a new run and
// what happened ({id, right, gap, correct, off}: off > 0 means he put it that many places too late).
export function placeNext(run, g, byId) {
  if (!run.deck.length) return { run, result: null };
  const id = run.deck[0];
  const lineBeats = run.line.map((x) => byId[x]);
  const correct = correctGap(lineBeats, byId[id]);
  const gap = Math.max(0, Math.min(run.line.length, g | 0));
  const right = gap === correct;
  const line = run.line.slice();
  line.splice(correct, 0, id);
  const next = Object.assign({}, run, {
    deck: run.deck.slice(1), line, marks: Object.assign({}, run.marks, { [id]: right ? 'right' : 'miss' }),
    right: run.right + (right ? 1 : 0), wrong: run.wrong + (right ? 0 : 1),
  });
  return { run: next, result: { id, right, gap, correct, off: gap - correct } };
}

// Five beats, arranged then checked: the correct order, each row with where he had it (had: 0-based) and how far off
// (delta > 0: he had it that many places too late).
export function arrangeCheck(placed, correct) {
  const at = {};
  placed.forEach((id, i) => { at[id] = i; });
  const rows = correct.map((id, i) => ({ id, had: at[id], delta: at[id] - i, right: at[id] === i }));
  return { right: rows.filter((r) => r.right).length, n: rows.length, rows };
}

/* ---------- attempts: what "how" carries ----------
   /api/attempts returns [at, item, kind, mode, right, near, how, ms] and no detail, so the few things the Record page
   needs beyond right and near travel in `how` as short tokens: r:p|o|c the register shown, e:x|n|m where he placed the
   episode (exact, right season, wrong season), hard, 2nd (right on the second guess), flip (he overturned the verdict). */
const REG_CODE = { plain: 'p', oblique: 'o', cryptic: 'c' };
const REG_NAME = { p: 'plain', o: 'oblique', c: 'cryptic' };
const PLACE_CODE = { exact: 'x', near: 'n', miss: 'm' };
const PLACE_NAME = { x: 'exact', n: 'near', m: 'miss' };
export function encodeHow(o) {
  if (!o) return '';
  const t = [];
  if (REG_CODE[o.reg]) t.push('r:' + REG_CODE[o.reg]);
  if (PLACE_CODE[o.place]) t.push('e:' + PLACE_CODE[o.place]);
  if (o.hard) t.push('hard');
  if (o.second) t.push('2nd');
  if (o.flip) t.push('flip');
  return t.join(' ');
}
export function decodeHow(s) {
  const o = { reg: null, place: null, hard: false, second: false, flip: false };
  for (const t of String(s || '').split(/\s+/)) {
    if (t.startsWith('r:')) o.reg = REG_NAME[t.slice(2)] || null;
    else if (t.startsWith('e:')) o.place = PLACE_NAME[t.slice(2)] || null;
    else if (t === 'hard') o.hard = true;
    else if (t === '2nd' || t === 'second') o.second = true;
    else if (t === 'flip' || t === 'overturned') o.flip = true;
  }
  return o;
}

/* ---------- the offline send queue ----------
   One plain object kept in localStorage: { a: [attempt, ...], kv: { key: {value, t} } }. An attempt is added held (the
   player can still overturn it) and released when he moves on; only released ones are sent. Sent ones are removed by
   their cid once the server has them. Pure: every function returns a new queue. */
export const QUEUE_MAX = 5000;
export const emptyQueue = () => ({ a: [], kv: {} });
const qcopy = (q) => ({ a: (q && Array.isArray(q.a) ? q.a : []).slice(), kv: Object.assign({}, q && q.kv) });

export function qAdd(q, attempt, { hold = true } = {}) {
  const out = qcopy(q);
  out.a = out.a.filter((x) => x.cid !== attempt.cid);
  out.a.push(Object.assign({}, attempt, { hold: !!hold }));
  // Over the cap the oldest released attempts go first; a held one is never dropped.
  while (out.a.length > QUEUE_MAX) {
    const k = out.a.findIndex((x) => !x.hold);
    if (k < 0) break;
    out.a.splice(k, 1);
  }
  return out;
}
export function qUpdate(q, cid, patch) {
  const out = qcopy(q);
  out.a = out.a.map((x) => (x.cid === cid ? Object.assign({}, x, patch) : x));
  return out;
}
// Release one attempt (cid) or all of them (no cid): they may be sent now.
export function qRelease(q, cid) {
  const out = qcopy(q);
  out.a = out.a.map((x) => (cid == null || x.cid === cid ? Object.assign({}, x, { hold: false }) : x));
  return out;
}
// What to send: released attempts, oldest first, without the hold flag.
export function qReady(q, max) {
  const ready = (q && q.a || []).filter((x) => !x.hold).slice(0, max || QUEUE_MAX);
  return ready.map((x) => { const y = Object.assign({}, x); delete y.hold; return y; });
}
export function qAck(q, cids) {
  const gone = new Set(cids);
  const out = qcopy(q);
  out.a = out.a.filter((x) => !gone.has(x.cid));
  return out;
}
export function qKv(q, key, value, t) {
  const out = qcopy(q);
  const old = out.kv[key];
  if (!old || t >= old.t) out.kv[key] = { value, t };
  return out;
}
export function qKvAck(q, key, t) {
  const out = qcopy(q);
  if (out.kv[key] && out.kv[key].t === t) delete out.kv[key];
  return out;
}
export const qCount = (q) => (q && q.a ? q.a.filter((x) => !x.hold).length : 0) + (q && q.kv ? Object.keys(q.kv).length : 0);

// Item states the queue still holds win over the server's copy when they are newer (by t).
export function mergeItems(server, pending) {
  const out = Object.assign({}, server || {});
  for (const a of pending || []) {
    if (!a || !a.state || !a.item) continue;
    const cur = out[a.item];
    if (!cur || (a.state.t || 0) >= (cur.t || 0)) out[a.item] = a.state;
  }
  return out;
}

// A queue after another device has answered some of what is in it (changed: a Set of ids): from pos on, those go. One
// missed there comes back after the usual gap, as if it had been missed here. Entries may be ids or {id}. Pure.
export function dropElsewhere(queue, pos, changed, recs, now, mode, rnd, pending) {
  const idOf = (e) => (e && typeof e === 'object' ? e.id : e);
  const gone = (e) => { const id = idOf(e); return changed.has(id) && !!recs[id] && recs[id].n > 0; };
  let out = queue.slice(0, pos).concat(queue.slice(pos).filter((e) => !gone(e)));
  const back = new Set();
  for (const e of queue.slice(pos)) {
    const id = idOf(e);
    if (!gone(e) || back.has(id) || !isDue(recs[id], now)) continue;
    back.add(id);
    out = insertReturn(out, pos, e, mode, rnd, pending);
    if (pending) pending.add(id);
  }
  return out;
}

// When a card he has had before was last answered, for its head: "missed today at 12:20 PM".
export function seenNote(rec, now) {
  if (!rec || !rec.n || !rec.t) return '';
  const day = dayKey(rec.t), t = new Date(rec.t);
  const when = day === dayKey(now) ? `today at ${t.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
    : day === dayKey(now - 86400000) ? 'yesterday' : `on ${t.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  return `${rec.d <= rec.t ? 'missed' : 'right'} ${when}`;     // a miss is due at once, anything else later
}

// The part of an item's state that counts answers: sent with an answer so the server can add it to another device's.
export const baseOf = (rec) => { const o = { t: (rec && rec.t) || 0 }; for (const k of ['n', 'r', 'pe', 'px', 'pn']) if (rec && rec[k]) o[k] = rec[k]; return o; };

// What to call this device.
export function deviceName(ua, touch) {
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return 'iPad';
  if (/Android/.test(ua)) return 'Android';
  if (/Macintosh/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows';
  return 'Browser';
}

/* ---------- Mixed: which kind comes next ---------- */

export function pickKind(weights, available, rng) {
  rng = rng || Math.random;
  const kinds = Object.keys(weights).filter((k) => available[k]);
  if (!kinds.length) return null;
  const total = kinds.reduce((a, k) => a + weights[k], 0);
  let r = rng() * total;
  for (const k of kinds) { r -= weights[k]; if (r < 0) return k; }
  return kinds[kinds.length - 1];
}

/* ---------- the Record page's counts ---------- */

export function dayKey(ms) {
  const x = new Date(ms);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

// Days in a row with at least one answer, ending today (or yesterday, if today has none yet).
export function streak(days, today) {
  const has = days instanceof Set ? days : new Set(days);
  const d = new Date(`${today}T12:00:00`);
  if (!has.has(today)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (has.has(dayKey(d.getTime()))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// Rows [at, item, kind, mode, right, near, how, ms] split into sessions where the gap between answers passes gapMs.
export function sessions(rows, gapMs) {
  const gap = gapMs || 30 * 60000;
  const out = [];
  let cur = null;
  for (const r of rows.slice().sort((a, b) => a[0] - b[0])) {
    if (!cur || r[0] - cur.end > gap) { cur = { start: r[0], end: r[0], rows: [] }; out.push(cur); }
    cur.rows.push(r);
    cur.end = r[0];
  }
  return out;
}

// right / near / total by a key of each row; key returns null to skip a row.
export function tally(rows, key) {
  const out = new Map();
  for (const r of rows) {
    const k = key(r);
    if (k == null) continue;
    if (!out.has(k)) out.set(k, { key: k, right: 0, near: 0, total: 0 });
    const t = out.get(k);
    t.total++;
    if (r[4]) t.right++; else if (r[5]) t.near++;
  }
  return out;
}
