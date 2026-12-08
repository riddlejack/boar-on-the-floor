// Boar on the Floor: the gauntlet. Version one's (site/index.html, gauntlet()): everything mixed by weight, nothing
// twice in a run, three misses and the run is over. The best run is kept in kv best:run.
import { h, n as fmtN } from '../dom.js';
import * as L from '../logic.js';
import * as store from '../store.js';
import { D } from '../data.js';
import { phead, empty, settingsStrip, playLoop, runBar, setKeys, runFact, runQuote, runPerson, runPoorly, runBeat, runListBit, runOrder } from '../play.js';
import { mixPools } from './mixed.js';

const RUN_WEIGHTS = { fact: 50, quote: 10, poorly: 8, beat: 12, person: 8, list: 5, order: 7 };

export function floor({ show }) {
  const bar = runBar('This run');
  const host = h('div', { class: 'run' }, bar.el);
  const stage = h('div');
  host.append(stage);
  const figs = h('div', { class: 'standing floor__figs', 'aria-live': 'polite' });
  let run = 0, misses = 0, used = new Set();
  const best = () => (store.getKv('best:run', null) || {}).best || 0;
  const fig = (v, l) => h('div', { class: 'fig' }, h('span', { class: 'fig__n' }, v), h('span', { class: 'fig__l' }, l));
  const paint = () => figs.replaceChildren(fig(String(run), 'right this run'),
    h('div', { class: 'fig' }, h('span', { class: 'fig__n lives' }, [0, 1, 2].map((i) => h('i', { class: i < misses ? 'lives__x' : '' }))), h('span', { class: 'fig__l' }, `${misses} of 3 misses`)),
    fig(String(best()), 'best run'));
  const strip = settingsStrip(() => start(), { note: 'Seasons apply to every question; depth and categories to facts. Changing anything starts a new run.' });
  show(h('div', { class: 'pg pg--one' }, phead('Boar on the Floor', 'Everything, mixed. Three misses and the run is over.'), strip.el, figs, host));

  function pools() {
    const p = mixPools();
    const st = store.S();
    const beats = D.beats.filter((b) => !store.isRetired(b.id) && st.seasons.indexOf(Math.floor(L.epNum(b.ep) / 100)) >= 0);
    return Object.assign(p, { order: L.orderScopes(beats, 3).series ? beats : [] });
  }
  function pick() {
    const p = pools();
    const kinds = Object.keys(RUN_WEIGHTS).filter((k) => p[k].length);
    if (!kinds.length) return null;
    const avail = Object.fromEntries(kinds.map((k) => [k, true]));
    for (let k = 0; k < 40; k++) {
      const kind = L.pickKind(RUN_WEIGHTS, avail, Math.random);
      if (kind === 'order') { const set = L.pickOrderSet(p.order, 'series', Math.random, 3); if (set) return { kind, set }; continue; }
      const pool = p[kind].filter((x) => !used.has(x.id));
      if (!pool.length) continue;
      const item = pool[Math.floor(Math.random() * pool.length)];
      used.add(item.id);
      return { kind, item };
    }
    return null;
  }
  function runOne(x, ctx) {
    const st = store.S();
    switch (x.kind) {
      case 'fact': return runFact(x.item, ctx, { reg: st.reg, nameEp: st.nameEp });
      case 'quote': return runQuote(x.item, ctx, { nameEp: st.nameEp });
      case 'poorly': return runPoorly(x.item, ctx);
      case 'beat': return runBeat(x.item, ctx);
      case 'person': return runPerson(x.item, ctx, { reg: st.reg });
      case 'list': return runListBit(x.item, ctx, { reg: st.reg });
      case 'order': return runOrder(x.set, ctx, { scope: 'series', prompt: 'Three events. Earliest at the top.' });
      default: return null;
    }
  }
  function endRun() {
    store.release();
    const prevBest = best();
    const isBest = run > prevBest;
    if (isBest) store.setKv('best:run', { best: run, at: Date.now() });
    const line = isBest && prevBest > 0 ? 'A new best. Nobody will mention it.'
      : run === 0 ? 'You are not a serious person.'
        : run < 5 ? 'Back on the floor.'
          : run < 15 ? 'Fine. Not good. Fine.'
            : 'Respectable. Do not expect a toast.';
    paint();
    const again = h('button', { type: 'button', class: 'btn primary run__go', id: 'run-again' }, 'Go again');
    again.addEventListener('click', start);
    stage.replaceChildren(h('section', { class: 'sumry' },
      h('p', { class: 'sumry__score' }, h('b', {}, fmtN(run)), run === 1 ? ' right' : ' right'),
      h('p', { class: 'sumry__line' }, line),
      h('p', { class: 'sumry__time' }, `The run ended at ${run}. Best ${best()}.`),
      h('div', { class: 'sumry__acts' }, again)));
    const at = performance.now();
    setKeys((e) => { if (e.key === 'Enter' && !e.repeat && performance.now() - at > 300 && !/^(BUTTON|A|INPUT)$/.test(e.target.tagName)) { e.preventDefault(); start(); } });
  }
  function start() {
    run = 0; misses = 0; used = new Set();
    stage.replaceChildren();
    paint();
    playLoop(stage, {
      mode: 'floor', seen: false,
      next: pick,
      run: runOne,
      retireOf: (x) => (x.item ? x.item.id : null),
      onResult(res, prev) {
        if (prev) { if (prev.right) run--; else misses--; bar.amend(prev, res); } else bar.add(res);
        if (res.right) run++; else misses++;
        paint();
        const label = misses >= 3 ? 'End of run' : 'Next';
        const nx = document.getElementById('next');
        if (nx && prev) nx.textContent = label;
        return label;
      },
      beforeNext() { if (misses >= 3) { endRun(); return false; } return true; },
      empty(body) { body.append(empty(run || misses ? 'Nothing left to ask with these settings.' : 'Nothing matches these settings. Widen them.')); },
    });
  }
  start();
}
