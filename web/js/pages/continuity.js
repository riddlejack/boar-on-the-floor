// Continuity, reworked (change 7). Scope: one episode, one season or the series; size: 5, 10 or All.
//   5      arrange, then Check: the list itself becomes the right order, each row with its episode and where he had it
//          (play.js arrange).
//   10/All insertion: beats are dealt one at a time and he taps the gap in his growing timeline where each belongs.
//          Right, it locks in with its episode; wrong, it goes where it belonged, marked a miss. The timeline is always
//          in true order. The run is saved in kv cont:run after every placement and can be resumed.
// The rules are pure functions in logic.js (scopeBeats, dealBeats, newRun, placeNext, arrangeCheck).
import { h, segmented, dropdown, filterBar, icon, n as fmtN } from '../dom.js';
import * as L from '../logic.js';
import * as store from '../store.js';
import { D, seasonOf, epShort } from '../data.js';
import { phead, navOf, PUZZLES, empty, arrange, epTag, epMap, beatLabel, linesToggle, srcBlock, runBar, setKeys, keysHint } from '../play.js';

const SCOPES = [['episode', 'One episode'], ['season', 'One season'], ['series', 'The series']];
const RUN_KEY = 'cont:run';
const liveBeats = () => { const off = store.retiredSet(); return D.beats.filter((b) => !off.has(b.id)); };
const sizeNum = (size) => (size === 'all' ? Infinity : +size || 5);

export function scopeLabel(scope, key, size) {
  const where = scope === 'episode' ? (key ? `${epShort(key)}${D.ep[key] && D.ep[key].title ? ` ${D.ep[key].title}` : ''}` : 'An episode')
    : scope === 'season' ? (key ? `Season ${key}` : 'A season') : 'The series';
  return `${where} · ${size === 'all' ? 'every beat' : `${size} beats`}`;
}
export const savedRun = () => { const r = store.getKv(RUN_KEY, null); return r && r.v === 1 && Array.isArray(r.deck) && r.deck.length && r.line ? r : null; };

export function continuity(params, { show }) {
  const nav = navOf(PUZZLES, 'continuity');
  const beats = liveBeats();
  if (!beats.length) return show(h('div', { class: 'pg pg--one' }, phead('Continuity', null, { nav }), empty('No events in the data yet.')));
  const page = h('div', { class: 'pg pg--one' });
  // Not folded on a phone: this is the game's setup, and Start lives in it.
  const fb = filterBar({ label: 'Continuity settings', fold: false });
  const resume = h('div');
  const stage = h('div', { class: 'run' });
  const past = h('div'), mapBox = h('div', { class: 'cont-map' });
  show(page);
  page.append(...phead('Continuity', 'Put the events of the show in order. Five to arrange, or ten and more to place one at a time.', { nav }), resume, fb.el, mapBox, stage, past);

  function settings() {
    const st = store.S();
    const scope = SCOPES.some((x) => x[0] === st.contScope) ? st.contScope : 'episode';
    const size = st.contSize === 'all' ? 'all' : [5, 10].indexOf(+st.contSize) >= 0 ? +st.contSize : 5;
    let key = st.contKey || '';
    if (scope === 'episode' && key && !D.ep[key]) key = '';
    if (scope === 'season' && key && !/^[1-4]$/.test(String(key))) key = '';
    if (scope === 'series') key = '';
    return { scope, size, key: String(key) };
  }
  function paintBar() {
    lastSetup = null;
    const { scope, size, key } = settings();
    const min = size === 'all' ? 2 : size;
    const byEp = {};
    for (const b of beats) byEp[b.ep] = (byEp[b.ep] || 0) + 1;
    const which = scope === 'episode'
      ? dropdown({ label: 'Episode', value: key, allLabel: 'Any', searchable: true,
        options: D.eps.filter((e) => (byEp[e.id] || 0) >= min).map((e) => ({ key: e.id, label: `${e.e}. ${e.title || `Episode ${e.e}`}`, short: epShort(e.id), group: `Season ${e.s}`, swatch: `var(--s${e.s})`, note: `${byEp[e.id]} beats` })),
        onChange: (k) => { store.setS({ contKey: k }); paintBar(); } })
      : scope === 'season'
        ? dropdown({ label: 'Season', value: key, allLabel: 'Any',
          options: [1, 2, 3, 4].map((sn) => ({ key: String(sn), label: `Season ${sn}`, swatch: `var(--s${sn})`, note: `${beats.filter((b) => seasonOf(b.ep) === sn).length} beats` })),
          onChange: (k) => { store.setS({ contKey: k }); paintBar(); } })
        : null;
    const pool = L.scopeBeats(beats, scope, key, () => 0.5, 2);
    const allN = scope === 'series' ? beats.length : key ? pool.length : null;
    const start = h('button', { type: 'button', class: 'btn primary', id: 'cont-start' }, 'Start');
    start.addEventListener('click', () => begin());
    const any = h('button', { type: 'button', class: 'btn', id: 'cont-random', title: 'A random episode, season or the series, five or ten' }, icon('shuffle', 16), 'Surprise me');
    any.addEventListener('click', () => { const of = (xs) => xs[Math.floor(Math.random() * xs.length)]; begin({ scope: of(['episode', 'season', 'series']), size: of([5, 10]), key: '' }); });
    paintMap(byEp, scope, key, min);
    fb.set({ groups: [
      { label: 'Scope', controls: [segmented(SCOPES, scope, (v) => { store.setS({ contScope: v, contKey: '' }); paintBar(); }, 'Scope'), which].filter(Boolean) },
      { label: 'Size', controls: [segmented([['5', '5'], ['10', '10'], ['all', allN ? `All ${allN}` : 'All']], String(size), (v) => { store.setS({ contSize: v === 'all' ? 'all' : +v }); paintBar(); }, 'How many beats')] },
      { label: 'Go', controls: [start, any] },
    ], note: size === 5 ? 'Five beats: arrange them, then check.' : 'Placed one at a time: tap the gap where each belongs.' });
  }
  function paintResume() {
    const r = savedRun();
    if (!r) { resume.replaceChildren(); return; }
    const placed = r.line.length - 1;
    const go = h('button', { type: 'button', class: 'btn primary', id: 'cont-resume' }, 'Resume');
    const drop = h('button', { type: 'button', class: 'btn ghost', id: 'cont-discard' }, 'Discard it');
    go.addEventListener('click', () => insertion(r));
    drop.addEventListener('click', () => { store.setKv(RUN_KEY, null); paintResume(); });
    resume.replaceChildren(h('section', { class: 'resume' },
      h('div', { class: 'resume__text' }, h('span', { class: 'run__l' }, 'A run in progress'), h('p', { class: 'resume__t' }, r.label || 'Continuity'),
        h('p', { class: 'resume__d' }, `${fmtN(placed)} of ${fmtN(r.n - 1)} placed · ${fmtN(r.right)} right`)),
      h('div', { class: 'resume__go' }, go, drop)));
  }

  // The map and what came before show while nothing is being played.
  function idle(on) { past.hidden = mapBox.hidden = !on; }
  // Where the events come from, picked on the map: an episode, a season or the series.
  function paintMap(byEp, scope, key, min) {
    const at = scope === 'series' ? 'series' : key;
    mapBox.replaceChildren(epMap({ scope: at,
      pick: (k) => { store.setS(!k ? { contScope: scope, contKey: '' } : k === 'series' ? { contScope: 'series', contKey: '' } : /^[1-4]$/.test(k) ? { contScope: 'season', contKey: k } : { contScope: 'episode', contKey: k }); paintBar(); },
      cell: (ep) => ({ off: scope === 'episode' && (byEp[ep.id] || 0) < min, title: `${epShort(ep.id)}${ep.title ? ` ${ep.title}` : ''}: ${byEp[ep.id] || 0} events` }),
      season: (sn) => ({ sub: fmtN(beats.filter((b) => seasonOf(b.ep) === sn).length), title: `Season ${sn}` }),
      series: { name: 'Series', sub: fmtN(beats.length), text: 'Events from anywhere in the series' } }));
  }
  // The long runs he has finished, latest first, and how the fives have gone.
  function paintPast() {
    const t = store.getKv('best:cont', {}) || {}, runs = (t.runs || []).slice(0, 8);
    if (!runs.length && !t.n) { past.replaceChildren(); return; }
    past.replaceChildren(h('section', { class: 'card cont-past' },
      h('div', { class: 'card__header' }, h('h2', { class: 'card__title' }, 'So far'), t.n ? h('span', { class: 'card__aside' }, `${fmtN(t.p || 0)} of ${fmtN(t.n)} fives all in place`) : null),
      runs.length ? h('div', { class: 'rows' }, runs.map((r) => h('div', { class: 'row' }, h('div', { class: 'row__body' }, h('div', { class: 'row__t' }, r.label), h('div', { class: 'row__d' }, new Date(r.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))),
        h('span', { class: `row__end${r.right === r.n ? ' right-text' : ''}` }, `${fmtN(r.right)} of ${fmtN(r.n)} placed right`)))) : null));
  }
  let lastSetup = null;
  function begin(setup) {
    lastSetup = setup || null;
    const { scope, size, key } = setup || settings();
    idle(false);
    const n = sizeNum(size);
    const pool = L.scopeBeats(beats, scope, key, Math.random, size === 'all' ? 2 : n);
    if (pool.length < 2) { idle(true); stage.replaceChildren(empty('Not enough events in that scope. Try a wider one.')); return; }
    const dealt = L.dealBeats(pool, size === 'all' ? 'all' : n, Math.random);
    const realKey = scope === 'episode' ? dealt[0].ep : scope === 'season' ? String(seasonOf(dealt[0].ep)) : '';
    const label = scopeLabel(scope, realKey, size === 'all' ? 'all' : dealt.length);
    if (size === 5 || dealt.length <= 5) arrangeRound(dealt, scope, label);
    else {
      if (savedRun()) store.setKv(RUN_KEY, null);
      insertion(L.newRun(dealt, Math.random, { scope, key: realKey, size, label, started: Date.now() }));
    }
  }

  /* ----- five: arrange, then check ----- */
  function arrangeRound(set, scope, label) {
    const bar = runBar(label);
    bar.count('Arrange, then check');
    const body = h('div', { class: 'q' });
    stage.replaceChildren(bar.el, body);
    stage.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const prompt = scope === 'episode' ? 'Events from one episode. First at the top.' : scope === 'season' ? 'One event from each of five episodes. Earliest at the top.' : 'Events from across the series. Earliest at the top.';
    arrange(body, set, { scope, prompt, onCheck: (sc) => {
      for (const r of sc.rows) { store.record(r.id, r.right, { kind: 'order', mode: 'continuity', grade: false }); bar.add({ right: r.right }); }
      const t = store.getKv('best:cont', {}) || {};
      store.setKv('best:cont', Object.assign({}, t, { n: (t.n || 0) + 1, p: (t.p || 0) + (sc.right === sc.n ? 1 : 0) }));
      bar.count(`${sc.right} of ${sc.n} in place`);
      const again = h('button', { type: 'button', class: 'btn primary run__go', id: 'cont-again' }, 'Another five');
      again.addEventListener('click', () => begin(lastSetup));
      body.append(h('div', { class: 'run__actions' }, again, keysHint('Enter for another')));
      const at = performance.now();
      setKeys((e) => { if (e.key === 'Enter' && !e.repeat && performance.now() - at > 250 && !/^(BUTTON|A|INPUT)$/.test(e.target.tagName)) { e.preventDefault(); begin(lastSetup); } });
    } });
  }

  /* ----- ten and more: insertion ----- */
  function insertion(start) {
    let run = start;
    idle(false);
    const byId = D.beat;
    // Beats retired or gone from the data since the run was saved are dropped.
    run = Object.assign({}, run, { deck: run.deck.filter((x) => byId[x]), line: run.line.filter((x) => byId[x]) });
    resume.replaceChildren();
    const bar = runBar(run.label || 'Continuity');
    const deal = h('div', { class: 'deal', 'aria-live': 'polite' });
    const status = h('p', { class: 'q__hint deal__status', 'aria-live': 'polite' });
    const tl = h('ol', { class: 'tl', 'aria-label': 'Your timeline, earliest at the top' });
    const done = h('div');
    stage.replaceChildren(bar.el, deal, tl, done);
    let lastId = null;
    const shown = new Set();       // beats whose lines he has open; the one just placed opens by itself
    const paintBar = () => {
      bar.count(`${fmtN(run.line.length - 1)} of ${fmtN(run.n - 1)} placed`);
    };
    for (const id of run.line) if (run.marks[id] === 'right' || run.marks[id] === 'miss') bar.add({ right: run.marks[id] === 'right' });
    function paint(result) {
      const before = new Map([...tl.querySelectorAll('.tl__beat')].map((li) => [li.dataset.id, li.getBoundingClientRect().top]));
      const nx = run.deck[0] ? byId[run.deck[0]] : null;
      if (nx) {
        deal.replaceChildren(h('div', { class: 'deal__card' },
          h('div', { class: 'deal__head' }, h('span', { class: 'run__l' }, 'Where does this go?'), h('span', { class: 'deal__n' }, `${fmtN(run.line.length)} of ${fmtN(run.n)}`)),
          h('p', { class: 'deal__t' }, nx.t)), status);
      } else deal.replaceChildren(status);
      const kids = [];
      const gap = (g) => {
        const b = h('button', { type: 'button', class: 'tl__gap', 'data-gap': g, 'aria-label': g === 0 ? 'Put it first' : g === run.line.length ? 'Put it last' : `Put it after event ${g}` },
          h('span', { class: 'tl__plus' }, icon('plus', 14), g === 0 ? 'First' : g === run.line.length ? 'Last' : 'Here'));
        b.addEventListener('click', () => place(g));
        return h('li', { class: 'tl__slot' }, b);
      };
      run.line.forEach((id, i) => {
        if (nx) kids.push(gap(i));
        const b = byId[id], m = run.marks[id];
        const lt = b.src.length ? linesToggle(() => [srcBlock(b.src, { bare: true })], { open: shown.has(id) || id === lastId }) : null;
        if (lt) lt.btn.addEventListener('click', () => { if (lt.box.hidden) shown.delete(id); else shown.add(id); });
        kids.push(h('li', { class: `tl__beat tl__beat--${m || 'given'}${id === lastId ? ' tl__beat--new' : ''}`, 'data-id': id },
          h('span', { class: 'tl__n' }, String(i + 1)),
          h('span', { class: 'tl__body' }, h('span', { class: 'tl__t' }, b.t),
            h('span', { class: 'tl__meta' }, epTag(b.ep, true), beatLabel(b, run.scope) ? h('span', {}, beatLabel(b, run.scope)) : null,
              m === 'right' ? h('span', { class: 'tag tag--right' }, 'Placed right') : m === 'miss' ? h('span', { class: 'tag tag--missed' }, 'Moved here') : h('span', { class: 'tag tag--plain' }, 'Dealt first'), lt ? lt.btn : null), lt ? lt.box : null)));
      });
      if (nx) kids.push(gap(run.line.length));
      tl.replaceChildren(...kids);
      if (before.size && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (const li of tl.querySelectorAll('.tl__beat')) {
          const was = before.get(li.dataset.id);
          if (was == null) continue;
          const dy = was - li.getBoundingClientRect().top;
          if (dy) li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        }
      }
      paintBar();
      if (result) {
        const el = tl.querySelector(`[data-id="${CSS.escape(result.id)}"]`);
        if (el) {
          const r = el.getBoundingClientRect(), top = deal.getBoundingClientRect().bottom + 8;
          if (r.top < top || r.bottom > window.innerHeight - 90) window.scrollBy({ top: r.top - top - 80, behavior: 'smooth' });
        }
      }
      if (!nx) finish();
    }
    function place(g) {
      if (!run.deck.length) return;
      const { run: next, result } = L.placeNext(run, g, byId);
      run = next;
      lastId = result.id;
      store.record(result.id, result.right, { kind: 'order', mode: 'continuity', grade: false });
      store.release();
      bar.add({ right: result.right });
      const away = Math.abs(result.off);
      status.textContent = result.right ? 'Right.' : `It belongs ${away} ${away === 1 ? 'place' : 'places'} ${result.off > 0 ? 'earlier' : 'later'}. Moved there.`;
      status.className = `q__hint deal__status ${result.right ? 'right-text' : 'missed-text'}`;
      store.setKv(RUN_KEY, run.deck.length ? run : null);
      paint(result);
    }
    function finish() {
      const placed = run.right + run.wrong;
      const t = store.getKv('best:cont', {}) || {};
      const entry = { at: Date.now(), label: run.label, n: placed, right: run.right };
      store.setKv('best:cont', Object.assign({}, t, { runs: [entry].concat(t.runs || []).slice(0, 30) }));
      store.setKv(RUN_KEY, null);
      const again = h('button', { type: 'button', class: 'btn primary run__go', id: 'cont-again' }, 'Another run');
      again.addEventListener('click', () => { paintResume(); begin(lastSetup); });
        paintPast();
        past.hidden = false;
      done.replaceChildren(h('section', { class: 'sumry' },
        h('p', { class: 'sumry__score' }, h('b', {}, `${fmtN(run.right)} of ${fmtN(placed)}`), ' placed right'),
        h('p', { class: 'sumry__time' }, 'The timeline above is the right order, with the ones you missed marked where they belong.'),
        h('div', { class: 'sumry__acts' }, again)));
      deal.replaceChildren();
    }
    paint(null);
    stage.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  paintResume();
  paintBar();
  paintPast();
  if (params.get('resume') === '1' && savedRun()) insertion(savedRun());
}
