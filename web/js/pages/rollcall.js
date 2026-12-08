// Roll Call: name everything on a list. The list page is version one's (rollCallList): the clock starts on the first
// keystroke, clues on or off, strict order for ordered lists, the best result per list (fewest missed, then fastest)
// kept in kv best:list:<id>. The list's result is also logged and graded, so Mixed knows which lists are due.
// The index is a map of the episodes (how much of each one's lists he has found), then whatever it, the search and the
// filters leave, in the order chosen, a dozen at a time. A list opened from there, or by Shuffle, joins a queue of what
// was showing: the list page steps through it. Filters and order are kept on the device (store.pref); the rules are in
// logic.js (listRow, filterLists, sortLists, queueAt).
import { h, fill, segmented, dropdown, chip, filterBar, searchBox, icon, pct, plural, coarse, n as fmtN } from '../dom.js';
import * as L from '../logic.js';
import * as store from '../store.js';
import { D, epShort, epTitle } from '../data.js';
import { seq, onSeq, rampKey } from '../charts.js';
import { phead, navOf, PRACTICE, empty, entry, epTag, epMap, sdot, dockEnd, listAfter, setKeys, onCleanup, keysHint } from '../play.js';

const bestOf = (l) => store.getKv(`best:list:${l.id}`, null);
export const perfectLists = () => D.lists.filter((l) => { const r = bestOf(l); return r && r.f >= l.items.length; }).length;
const liveLists = () => { const off = store.retiredSet(); return D.lists.filter((l) => !off.has(l.id)); };
const rowsOf = (lists) => { const now = Date.now(); return lists.map((l) => L.listRow(l, bestOf(l), store.item(l.id), now, l.ep ? D.ep[l.ep] : null)); };

/* ---------- the view he left, and the queue ---------- */

const VIEW = { scope: '', state: '', size: '', order: '', sort: 'next', look: 'cards' };
const PAGE = 12;
let q = '', shown = PAGE;                                  // kept while the app is open
let seed = Math.floor(Math.random() * 1e9);
const view = () => store.pref('roll-call', VIEW);
const setView = (patch) => { store.setPref('roll-call', patch); shown = PAGE; };
const matching = (v = view()) => L.sortLists(L.filterLists(rowsOf(liveLists()), { ...v, q }), v.sort, seed);
const scopeName = (k) => (k === 'series' ? 'Series-wide' : /^[1-4]$/.test(k) ? `Season ${k}` : k && D.ep[k] ? `${epShort(k)} ${epTitle(k)}` : 'All lists');

const QKEY = 'boar.rcqueue.v1';
let queue = null;
function getQueue() {
  if (!queue) { try { queue = JSON.parse(sessionStorage.getItem(QKEY)); } catch { /* blocked */ } }
  return queue && Array.isArray(queue.ids) ? queue : null;
}
function setQueue(o) { queue = o; try { sessionStorage.setItem(QKEY, JSON.stringify(o)); } catch { /* blocked: it lasts until a reload */ } }
// What is showing becomes the queue; mixed puts it in a shuffled order.
function lineUp(rows, mixed, first, label = scopeName(view().scope)) {
  let ids = rows.map((r) => r.id);
  if (mixed) ids = L.shuffle(ids);
  if (first && ids.indexOf(first) < 0) ids.unshift(first);
  setQueue({ ids, mixed: !!mixed, label, res: {} });
  return ids;
}
const pathOf = (id) => `/roll-call/${D.list[id].route}`;
const shuffleInto = (ctx, rows, label) => { const ids = lineUp(rows, true, null, label); if (ids.length) ctx.go(pathOf(ids[0])); };

export function rollCall(id, ctx) {
  if (id === 'shuffle') {
    const ids = lineUp(rowsOf(liveLists()), true, null, scopeName(''));
    return ctx.go(ids.length ? pathOf(ids[0]) : '/roll-call', null, { replace: true });
  }
  if (id) { const l = D.listRoute[id]; if (l) return listPage(l, ctx); return ctx.go('/roll-call', null, { replace: true }); }
  return index(ctx);
}

/* ---------- the index ---------- */

const resultText = (r) => (r.state === 'new' ? 'Not tried' : r.state === 'done' ? `All ${r.k} in ${L.fmtTime(r.s)}` : `${r.f} of ${r.k}`);
const promptOf = (l) => (store.S().reg !== 'plain' && l.oblique ? l.oblique : l.prompt);
// One piece per answer, as many filled as his best; past a dozen, one bar.
const pips = (r) => (r.k > 12 ? h('span', { class: 'pips pips--bar', 'aria-hidden': 'true' }, h('i', { style: { width: `${pct(r.f, r.k)}%` } }))
  : h('span', { class: 'pips', 'aria-hidden': 'true' }, Array.from({ length: r.k }, (_, i) => h('i', { class: i < r.f ? 'on' : '' }))));

function card(r, rows) {
  const l = r.l;
  return h('a', { class: `lcard lcard--${r.state}`, href: `#${pathOf(l.id)}`, onclick: () => lineUp(rows, false, l.id) },
    h('span', { class: 'lcard__top' }, l.ep ? epTag(l.ep) : h('span', { class: 'eptag' }, 'Series'), l.ordered ? h('span', { class: 'lcard__tag' }, 'In order') : null,
      r.due ? h('span', { class: 'lcard__tag lcard__tag--due' }, 'Due') : null),
    h('span', { class: 'lcard__t' }, l.title),
    h('span', { class: 'lcard__d' }, promptOf(l)),
    h('span', { class: 'lcard__foot' }, pips(r), h('span', { class: 'lcard__res' }, r.state === 'new' ? plural(r.k, 'answer') : r.state === 'done' ? [icon('check', 14), L.fmtTime(r.s)] : resultText(r))));
}
function line(r, rows) {
  const l = r.l;
  return h('a', { class: 'row lline', href: `#${pathOf(l.id)}`, onclick: () => lineUp(rows, false, l.id) },
    h('span', { class: 'lline__ep' }, l.ep ? epTag(l.ep) : h('span', { class: 'eptag' }, 'Series')),
    h('span', { class: 'row__t lline__t' }, l.title),
    pips(r), h('span', { class: `row__end lline__res${r.state === 'done' ? ' right-text' : ''}` }, r.state === 'new' ? plural(r.k, 'answer') : resultText(r)));
}

// The seasons and their episodes, shaded by how many of the answers in their lists he has found; each is a filter.
function map(all, scope, pick) {
  const sum = (rs) => ({ n: rs.length, done: rs.filter((r) => r.state === 'done').length, f: rs.reduce((t, r) => t + r.f, 0), k: rs.reduce((t, r) => t + r.k, 0) });
  const shade = (s) => { const x = s.k ? s.f / s.k : 0, k = x >= 0.95 ? 5 : x >= 0.7 ? 4 : x >= 0.45 ? 3 : x >= 0.2 ? 2 : x > 0 ? 1 : 0; return { background: seq(k), color: onSeq(k) }; };
  const of = (s) => `${s.done} of ${plural(s.n, 'list')} complete`;
  const ser = sum(all.filter((r) => !r.ep));
  return epMap({ scope, pick,
    cell(ep) {
      const s = sum(all.filter((r) => r.ep === ep.id));
      return { sub: `${s.done}/${s.n}`, off: !s.n, style: s.n ? shade(s) : null, title: `${epShort(ep.id)}${ep.title ? ` ${ep.title}` : ''}: ${of(s)}, ${s.f} of ${plural(s.k, 'answer')} found` };
    },
    season(sn) { const s = sum(all.filter((r) => r.season === sn)); return { sub: `${s.done}/${s.n}`, title: `Season ${sn}: ${of(s)}` }; },
    series: ser.n ? { name: 'Series', sub: `${ser.done}/${ser.n}`, title: `Series-wide: ${of(ser)}`, style: shade(ser), text: `${plural(ser.n, 'list')} that run across the series` } : null });
}

function index(ctx) {
  const { show } = ctx;
  const nav = navOf(PRACTICE, 'roll-call');
  if (!D.lists.length) return show(h('div', { class: 'pg' }, phead('Roll Call', null, { nav }), empty('No lists in the data yet.')));
  const mapBox = h('div', { class: 'rc-top__map' }), figs = h('div', { class: 'rc-top__side' });
  const fb = filterBar({ label: 'Filters' });
  const viewBox = h('div', { class: 'rc-find__view' });
  const out = h('div', { class: 'rc-out', 'aria-live': 'polite' });
  const search = searchBox(q, 'Search lists', (v) => { q = v; shown = PAGE; paint(); }, { delay: 120 });
  const shuffleB = h('button', { type: 'button', class: 'btn', id: 'rc-shuffle' }, icon('shuffle', 16), 'Shuffle');
  const playB = h('button', { type: 'button', class: 'btn primary', id: 'rc-play' }, icon('play', 14), 'Play');
  shuffleB.addEventListener('click', () => shuffleInto(ctx, matching()));
  playB.addEventListener('click', () => { const ids = lineUp(matching(), false); if (ids.length) ctx.go(pathOf(ids[0])); });
  const set = (patch) => { setView(patch); paint(); };

  function paint() {
    const v = view();
    const all = rowsOf(liveLists());
    const without = (k) => L.filterLists(all, { ...v, q, [k]: '' });       // counts beside a filter's choices ignore that filter
    const rows = matching(v);
    const scoped = L.filterLists(all, { scope: v.scope });
    const done = scoped.filter((r) => r.state === 'done').length, f = scoped.reduce((t, r) => t + r.f, 0), k = scoped.reduce((t, r) => t + r.k, 0);
    fill(mapBox, map(all, v.scope, (key) => set({ scope: key })), h('div', { class: 'an-key' }, rampKey('None found', 'Every answer')));
    fill(figs, h('p', { class: 'rc-top__scope' }, v.scope ? scopeName(v.scope) : 'Every list'),
      h('div', { class: 'fig' }, h('span', { class: 'fig__n' }, `${done} of ${scoped.length}`), h('span', { class: 'fig__l' }, 'complete')),
      h('div', { class: 'fig' }, h('span', { class: 'fig__n' }, `${fmtN(f)} of ${fmtN(k)}`), h('span', { class: 'fig__l' }, 'answers found')));
    const st = without('state'), count = (x) => st.filter((r) => (x === 'due' ? r.due : !x || r.state === x)).length;
    const states = [['', 'All'], ['new', 'Not tried'], ['part', 'Unfinished'], ['done', 'Complete'], ['due', 'Due']];
    const sz = without('size'), or = without('order');
    const sortName = (L.LIST_SORTS.find((x) => x[0] === v.sort) || L.LIST_SORTS[0])[1];
    const active = [
      v.scope ? { label: scopeName(v.scope), remove: () => set({ scope: '' }) } : null,
      v.state ? { label: states.find((x) => x[0] === v.state)[1], remove: () => set({ state: '' }) } : null,
      v.size ? { label: `${L.LIST_SIZES.find((x) => x[0] === v.size)[1]} answers`, remove: () => set({ size: '' }) } : null,
      v.order ? { label: v.order === 'in' ? 'In order' : 'Any order', remove: () => set({ order: '' }) } : null,
      q ? { label: `“${q}”`, remove: () => { clearQ(); paint(); } } : null,
    ].filter(Boolean);
    fb.set({
      groups: [
        { label: 'Progress', controls: [segmented(states.map(([key, name]) => [key, name, count(key)]), v.state, (x) => set({ state: x }), 'Progress')] },
        { label: 'Which lists', controls: [
          dropdown({ label: 'Length', value: v.size, allLabel: 'Any', options: L.LIST_SIZES.map(([key, name, a, b]) => ({ key, label: `${name} answers`, short: name, count: sz.filter((r) => r.k >= a && r.k <= b).length })), onChange: (x) => set({ size: x }) }),
          dropdown({ label: 'Order', value: v.order, allLabel: 'Either', options: [['in', 'In order'], ['any', 'Any order']].map(([key, name]) => ({ key, label: name, count: or.filter((r) => (key === 'in') === !!r.l.ordered).length })), onChange: (x) => set({ order: x }) }),
        ] },
      ],
      active, clear: () => { clearQ(); set({ scope: '', state: '', size: '', order: '' }); },
      note: `${plural(rows.length, 'list')}${active.length ? ` of ${all.length}` : ''}${v.sort === 'next' ? '' : `, ${v.sort === 'mix' ? 'shuffled' : `by ${sortName.toLowerCase()}`}`}`,
    });
    fill(viewBox, dropdown({ label: 'Sort', value: v.sort, align: 'end', options: L.LIST_SORTS.map(([key, label]) => ({ key, label, note: key === 'next' ? 'Ones to go back to, among new ones' : null })), onChange: (x) => set({ sort: x }) }),
      v.sort === 'mix' ? h('button', { type: 'button', class: 'btn rcq__b', id: 'rc-again-mix', title: 'Shuffle again', 'aria-label': 'Shuffle again', onclick: () => { seed = Math.floor(Math.random() * 1e9); shown = PAGE; paint(); } }, icon('redo', 16)) : null,
      segmented([['cards', 'Cards'], ['rows', 'Rows']], v.look, (x) => set({ look: x }), 'Look'));
    playB.disabled = shuffleB.disabled = !rows.length;
    playB.title = rows.length ? `Starts with ${rows[0].l.title}` : '';
    shuffleB.title = `A random order of ${plural(rows.length, 'list')}`;
    paintRows(rows, v);
  }
  const clearQ = () => { q = ''; const i = search.querySelector('input'); if (i) i.value = ''; };
  function paintRows(rows, v) {
    if (!rows.length) {
      const all = h('button', { type: 'button', class: 'btn', onclick: () => { clearQ(); set({ scope: '', state: '', size: '', order: '' }); } }, 'Show every list');
      fill(out, empty('No list fits.', all));
      return;
    }
    const some = rows.slice(0, v.look === 'rows' ? shown * 2 : shown);
    // In episode order, each season (or, within one, each episode) gets its heading.
    const groups = [];
    const keyOf = v.sort !== 'ep' ? () => '' : /^[1-4]$/.test(v.scope) ? (r) => r.ep : (r) => (r.ep ? `s${r.season}` : 'series');
    for (const r of some) { const key = keyOf(r), g = groups[groups.length - 1]; if (g && g.key === key) g.rows.push(r); else groups.push({ key, rows: [r] }); }
    const body = (rs) => (v.look === 'rows' ? h('div', { class: 'rows rows--ruled' }, rs.map((r) => line(r, rows))) : h('div', { class: 'lcards' }, rs.map((r) => card(r, rows))));
    fill(out, groups.map((g) => (g.key ? h('section', { class: 'rc-group' }, h('h2', { class: 'rc-group__t' }, D.ep[g.key] ? [epTag(g.key, true), epTitle(g.key)] : g.key === 'series' ? [sdot(null), 'Series-wide'] : [sdot(+g.key[1]), `Season ${g.key[1]}`]), body(g.rows)) : body(g.rows))),
      some.length < rows.length ? h('div', { class: 'rc-more' },
        h('button', { type: 'button', class: 'btn', id: 'rc-more', onclick: () => { const y = window.scrollY; shown += PAGE; paintRows(rows, v); window.scrollTo(0, y); } }, 'Show more'),
        h('span', { class: 'muted' }, `${some.length} of ${rows.length}`)) : null);
  }
  paint();
  show(h('div', { class: 'pg rc' },
    phead('Roll Call', 'Name everything on a list. The clock starts when you type.', { nav, tools: [playB, shuffleB] }),
    h('section', { class: 'rc-top' }, mapBox, figs),
    h('div', { class: 'rc-find' }, h('div', { class: 'rc-find__row' }, search, viewBox), fb.el), out));
  setKeys((e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.key === '/') { e.preventDefault(); search.querySelector('input').focus(); }
    if (e.key === 's' || e.key === 'S') { e.preventDefault(); shuffleInto(ctx, matching()); }
  });
}

/* ---------- one list ---------- */

// Where he is in the queue, with a step either way. A list opened from elsewhere gets the queue it would have had.
function queueNav(l, ctx) {
  if (!getQueue() || queue.ids.indexOf(l.id) < 0) lineUp(matching(), false, l.id);
  queue.ids = queue.ids.filter((id) => D.list[id] && (id === l.id || !store.isRetired(id)));
  const at = L.queueAt(queue, l.id);
  const el = h('div', { class: 'rcq' });
  const step = (id, name, ic) => h('a', { class: `btn rcq__b${id ? '' : ' rcq__b--off'}`, href: id ? `#${pathOf(id)}` : null, 'aria-label': id ? `${name}: ${D.list[id].title}` : `No ${name.toLowerCase()} list`, title: id ? `${name} list` : null, 'aria-disabled': id ? null : 'true' }, icon(ic, 16));
  function paint() {
    const done = Object.values(queue.res || {});
    const mix = h('button', { type: 'button', class: 'btn rcq__b', id: 'rcq-mix', title: 'Shuffle what is left', 'aria-label': 'Shuffle what is left' }, icon('shuffle', 16));
    mix.addEventListener('click', () => {
      const i = queue.ids.indexOf(l.id);
      queue.ids = queue.ids.slice(0, i + 1).concat(L.shuffle(queue.ids.slice(i + 1)));
      queue.mixed = true;
      setQueue(queue);
      Object.assign(at, L.queueAt(queue, l.id));
      paint();
    });
    fill(el, h('span', { class: 'rcq__t' }, at.n > 1 ? [h('b', {}, `${at.i + 1} of ${at.n}`), h('span', { class: 'rcq__l' }, ` ${queue.label}${queue.mixed ? ', shuffled' : ''}`),
      done.length ? h('span', { class: 'rcq__done' }, `${done.filter((x) => x.f >= x.k).length} of ${done.length} complete so far`) : null] : null),
    at.n > 1 ? [step(at.prev, 'Previous', 'back'), step(at.next, 'Next', 'chev'), at.n - at.i > 2 ? mix : null] : null);
  }
  paint();
  return { el, at, paint, next: () => { if (at.next) ctx.go(pathOf(at.next)); else ctx.go('/roll-call'); } };
}

function listPage(l, ctx) {
  const { show, render } = ctx;
  const nav = navOf(PRACTICE, 'roll-call');
  const st = store.S();
  const k = l.items.length;
  let reg = st.reg !== 'plain' && l.oblique ? 'oblique' : 'plain';
  let clues = st.rcClues, strict = l.ordered && st.rcStrict;
  const qn = queueNav(l, ctx);
  const was = bestOf(l), rec = store.item(l.id);
  const prompt = h('p', { class: 'q__prompt' });
  const paintPrompt = () => { prompt.textContent = reg === 'oblique' ? l.oblique : l.prompt; };
  paintPrompt();
  const fb = filterBar({ label: 'List options', fold: false });
  const paintBar = () => fb.set({ groups: [
    l.oblique ? { label: 'Prompt', controls: [segmented([['plain', 'Plain'], ['oblique', 'Oblique']], reg, (v) => { reg = v; paintPrompt(); paintBar(); }, 'Prompt')] } : null,
    { label: 'Options', controls: [
      l.items.some((i) => i.clue) ? chip('Clues', clues, () => { clues = !clues; store.setS({ rcClues: clues }); paintSlots(); paintBar(); }) : null,
      l.ordered ? chip('Strict order', strict, () => { strict = !strict; store.setS({ rcStrict: strict }); paintBar(); }) : null,
    ].filter(Boolean) },
  ].filter((g) => g && (!g.controls || g.controls.length)) });
  paintBar();
  const countEl = h('b', {}, '0'), timerEl = h('span', { class: 'run__clock' }, '0:00');
  const bestEl = h('span', { class: 'run__count' }, was ? `Best ${was.f >= k ? `all ${k}` : `${was.f} of ${k}`}, ${L.fmtTime(was.s)}` : rec && rec.n ? '' : 'First time');
  const track = h('div', { class: 'run__track', 'aria-hidden': 'true' }, l.items.map(() => h('i')));
  const bar = h('div', { class: 'run__bar' }, h('div', { class: 'run__what' }, h('span', { class: 'run__label' }, countEl, ` of ${k}`), h('span', { class: 'run__pace' }, l.ordered ? 'in order' : 'any order')),
    h('div', { class: 'run__right run__right--end' }, bestEl, timerEl), track);
  const area = h('div', { class: 'q__area' }), after = h('div', { class: 'run__explain q__after', hidden: true });
  const slotsEl = h('ol', { class: `rc-slots${l.ordered ? '' : ' rc-slots--any'}` });
  const filled = l.items.map(() => false);
  let last = -1;
  function paintSlots() {
    slotsEl.replaceChildren(...l.items.map((it, i) => h('li', { class: `rc-slot${filled[i] ? ' rc-slot--r' : ''}${i === last ? ' rc-slot--new' : ''}${over && !filled[i] ? ' rc-slot--m' : ''}` },
      h('span', { class: 'rc-slot__n' }, String(i + 1)),
      h('span', { class: 'rc-slot__t' }, filled[i] || over ? it.a : ''),
      clues && it.clue ? h('span', { class: 'rc-slot__clue' }, it.clue) : null)));
  }
  let t0 = 0, tick = 0, over = false, found = 0;
  const secs = () => (t0 ? (performance.now() - t0) / 1000 : 0);
  const paintClock = () => { timerEl.textContent = L.fmtTime(secs()); };
  const startClock = () => { if (!t0) { t0 = performance.now(); tick = setInterval(paintClock, 250); } };
  onCleanup(() => clearInterval(tick));
  const [tabs, head] = phead(l.title, null, { nav, tools: l.ep ? epTag(l.ep, true) : h('span', { class: 'eptag' }, 'Series') });
  show(h('div', { class: 'pg pg--one' }, tabs,
    h('div', { class: 'crumb crumb--rc' }, h('a', { class: 'link', href: '#/roll-call' }, 'All lists'), qn.el), head,
    fb.el,
    h('div', { class: 'run' }, bar, h('div', { class: 'q' }, prompt, area, slotsEl, after))));
  paintSlots();
  const ent = entry(area, { id: 'rc-input', label: 'Answer', placeholder: 'Type one at a time', submitText: 'Enter', giveUpText: 'Give up',
    onInput: (v) => { if (v.trim()) startClock(); const m = L.matchFirst(v, l.items, filled, { strict }); if (m.i >= 0) take(m.i); },
    onSubmit: (v) => {
      startClock();
      const m = L.matchFirst(v, l.items, filled, { fuzzy: true, strict });
      if (m.i >= 0) { take(m.i); return; }
      ent.hint.textContent = m.later ? 'Strict order: that one comes later.' : m.dup ? 'Already found.' : 'Not on the list.';
      ent.input.select();
    },
    onGiveUp: () => finish() });
  function take(i) {
    filled[i] = true;
    last = i;
    found++;
    countEl.textContent = String(found);
    track.children[found - 1]?.classList.add('r');
    ent.input.value = '';
    paintSlots();
    if (found === k) finish();
  }
  function finish() {
    if (over) return;
    over = true;
    last = -1;
    clearInterval(tick);
    paintClock();
    const sec = Math.round(secs());
    ent.disable();
    [...track.children].forEach((x, i) => { if (i >= found) x.classList.add('m'); });
    paintSlots();
    const old = bestOf(l);
    const res = { f: found, n: k, s: sec };
    const better = L.betterList(old, res);
    if (better) store.setKv(`best:list:${l.id}`, res);
    store.record(l.id, found === k, { kind: 'list', mode: 'roll-call', reg, ms: sec * 1000 });
    store.release();
    queue.res = Object.assign({}, queue.res, { [l.id]: { f: found, k } });
    setQueue(queue);
    qn.paint();
    const msg = `${found === k ? `All ${k}` : `${found} of ${k}`}${t0 ? ` in ${L.fmtTime(sec)}` : ''}.`;
    const bestMsg = !old ? '' : better ? ' A new best.' : ` Best: ${old.f >= k ? `all ${k}` : `${old.f} of ${k}`}, ${L.fmtTime(old.s)}.`;
    after.hidden = false;
    after.append(h('p', { class: `run__verdict ${found === k ? 'run__verdict--r' : 'run__verdict--m'}` }, msg, h('span', { class: 'run__key' }, bestMsg)),
      found < k ? h('p', { class: 'q__meta' }, 'Green: found. Red: missed.') : null,
      ...listAfter(l, filled));
    const nx = qn.at.next ? D.list[qn.at.next] : null;
    const next = h('button', { type: 'button', class: 'btn primary run__go', id: 'rc-next', title: nx ? nx.title : null }, nx ? 'Next list' : 'All lists');
    next.addEventListener('click', qn.next);
    const again = h('button', { type: 'button', class: 'btn', id: 'rc-again' }, 'Again');
    again.addEventListener('click', () => render());
    const rnd = h('button', { type: 'button', class: 'btn', id: 'rc-random' }, icon('shuffle', 16), 'Random list');
    rnd.addEventListener('click', () => { const rows = matching().filter((r) => r.id !== l.id); if (rows.length) shuffleInto(ctx, rows); else shuffleInto(ctx, rowsOf(liveLists()).filter((r) => r.id !== l.id), scopeName('')); });
    after.append(h('div', { class: 'run__actions' }, next, again, rnd, nx ? h('a', { href: '#/roll-call', class: 'btn ghost' }, 'All lists') : null,
      keysHint(`Enter for ${nx ? 'the next' : 'all lists'} · A again · S random`), dockEnd(l.id)));
    const at = performance.now();
    setKeys((e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || performance.now() - at < 250 || /^(BUTTON|A|INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      const act = { Enter: qn.next, a: render, s: () => rnd.click() }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (act) { e.preventDefault(); act(); }
    });
  }
  if (!coarse()) ent.input.focus({ preventScroll: true });
}
