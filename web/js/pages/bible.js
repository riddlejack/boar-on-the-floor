// The Series Bible: every episode, and a search across everything. The index is a browser: episodes, people, events,
// lines or facts, narrowed by the search, the season and that kind's own filters, thirty at a time; with words in the
// search and no kind chosen, everything that matches, by kind. What is chosen is in the address, so coming back to it
// works. Episode pages are version one's (bibleEp): what happens, people, lists, lines, explained poorly, and the facts
// with answers hidden until tapped (or all shown), in any register; jump links at the top, a pager at the foot.
import { h, fill, icon, segmented, dropdown, filterBar, searchBox, plural, n as fmtN, pct } from '../dom.js';
import * as L from '../logic.js';
import * as store from '../store.js';
import { D, CATS, CAT_KEYS, seasonOf, epShort, epLong } from '../data.js';
import { epTag, sdot, quoteAndNote, evidence, linesToggle, empty, setKeys, onCleanup } from '../play.js';
import { openTranscript, prefetch } from '../tx.js';
import { epMastery } from './today.js';

const epRight = (id) => epMastery(id).right;

function factRow(f, reg, open, withEp) {
  const ans = h('span', { class: 'bf__a' }, f.answers.map((p) => p.a).join(', '));
  const extra = h('div', { class: 'bf__more', hidden: true }, ...quoteAndNote(f).filter(Boolean));
  const btn = h('button', { type: 'button', class: 'bf__reveal', 'aria-expanded': 'false', title: 'Show the answer' }, h('span', { class: 'bf__hide' }, 'Show answer'), ans);
  let shown = false;
  const showIt = () => {
    if (shown) return;
    shown = true;
    btn.classList.add('bf__reveal--open');
    btn.setAttribute('aria-expanded', 'true');
    extra.hidden = !extra.childNodes.length;
  };
  btn.addEventListener('click', showIt);
  if (open) showIt();
  const r = store.item(f.id);
  return h('li', { class: 'bf' },
    h('div', { class: 'q__head' }, h('span', { class: 'q__kind' }, [f.scene, CATS[f.cat] || f.cat, `depth ${f.niche}`, f.tier === 'bench' ? 'bench' : null, store.isRetired(f.id) ? 'retired' : null].filter(Boolean).join(' · ')), withEp ? epTag(f.ep, true) : null),
    h('p', { class: 'bf__q' }, L.questionText(f, reg)), btn, extra,
    h('p', { class: 'bf__meta' }, r ? `Seen ${r.n}, right ${r.r}` : 'Not seen yet'));
}
const dialogue = (q) => h('div', { class: 'bq' }, h('span', { class: 'bq__by' }, q.by, q.to ? h('span', { class: 'bq__to' }, ` to ${q.to}`) : null), h('p', { class: 'bq__line' }, `“${q.q}”`));

// A row with a Lines button: what it rests on opens under it.
function lrow(id, body, { end = null, label, tag = 'div', cls = 'row', answer } = {}) {
  const lt = linesToggle(() => evidence(id, { answer }), { label });
  return h(tag, { class: `lrow ${tag === 'li' ? cls : ''}` }, h('div', { class: tag === 'li' ? 'lrow__li' : cls }, body, end, lt.btn), lt.box);
}

let HAY = null;
function buildHay() {
  HAY = [];
  const add = (kind, rec, parts) => HAY.push({ kind, rec, hay: ` ${L.norm(parts.filter(Boolean).join(' '))} ` });
  D.eps.forEach((e) => add('ep', e, [e.title]));
  D.people.forEach((p) => add('person', p, [p.name].concat(p.alt, [p.role], p.clues)));
  D.facts.forEach((f) => add('fact', f, [f.plain, f.oblique, f.cryptic, f.scene, f.note, f.quote].concat(...f.answers.map((a) => [a.a].concat(a.alt)))));
  D.lists.forEach((l) => add('list', l, [l.title, l.prompt, l.oblique].concat(l.items.map((i) => i.a))));
  D.quotes.forEach((q) => add('quote', q, [q.q, q.by, q.to, q.ctx]));
  D.beats.forEach((b) => add('beat', b, [b.t]));
  D.poorly.forEach((p) => add('poorly', p, [p.text, p.why, p.who && p.who.a]));
}
const KIND_NAMES = { ep: 'Episodes', person: 'People', fact: 'Facts', list: 'Lists', quote: 'Lines', beat: 'Events', poorly: 'Explained poorly' };
function hitsFor(q) {
  const toks = L.norm(q).split(' ').filter(Boolean);
  if (!toks.length) return null;
  if (!HAY) buildHay();
  return HAY.filter((x) => toks.every((t) => x.hay.indexOf(t) >= 0));
}
const inSeason = (kind, r, sn) => !sn || (kind === 'ep' ? r.s === sn : kind === 'person' ? r.eps.some((e) => seasonOf(e) === sn) : r.ep ? seasonOf(r.ep) === sn : kind === 'poorly');

// One record as a row.
function rowOf(kind, rec, o = {}) {
  if (kind === 'fact') return factRow(rec, o.reg || 'plain', !!o.open, true);
  if (kind === 'ep') return h('a', { class: 'row', href: `#/bible/${rec.id}` }, h('div', { class: 'row__body' }, h('div', { class: 'row__t' }, epLong(rec.id))), icon('chev', 16));
  if (kind === 'person') return lrow(rec.id, h('div', { class: 'row__body' }, h('div', { class: 'row__t' }, rec.name), h('div', { class: 'row__d' }, `${rec.kind === 'mentioned' ? 'Mentioned. ' : ''}${rec.role}`)),
    { end: h('span', { class: 'q__eps bx__eps' }, rec.eps.slice(0, 4).map((e) => epTag(e, true)), rec.eps.length > 4 ? h('span', { class: 'muted' }, `+${rec.eps.length - 4}`) : null) });
  if (kind === 'list') return h('a', { class: 'row', href: `#/roll-call/${rec.route}` }, h('div', { class: 'row__body' }, h('div', { class: 'row__t' }, rec.title), h('div', { class: 'row__d' }, rec.prompt)), rec.ep ? epTag(rec.ep) : null, icon('chev', 16));
  if (kind === 'quote') return lrow(rec.id, h('div', { class: 'row__body' }, rec.ctx && o.ctx ? h('div', { class: 'row__d' }, rec.ctx) : null, dialogue(rec)), { end: epTag(rec.ep, true) });
  if (kind === 'beat') return lrow(rec.id, h('div', { class: 'row__body' }, h('div', { class: `row__t row__t--plain${rec.w === 3 ? ' row__t--head' : ''}` }, rec.t)), { end: epTag(rec.ep, true) });
  return lrow(rec.id, h('div', { class: 'row__body' }, h('div', { class: 'row__t row__t--plain' }, rec.text), rec.who ? h('div', { class: 'row__d' }, `A character: ${rec.who.a}`) : null), { end: rec.ep ? epTag(rec.ep, true) : null });
}
const holder = (kind, rows) => (kind === 'fact' ? h('ol', { class: 'bfacts' }, rows) : h('div', { class: 'rows' }, rows));

/* ---------- the index ---------- */

const KINDS = [['', 'Episodes'], ['people', 'People', 'person'], ['events', 'Events', 'beat'], ['lines', 'Lines', 'quote'], ['facts', 'Facts', 'fact']];
const kindOf = (key) => (KINDS.find((x) => x[0] === key) || [])[2] || '';
const ALL_OF = { person: () => D.people, beat: () => D.beats, quote: () => D.quotes, fact: () => D.facts };
const STATUS = [['', 'All'], ['new', 'Not seen'], ['missed', 'Missed'], ['known', 'Known']];
const hasStatus = (f, st) => { const r = store.item(f.id); return !st || (st === 'new' ? !r || !r.n : st === 'missed' ? !!(r && r.n && !r.r) || !!(r && r.n && r.b === 0) : !!(r && r.r > 0)); };
const PAGE = 30;
// The rest of each kind's own choices, kept on the device.
const BX = { epSort: 'ep', pKind: '', pSort: 'az', weight: '', who: '', cat: '', status: '', open: 'hidden', reg: 'plain' };

function epCard(e) {
  const k = D.byEp[e.id].facts.length, x = k ? epRight(e.id) : 0;
  return h('a', { class: 'bcard', href: `#/bible/${e.id}`, 'data-s': e.s },
    h('span', { class: 'bcard__n' }, String(e.e)), h('span', { class: 'bcard__t' }, e.title || `Episode ${e.e}`),
    h('span', { class: 'bcard__d' }, `${D.byEp[e.id].beats.length} events · ${k} facts`),
    h('span', { class: 'bcard__foot' }, h('span', { class: 'pips pips--bar', 'aria-hidden': 'true' }, h('i', { style: { width: `${pct(x, k)}%` } })), h('span', {}, `${pct(x, k)}% known`)));
}

export function bible(id, params, { show, go }) {
  if (id) { if (D.ep[id]) return episode(id, { show }); return go('/bible', null, { replace: true }); }
  let q = params.get('q') || '', kind = KINDS.some((x) => x[0] === params.get('kind')) ? params.get('kind') || '' : '', sn = /^[1-4]$/.test(params.get('s') || '') ? +params.get('s') : 0;
  let shown = PAGE;
  const st = () => store.pref('bible', BX);
  const put = (patch) => { store.setPref('bible', patch); shown = PAGE; paint(); };
  const move = () => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (kind) p.set('kind', kind);
    if (sn) p.set('s', sn);
    const x = p.toString();
    history.replaceState(null, '', x ? `#/bible?${x}` : '#/bible');
    shown = PAGE;
    paint();
  };
  const tabs = h('div', { class: 'bx__tabs' });
  const fb = filterBar({ label: 'Filters', fold: false });
  const out = h('div', { class: 'stack bresults', 'aria-live': 'polite' });
  const search = searchBox(q, 'Search names, lines, places', (v) => { q = v.length >= 2 ? v : ''; move(); }, { width: '100%' });
  const random = h('button', { type: 'button', class: 'btn', id: 'bible-random' }, icon('shuffle', 16), 'Random episode');
  random.addEventListener('click', () => { const pool = D.eps.filter((e) => !sn || e.s === sn); go(`/bible/${pool[Math.floor(Math.random() * pool.length)].id}`); });

  // A kind's records under the search, the season and its own filters.
  function pick(k, hits, v) {
    const base = (hits ? hits.filter((x) => x.kind === k).map((x) => x.rec) : ALL_OF[k]()).filter((r) => inSeason(k, r, sn));
    if (k === 'person') {
      const rows = base.filter((p) => !v.pKind || (v.pKind === 'mentioned') === (p.kind === 'mentioned'));
      const first = (p) => Math.min(...p.eps.map(L.epNum), 9999), az = (a, b) => a.name.localeCompare(b.name);
      return rows.slice().sort(v.pSort === 'eps' ? (a, b) => b.eps.length - a.eps.length || az(a, b) : v.pSort === 'first' ? (a, b) => first(a) - first(b) || az(a, b) : az);
    }
    if (k === 'beat') return base.filter((b) => !v.weight || b.w === +v.weight);
    if (k === 'quote') return base.filter((x) => !v.who || x.by === v.who);
    return base.filter((f) => (!v.cat || f.cat === v.cat) && hasStatus(f, v.status));
  }
  function paint() {
    const v = st(), hits = q ? hitsFor(q) : null, k = kindOf(kind);
    const count = (key) => (hits ? hits.filter((x) => x.kind === key) : (ALL_OF[key] || (() => D.eps))().map((rec) => ({ rec }))).filter((x) => inSeason(key, x.rec, sn)).length;
    fill(tabs, segmented(KINDS.map(([key, name, kd]) => [key, !key && hits ? 'Everything' : name, kd ? count(kd) : hits ? hits.filter((x) => inSeason(x.kind, x.rec, sn)).length : D.eps.filter((e) => !sn || e.s === sn).length]), kind, (x) => { kind = x; move(); }, 'What to browse'));
    const groups = [{ label: 'Season', controls: [segmented([['0', 'All seasons'], ['1', 'S1'], ['2', 'S2'], ['3', 'S3'], ['4', 'S4']], String(sn), (x) => { sn = +x; move(); }, 'Season')] }];
    if (!k && !hits) groups.push({ label: 'Sort', controls: [dropdown({ label: 'Sort', value: v.epSort, options: [['ep', 'Episode'], ['least', 'Least known'], ['most', 'Most known']].map(([key, label]) => ({ key, label })), onChange: (x) => put({ epSort: x }) })] });
    if (k === 'person') groups.push({ label: 'People', controls: [segmented([['', 'All'], ['seen', 'On screen'], ['mentioned', 'Only mentioned']], v.pKind, (x) => put({ pKind: x }), 'Which people'),
      dropdown({ label: 'Sort', value: v.pSort, options: [['az', 'A to Z'], ['eps', 'Most episodes'], ['first', 'First appearance']].map(([key, label]) => ({ key, label })), onChange: (x) => put({ pSort: x }) })] });
    if (k === 'beat') groups.push({ label: 'Events', controls: [segmented([['', 'All'], ['3', 'Headlines'], ['2', 'Plot points'], ['1', 'Small moments']], v.weight, (x) => put({ weight: x }), 'Which events')] });
    if (k === 'quote') {
      const by = {};
      for (const x of (hits ? hits.filter((y) => y.kind === 'quote').map((y) => y.rec) : D.quotes)) if (inSeason('quote', x, sn)) by[x.by] = (by[x.by] || 0) + 1;
      if (v.who && !by[v.who]) by[v.who] = 0;
      groups.push({ label: 'Speaker', controls: [dropdown({ label: 'Speaker', value: v.who, allLabel: 'Anyone', options: Object.keys(by).sort((a, b) => by[b] - by[a] || a.localeCompare(b)).map((key) => ({ key, label: key, count: by[key] })), onChange: (x) => put({ who: x }) })] });
    }
    if (k === 'fact') groups.push(
      { label: 'Facts', controls: [segmented(STATUS, v.status, (x) => put({ status: x }), 'Which facts'),
        dropdown({ label: 'Category', value: v.cat, allLabel: 'All', options: CAT_KEYS.filter((c) => D.facts.some((f) => f.cat === c)).map((c) => ({ key: c, label: CATS[c] })), onChange: (x) => put({ cat: x }) })] },
      { label: 'Wording', controls: [segmented([['plain', 'Plain'], ['oblique', 'Oblique'], ['cryptic', 'Cryptic']], v.reg, (x) => put({ reg: x }), 'Register'),
        segmented([['hidden', 'Tap to show'], ['all', 'Show all']], v.open, (x) => put({ open: x }), 'Answers')] });
    const rows = k ? pick(k, hits, v) : null;
    fb.set({ groups, note: rows ? plural(rows.length, KINDS.find((x) => x[0] === kind)[1].toLowerCase().replace(/^people$/, 'person').replace(/s$/, ''), KINDS.find((x) => x[0] === kind)[1].toLowerCase()) : hits ? plural(hits.filter((x) => inSeason(x.kind, x.rec, sn)).length, 'match', 'matches') : null });
    if (rows) paintKind(k, rows, v);
    else if (hits) paintAll(hits.filter((x) => inSeason(x.kind, x.rec, sn)));
    else paintEps(v);
  }
  function paintKind(k, rows, v) {
    if (!rows.length) { fill(out, empty('Nothing fits.')); return; }
    const some = rows.slice(0, shown);
    fill(out, h('section', { class: 'card bsec' }, holder(k, some.map((r) => rowOf(k, r, { ctx: true, reg: v.reg, open: v.open === 'all' }))),
      some.length < rows.length ? h('div', { class: 'rc-more' }, h('button', { type: 'button', class: 'btn', id: 'bible-more', onclick: () => { const y = window.scrollY; shown += PAGE * 2; paintKind(k, rows, v); window.scrollTo(0, y); } }, 'Show more'), h('span', { class: 'muted' }, `${fmtN(some.length)} of ${fmtN(rows.length)}`)) : null));
  }
  function paintAll(hits) {
    if (!hits.length) { fill(out, empty('Nothing matches.')); return; }
    fill(out, Object.keys(KIND_NAMES).map((kd) => {
      const ks = hits.filter((x) => x.kind === kd);
      if (!ks.length) return null;
      const some = ks.slice(0, 6), to = KINDS.find((x) => x[2] === kd);
      const more = ks.length <= some.length ? null : to ? h('button', { type: 'button', class: 'btn', onclick: () => { kind = to[0]; move(); window.scrollTo(0, 0); } }, `All ${fmtN(ks.length)}`) : null;
      const rows = more ? some : ks;
      return h('section', { class: 'card bsec' }, h('div', { class: 'card__header' }, h('h2', { class: 'card__title' }, KIND_NAMES[kd]), h('span', { class: 'card__aside' }, fmtN(ks.length))),
        holder(kd, rows.map((x) => rowOf(kd, x.rec))), more ? h('div', { class: 'rc-more' }, more) : null);
    }));
  }
  function paintEps(v) {
    const eps = D.eps.filter((e) => !sn || e.s === sn);
    const known = (e) => { const m = epMastery(e.id); return m.total ? m.right / m.total : 0; };
    if (v.epSort !== 'ep') { fill(out, h('div', { class: 'bcards' }, eps.slice().sort((a, b) => (v.epSort === 'least' ? 1 : -1) * (known(a) - known(b))).map(epCard))); return; }
    fill(out, [1, 2, 3, 4].map((s) => { const es = eps.filter((e) => e.s === s); return es.length ? h('section', { class: 'rc-group' }, h('h2', { class: 'rc-group__t' }, sdot(s), `Season ${s}`), h('div', { class: 'bcards' }, es.map(epCard))) : null; }));
  }
  show(h('div', { class: 'pg' },
    h('header', { class: 'phead' }, h('div', { class: 'phead__row' }, h('div', { class: 'phead__text' }, h('h1', { class: 'phead__title' }, 'Series Bible'),
      h('p', { class: 'phead__sub' }, 'Every episode, person, event, line and fact. A fact’s answer stays hidden until you tap it.')), h('div', { class: 'phead__tools' }, random))),
    h('div', { class: 'bx' }, h('div', { class: 'bsearch' }, search), tabs, fb.el), out));
  paint();
  setKeys((e) => { if (e.key === '/' && !e.metaKey && !e.ctrlKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { e.preventDefault(); search.querySelector('input').focus(); } });
  if (!q && !kind && !sn && !window.matchMedia('(hover: none) and (pointer: coarse)').matches) search.querySelector('input')?.focus({ preventScroll: true });
}

/* ---------- one episode ---------- */

function episode(id, { show }) {
  const e = D.ep[id], b = D.byEp[id];
  prefetch(id);
  let reg = 'plain', open = false, status = '', cat = '';
  const factsBox = h('ol', { class: 'bfacts' });
  const paintFacts = () => { const fs = b.facts.filter((f) => hasStatus(f, status) && (!cat || f.cat === cat)); fill(factsBox, fs.length ? fs.map((f) => factRow(f, reg, open, false)) : h('li', {}, empty('None of them.'))); };
  const ctl = filterBar({ label: 'Facts', fold: false });
  const draw = () => { paintCtl(); paintFacts(); };
  const paintCtl = () => ctl.set({ groups: [
    { label: 'Register', controls: [segmented([['plain', 'Plain'], ['oblique', 'Oblique'], ['cryptic', 'Cryptic']], reg, (v) => { reg = v; draw(); }, 'Register')] },
    { label: 'Answers', controls: [segmented([['hidden', 'Tap to show'], ['all', 'Show all']], open ? 'all' : 'hidden', (v) => { open = v === 'all'; draw(); }, 'Answers')] },
    { label: 'Which', controls: [segmented(STATUS.map(([k, name]) => [k, name, b.facts.filter((f) => hasStatus(f, k) && (!cat || f.cat === cat)).length]), status, (v) => { status = v; draw(); }, 'Which facts'),
      dropdown({ label: 'Category', value: cat, allLabel: 'All', options: CAT_KEYS.filter((c) => b.facts.some((f) => f.cat === c)).map((c) => ({ key: c, label: CATS[c], count: b.facts.filter((f) => f.cat === c).length })), onChange: (v) => { cat = v; draw(); } })] },
  ] });
  const jumps = [];
  const sec = (title, aside, ...kids) => { const el = secEl(title, aside, ...kids); jumps.push([title, el, /^\d+/.test(aside || '') ? parseInt(aside, 10) : null]); return el; };
  const secEl = (title, aside, ...kids) => h('section', { class: 'card bsec' }, h('div', { class: 'card__header' }, h('h2', { class: 'card__title' }, title), aside ? h('span', { class: 'card__aside' }, aside) : null), ...kids);
  const i = D.eps.indexOf(e);
  const prev = D.eps[i - 1], next = D.eps[i + 1];
  const m = epMastery(id);
  paintCtl();
  if (b.facts.length) paintFacts();
  const nav = h('nav', { class: 'jump', 'aria-label': 'On this page' });
  show(h('div', { class: 'pg pg--one bep', 'data-s': e.s },
    h('p', { class: 'crumb' }, h('a', { class: 'link', href: '#/bible' }, 'Series Bible')),
    h('header', { class: 'phead' }, h('div', { class: 'phead__row' }, h('div', { class: 'phead__text' },
      h('p', { class: 'kicker' }, epTag(id), ` Season ${e.s}, episode ${e.e}`),
      h('h1', { class: 'phead__title' }, e.title || `Episode ${e.e}`),
      h('p', { class: 'phead__sub' }, b.facts.length ? `${b.facts.length} facts. ${m.right} answered right at least once.` : 'No facts for this episode yet.')),
      h('div', { class: 'phead__tools' }, b.facts.length ? h('a', { class: 'btn primary', id: 'bep-drill', href: `#/cold-read?ep=${id}` }, 'Practise this episode') : null,
        h('button', { type: 'button', class: 'btn', id: 'bep-read', onclick: () => openTranscript(id) }, 'Read the episode')))),
    nav,
    h('div', { class: 'stack' },
      b.beats.length ? sec('What happens', `${b.beats.length} events`, h('ol', { class: 'bbeats' }, b.beats.map((x) => lrow(x.id, h('span', { class: 'lrow__t' }, x.t), { tag: 'li', cls: `bbeats__w${x.w}` }))),
        h('p', { class: 'caption' }, 'Bold: a headline. Grey: a small moment.')) : null,
      b.people.length ? sec('People', `${b.people.length}`, h('div', { class: 'rows' }, b.people.map((p) => lrow(p.id, h('div', { class: 'row__body' }, h('div', { class: 'row__t' }, p.name), h('div', { class: 'row__d' }, `${p.kind === 'mentioned' ? 'Mentioned. ' : ''}${p.role}`)))))) : null,
      b.lists.length ? sec('Lists', `${b.lists.length}`, h('div', { class: 'rows' }, b.lists.map((l) => lrow(l.id, h('a', { class: 'row__body lrow__a', href: `#/roll-call/${l.route}` }, h('div', { class: 'row__t' }, l.title), h('div', { class: 'row__d' }, l.prompt)), { label: 'Answers' })))) : null,
      b.quotes.length ? sec('Lines', `${b.quotes.length}`, h('div', { class: 'rows' }, b.quotes.map((q) => lrow(q.id, h('div', { class: 'row__body' }, q.ctx ? h('div', { class: 'row__d' }, q.ctx) : null, dialogue(q)))))) : null,
      b.poorly.length ? sec('Explained poorly', `${b.poorly.length}`, h('div', { class: 'rows' }, b.poorly.map((p) => lrow(p.id, h('div', { class: 'row__body' }, h('div', { class: 'row__t row__t--plain' }, p.text), p.why ? h('div', { class: 'row__d' }, p.why) : null))))) : null,
      b.facts.length ? sec('Facts', `${b.facts.length}`, ctl.el, factsBox) : empty('No facts for this episode yet.')),
    h('nav', { class: 'pager' },
      prev ? h('a', { class: 'pager__a', href: `#/bible/${prev.id}` }, icon('back', 16), h('span', {}, h('small', {}, epShort(prev.id)), prev.title || `Episode ${prev.e}`)) : h('span'),
      next ? h('a', { class: 'pager__a pager__a--next', href: `#/bible/${next.id}` }, h('span', {}, h('small', {}, epShort(next.id)), next.title || `Episode ${next.e}`), icon('chev', 16)) : h('span'))));
  fill(nav, jumps.map(([title, el, k]) => h('button', { type: 'button', class: 'jump__a', onclick: () => el.scrollIntoView({ block: 'start', behavior: 'smooth' }) }, title, k != null ? h('span', { class: 'n' }, fmtN(k)) : null)));
  // Which section is on screen.
  const io = new IntersectionObserver(() => {
    const top = nav.getBoundingClientRect().bottom + 24;
    const at = jumps.filter(([, el]) => el.getBoundingClientRect().top <= top).length - 1;
    [...nav.children].forEach((x, i) => {
      if (i !== Math.max(0, at)) { x.removeAttribute('aria-current'); return; }
      if (x.getAttribute('aria-current')) return;
      x.setAttribute('aria-current', 'true');
      nav.scrollLeft = x.offsetLeft - (nav.clientWidth - x.offsetWidth) / 2;
    });
  }, { threshold: [0, 0.1, 0.5, 1], rootMargin: '-56px 0px -60% 0px' });
  jumps.forEach(([, el]) => io.observe(el));
  onCleanup(() => io.disconnect());
}
