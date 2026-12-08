// Mixed (change 4): an endless shuffle of facts, lists, quotes, people, bad coverage and placement, each kind
// switchable, no lives. Each kind keeps its own due-first queue; which kind comes next is drawn by the gauntlet's
// weights. A miss comes back by the "how often misses return" setting, whatever its kind.
import { h, chip, n as fmtN } from '../dom.js';
import * as L from '../logic.js';
import * as store from '../store.js';
import { D, seasonOf } from '../data.js';
import { phead, navOf, PRACTICE, empty, settingsStrip, factPool, playLoop, onCleanup, runBar, runFact, runQuote, runPerson, runPoorly, runBeat, runListBit } from '../play.js';

export const MIX_KINDS = [['fact', 'Facts'], ['list', 'Lists'], ['quote', 'Quotes'], ['person', 'People'], ['poorly', 'Bad coverage'], ['beat', 'Placement']];
const WEIGHTS = { fact: 50, quote: 10, poorly: 8, beat: 12, person: 8, list: 5 };

export function mixPools(st = store.S()) {
  const off = store.retiredSet();
  const inS = (id) => st.seasons.indexOf(seasonOf(id)) >= 0;
  const live = (x) => !off.has(x.id);
  return {
    fact: factPool(st),
    list: D.lists.filter((l) => live(l) && l.items.length >= 3 && (!l.ep || inS(l.ep))),
    quote: D.quotes.filter((q) => live(q) && inS(q.ep)),
    person: D.people.filter((p) => live(p) && !p.pair && (p.role || p.clues.length) && (!p.eps.length || p.eps.some(inS))),
    poorly: D.poorly.filter((p) => live(p) && (p.who || inS(p.ep))),
    beat: D.beats.filter((b) => live(b) && b.w >= 2 && inS(b.ep)),
  };
}

export function mixed({ show }) {
  const nav = navOf(PRACTICE, 'mixed');
  const bar = runBar('Mixed', 'mixed');
  const host = h('div', { class: 'run' }, bar.el);
  const kindsRow = h('div', { class: 'kinds', role: 'group', 'aria-label': 'Kinds in the mix' });
  let loop = null;
  let queues = {}, plan = [], pos = 0;
  const pending = new Set();   // misses on their way back in the plan

  function counts() {
    const st = store.S(), p = mixPools(st);
    return st.mixKinds.reduce((t, k) => t + (p[k] ? p[k].length : 0), 0);
  }
  const strip = settingsStrip(() => restart(), { count: () => `${fmtN(counts())} in the mix` });
  function paintKinds() {
    const st = store.S(), p = mixPools(st);
    kindsRow.replaceChildren(h('span', { class: 'kinds__l' }, 'In the mix'), ...MIX_KINDS.map(([k, label]) => chip(label, st.mixKinds.indexOf(k) >= 0, () => {
      const cur = store.S().mixKinds;
      const nx = cur.indexOf(k) >= 0 ? cur.filter((x) => x !== k) : cur.concat(k);
      if (!nx.length) return;
      store.setS({ mixKinds: nx });
      paintKinds(); strip.paint(); restart();
    }, p[k].length)));
  }
  function rebuild() {
    const st = store.S(), p = mixPools(st), now = Date.now();
    queues = {};
    pending.clear();
    for (const k of st.mixKinds) if (p[k] && p[k].length) queues[k] = { ids: L.buildQueue(p[k].map((x) => x.id), store.allItems(), now, Math.random, st.returns), at: 0, byId: Object.fromEntries(p[k].map((x) => [x.id, x])) };
    plan = []; pos = 0;
    paintCount();
  }
  function paintCount() {
    const now = Date.now(), due = Object.entries(queues).reduce((t, [, q]) => t + L.queueCounts(q.ids, store.allItems(), now).due, 0);
    bar.count(Object.keys(queues).length ? `${fmtN(counts())} in the mix · ${fmtN(due)} due` : '');
  }
  // One fresh pick: a kind by weight among those with items, then that kind's next in its due-first queue.
  function fresh() {
    const avail = {};
    for (const k of Object.keys(queues)) avail[k] = queues[k].ids.length > 0;
    const k = L.pickKind(WEIGHTS, avail, Math.random);
    if (!k) return null;
    const q = queues[k];
    if (q.at >= q.ids.length) { q.ids = L.buildQueue(q.ids, store.allItems(), Date.now(), Math.random, store.S().returns); q.at = 0; }
    return { kind: k, id: q.ids[q.at++] };
  }
  function next() {
    // Keep a dozen planned ahead so a returning miss has somewhere to go.
    while (plan.length < pos + 12) { const f = fresh(); if (!f) break; plan.push(f); }
    for (let tries = 0; tries < 40 && pos < plan.length; tries++) {
      const e = plan[pos++];
      pending.delete(e.id);
      const x = queues[e.kind] && queues[e.kind].byId[e.id];
      if (x && !store.isRetired(x.id)) return { kind: e.kind, item: x, id: x.id };
      while (plan.length < pos + 12) { const f = fresh(); if (!f) break; plan.push(f); }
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
      default: return null;
    }
  }
  function restart() { rebuild(); if (loop) loop.restart(); }

  paintKinds();
  show(h('div', { class: 'pg pg--one' }, phead('Mixed', 'Everything, shuffled: facts, lists, lines, people, bad coverage and placement. Due items first. No lives.', { nav }),
    strip.el, kindsRow, host));
  rebuild();
  loop = playLoop(host, {
    mode: 'mixed',
    next,
    run: runOne,
    retireOf: (x) => x.id,
    onResult(res, prev, x) {
      if (prev) bar.amend(prev, res); else bar.add(res);
      const entryOf = { kind: x.kind, id: x.id };
      if (!prev && !res.right) {
        // Back after a random number of other items (the setting), never beside another returning miss.
        const k = L.returnGap(store.S().returns, Math.random);
        if (k && !plan.some((e, i) => i >= pos && e.id === x.id)) {
          while (plan.length < pos + k + 8) { const f = fresh(); if (!f) break; plan.push(f); }
          plan = L.insertReturn(plan, pos, entryOf, k, Math.random, pending);
          pending.add(x.id);
        }
      }
      if (prev && !prev.right && res.right) {
        const at = plan.findIndex((e, i) => i >= pos && e.id === x.id);
        if (at >= 0 && pending.has(x.id)) { plan.splice(at, 1); pending.delete(x.id); }
      }
      return null;
    },
    empty(body) { body.append(empty('Nothing matches these settings. Widen the seasons, depth or categories, or turn a kind back on.')); },
  });
  onCleanup(store.onSync(({ items }) => {
    if (!items.size) return;
    const recs = store.allItems(), now = Date.now(), ret = store.S().returns;
    for (const q of Object.values(queues)) q.ids = L.dropElsewhere(q.ids, q.at, items, recs, now, ret, Math.random);
    plan = plan.slice(0, pos).concat(plan.slice(pos).filter((e) => !(items.has(e.id) && recs[e.id] && recs[e.id].n)));
    paintCount();
    loop.skip(items);
  }));
}
