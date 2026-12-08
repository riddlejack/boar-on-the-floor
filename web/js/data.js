// The content: web/data.json, read once and indexed. indexData is version one's (site/index.html), with the fields
// this version adds kept: a fact's tier and script quote, and its oblique and cryptic forms left empty where the file
// has none (logic.registerUsed falls back). Nothing here depends on particular records: the file is rebuilt often.
import * as L from './logic.js';

export const CATS = { name: 'Names', place: 'Places', insult: 'Insults', number: 'Numbers', object: 'Objects',
  food: 'Food and drink', culture: 'Culture', org: 'Organisations', line: 'Lines', deed: 'Deeds' };
export const CAT_KEYS = Object.keys(CATS);
export const SEASON_LENGTHS = [10, 10, 9, 10];
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const word = (k) => WORDS[k] || String(k);
export const cap = (x) => (x ? x.charAt(0).toUpperCase() + x.slice(1) : '');

export const D = { eps: [], ep: {}, seasons: [[], [], [], []], facts: [], fact: {}, lists: [], list: {}, listRoute: {},
  people: [], person: {}, beats: [], beat: {}, quotes: [], quote: {}, poorly: [], poor: {}, walls: [], wall: {},
  wallRoute: {}, byEp: {}, speakers: [], any: {} };

const arr = (v) => (Array.isArray(v) ? v : []);
const str = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v));
// ln: the sentence the answer is said in; ep: its episode, on a list that runs across the series.
// A line range from the build: [first, last] lines of the episode's transcript (web/tx), or null.
const rng = (x, k) => (Array.isArray(x) && x.length === k && x.every(Number.isInteger) ? x : null);
const three = (t) => (Array.isArray(t) && t.length === 3 ? t.map(str) : null);
// t: the lines around it as [before, the answer's words, after], tr their range; at: the words if not the answer itself;
// nt: what to say instead when there is no line (an episode title nobody says).
const part = (p) => ({ a: str(p && p.a), alt: arr(p && p.alt).map(str).filter(Boolean), clue: p && p.clue ? str(p.clue) : '',
  ln: p && p.ln ? str(p.ln) : '', ep: p && p.ep ? str(p.ep) : '', lr: rng(p && p.lr, 2),
  t: three(p && p.t), tr: rng(p && p.tr, 4), at: p && p.at ? str(p.at) : '', nt: p && p.nt ? str(p.nt) : '', w: p && p.w ? str(p.w) : '' });
// The passages an item rests on: [{ ep, t: [before, the words, after], lr, hr, silent }]. silent: the moment has no
// words and these are the lines around it.
// One stretch of script that several answers (or clues) come from, shown once: [{ i: which of them, ep, t: [[text] or
// [marked text, [which]], …], r, h }]. cg: a person's clues, each row with its stretches p.
const stretch = (p) => ({ ep: str(p && p.ep), r: rng(p && p.r, 2), h: rng(p && p.h, 2), silent: !!(p && p.silent),
  t: arr(p && p.t).filter((g) => Array.isArray(g) && typeof g[0] === 'string').map((g) => ({ s: g[0], of: arr(g[1]) })) });
const shared = (v) => arr(v).map((p) => ({ i: arr(p && p.i), ...stretch(p) })).filter((p) => p.i.length && p.t.length);
const clueRows = (v) => arr(v).map((x) => ({ i: arr(x && x.i), p: arr(x && x.p).map(stretch).filter((p) => p.t.length) })).filter((x) => x.i.length && x.p.length);
const passages = (v) => arr(v).map((p) => ({ ep: str(p && p.ep), t: three(p && p.t), lr: rng(p && p.lr, 2), hr: rng(p && p.hr, 2), silent: !!(p && p.silent) })).filter((p) => p.t && p.ep);
const safeId = (x) => /^[A-Za-z0-9-]+$/.test(String(x));

export function indexData(rows) {
  const seen = new Set();
  const take = (r) => { if (!r || typeof r !== 'object' || !r.id || seen.has(`${r.k}:${r.id}`)) return false; seen.add(`${r.k}:${r.id}`); return true; };
  for (const r of rows) {
    if (!take(r)) continue;
    switch (r.k) {
      case 'ep': {
        const sn = +r.s || L.seasonOfId(r.id), e = +r.e || (L.epNum(r.id) % 100);
        if (sn >= 1 && sn <= 4 && e >= 1) { const ep = { id: str(r.id), s: sn, e, title: str(r.title) }; D.eps.push(ep); D.ep[ep.id] = ep; }
        break;
      }
      case 'fact': {
        const answers = arr(r.answers).map(part).filter((p) => p.a);
        if (!answers.length || !(r.plain || r.oblique)) break;
        const f = { id: str(r.id), ep: str(r.ep), scene: str(r.scene), cat: str(r.cat), niche: +r.niche || 3,
          tier: r.tier === 'bench' ? 'bench' : 'core',
          plain: str(r.plain || r.oblique), oblique: r.oblique ? str(r.oblique) : '', cryptic: r.cryptic ? str(r.cryptic) : '',
          quote: str(r.quote), qr: rng(r.qr, 2), answers, grade: r.grade === 'open' ? 'open' : 'exact', note: str(r.note) };
        D.facts.push(f); D.fact[f.id] = f; break;
      }
      case 'list': {
        const items = arr(r.items).map(part).filter((p) => p.a);
        if (!items.length) break;
        const l = { id: str(r.id), ep: r.ep ? str(r.ep) : null, title: str(r.title || 'Untitled list'), prompt: str(r.prompt),
          oblique: r.oblique ? str(r.oblique) : '', items, ordered: !!r.ordered, note: str(r.note), quote: str(r.quote), qr: rng(r.qr, 2), gp: shared(r.gp) };
        D.lists.push(l); D.list[l.id] = l; break;
      }
      case 'person': {
        if (!r.name) break;
        const p = { id: str(r.id), name: str(r.name), alt: arr(r.alt).map(str).filter(Boolean), kind: r.kind === 'mentioned' ? 'mentioned' : 'seen',
          eps: arr(r.eps).map(str), role: str(r.role), clues: arr(r.clues).map(str).filter(Boolean),
          quote: str(r.quote), qep: r.qep ? str(r.qep) : '', qr: rng(r.qr, 2), src: passages(r.src), csrc: arr(r.csrc).map(passages), cg: clueRows(r.cg), qin: !!r.qin, pair: r.pair ? str(r.pair) : '' };
        D.people.push(p); D.person[p.id] = p; break;
      }
      case 'beat': {
        if (!r.t || !r.ep) break;
        const b = { id: str(r.id), ep: str(r.ep), i: +r.i || 0, t: str(r.t), w: [1, 2, 3].indexOf(+r.w) >= 0 ? +r.w : 2, src: passages(r.src) };
        D.beats.push(b); D.beat[b.id] = b; break;
      }
      case 'quote': {
        if (!r.q || !r.by || !r.ep) break;
        const q = { id: str(r.id), ep: str(r.ep), q: str(r.q), by: str(r.by), to: r.to ? str(r.to) : '', ctx: r.ctx ? str(r.ctx) : '',
          sc: Array.isArray(r.sc) && r.sc.length === 3 ? r.sc.map(str) : null, scr: rng(r.scr, 4) };
        D.quotes.push(q); D.quote[q.id] = q; break;
      }
      case 'poorly': {
        // Either an episode (ep) or a character (who: {a, alt}) explained poorly.
        const who = r.who && typeof r.who === 'object' && r.who.a ? part(r.who) : null;
        if (!r.text || (!r.ep && !who)) break;
        const p = { id: str(r.id), ep: who ? '' : str(r.ep), who, text: str(r.text), why: str(r.why), hint: str(r.hint), level: +r.level || 0, src: passages(r.src) };
        D.poorly.push(p); D.poor[p.id] = p; break;
      }
      case 'wall': {
        const groups = arr(r.groups).map((g) => ({ label: str(g && g.label), items: arr(g && g.items).map(str), src: arr(g && g.src).map(part), gp: shared(g && g.gp) }))
          .filter((g) => g.items.length === 4);
        if (groups.length !== 4) break;
        const w = { id: str(r.id), groups, note: str(r.note) };
        D.walls.push(w); D.wall[w.id] = w; break;
      }
      default: break;
    }
  }
  // The grid always shows the whole series, even if episode records are missing.
  SEASON_LENGTHS.forEach((k, i) => {
    for (let e = 1; e <= k; e++) {
      const id = `s0${i + 1}e${e < 10 ? '0' : ''}${e}`;
      if (!D.ep[id]) { const ep = { id, s: i + 1, e, title: '' }; D.eps.push(ep); D.ep[id] = ep; }
    }
  });
  D.eps.sort((a, b) => a.s - b.s || a.e - b.e);
  D.seasons = [1, 2, 3, 4].map((sn) => D.eps.filter((e) => e.s === sn));
  // Placement needs a known episode.
  const known = (x) => !!D.ep[x.ep];
  D.facts = D.facts.filter(known); D.beats = D.beats.filter(known); D.quotes = D.quotes.filter(known); D.poorly = D.poorly.filter((p) => p.who || known(p));
  for (const ep of D.eps) D.byEp[ep.id] = { facts: [], lists: [], beats: [], quotes: [], poorly: [], people: [] };
  for (const f of D.facts) D.byEp[f.ep].facts.push(f);
  for (const l of D.lists) if (l.ep && D.byEp[l.ep]) D.byEp[l.ep].lists.push(l);
  for (const b of D.beats) D.byEp[b.ep].beats.push(b);
  for (const q of D.quotes) D.byEp[q.ep].quotes.push(q);
  for (const p of D.poorly) if (!p.who) D.byEp[p.ep].poorly.push(p);
  for (const p of D.people) for (const e of p.eps) if (D.byEp[e]) D.byEp[e].people.push(p);
  for (const k in D.byEp) D.byEp[k].beats.sort((a, b) => a.i - b.i);
  D.lists.forEach((l, i) => { const r = safeId(l.id) ? l.id : `n${i}`; D.listRoute[r] = l; l.route = r; });
  D.walls.forEach((w, i) => { const r = safeId(w.id) ? w.id : `n${i}`; D.wallRoute[r] = w; w.route = r; });
  const freq = {};
  for (const q of D.quotes) { const k = L.norm(q.by); if (!freq[k]) freq[k] = { name: q.by, n: 0 }; freq[k].n++; }
  D.speakers = Object.values(freq).sort((a, b) => b.n - a.n).map((x) => x.name);
  // Any item by id, with its kind (the Record page and the retired list join attempts to these).
  const add = (kind, list) => { for (const x of list) D.any[x.id] = { kind, x }; };
  add('fact', D.facts); add('list', D.lists); add('person', D.people); add('beat', D.beats); add('quote', D.quotes);
  add('poorly', D.poorly); add('wall', D.walls);
}

let loading = null;
export function load() {
  if (!loading) {
    loading = fetch('data.json', { cache: 'no-cache' }).then((res) => {
      if (!res.ok) throw new Error(`data.json: HTTP ${res.status}`);
      return res.json();
    }).then((rows) => {
      if (!Array.isArray(rows)) throw new Error('data.json is not a list');
      indexData(rows);
      return D;
    }).catch((e) => { loading = null; throw e; });
  }
  return loading;
}

/* ---------- episodes ---------- */

export const seasonOf = (id) => (D.ep[id] && D.ep[id].s) || L.seasonOfId(id);
export const epShort = (id) => { const e = D.ep[id]; return e ? `S${e.s} E${e.e}` : 'Series'; };
export const epLong = (id) => { const e = D.ep[id]; return e ? `Season ${e.s}, episode ${e.e}${e.title ? `: ${e.title}` : ''}` : 'Series-wide'; };
export const epTitle = (id) => { const e = D.ep[id]; return e ? e.title || `Episode ${e.e}` : ''; };

/* ---------- what an item is called, for lists of them (Record, Retired, search) ---------- */

export const KIND_NAMES = { fact: 'Fact', list: 'List', person: 'Person', beat: 'Event', quote: 'Line', poorly: 'Explained poorly', wall: 'Wall', order: 'Order' };
export function itemLabel(id) {
  const a = D.any[id];
  if (!a) return null;
  const x = a.x;
  switch (a.kind) {
    case 'fact': return { kind: a.kind, t: x.plain, a: x.answers.map((p) => p.a).join(', '), ep: x.ep, cat: x.cat };
    case 'list': return { kind: a.kind, t: x.title, a: `${x.items.length} items`, ep: x.ep };
    case 'person': return { kind: a.kind, t: x.name, a: x.role, ep: x.eps[0] || '' };
    case 'beat': return { kind: a.kind, t: x.t, a: '', ep: x.ep };
    case 'quote': return { kind: a.kind, t: `“${x.q}”`, a: x.by, ep: x.ep };
    case 'poorly': return { kind: a.kind, t: x.text, a: x.who ? x.who.a : '', ep: x.ep };
    case 'wall': return { kind: a.kind, t: `Wall ${D.walls.indexOf(x) + 1}`, a: '', ep: '' };
    default: return null;
  }
}
