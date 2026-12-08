// The single-kind drills: Cold Read, Who Said It, Bad Coverage (Practice) and Placement (Puzzles). Each is version
// one's mode (site/index.html, section 12) on Study Hub's practice page: a head, a filter row, the run bar, the question.
import { h, segmented, chip, filterBar, n as fmtN } from '../dom.js';
import * as store from '../store.js';
import { D, seasonOf, epShort, epTitle } from '../data.js';
import * as L from '../logic.js';
import { phead, navOf, PRACTICE, PUZZLES, empty, settingsStrip, factPool, drill, picked, whichSeg, whichToken, whichEmpty, runBar, runFact, runQuote, runPoorly, runBeat } from '../play.js';

const page = (...kids) => h('div', { class: 'pg pg--one' }, ...kids);

// Cold Read over everything the settings allow or, from a Bible page, over one episode (#/cold-read?ep=s02e10).
export function coldRead(params, { show, go }) {
  if (!D.facts.length) return show(page(phead('Cold Read', null, { nav: navOf(PRACTICE, 'cold-read') }), empty('No facts in the data yet.')));
  const ep = D.ep[params.get('ep')] ? params.get('ep') : '';
  const bar = runBar('Cold Read', 'cold-read');
  const host = h('div', { class: 'run' }, bar.el);
  let d = null;
  const again = () => d && d.restart();
  const base = () => { if (!ep) return factPool(); const st = store.S(), off = store.retiredSet(); return D.facts.filter((f) => f.ep === ep && !off.has(f.id) && L.tierOk(f, st.bench)); };
  const strip = settingsStrip(again, { count: () => `${fmtN(base().length)} questions`, which: 'cold-read', ep: ep ? { label: `${epShort(ep)} ${epTitle(ep)}`, remove: () => go('/cold-read', null) } : null });
  const reset = () => { strip.paint(); again(); };
  show(page(phead('Cold Read', ep ? `Every question on ${epShort(ep)}, ${epTitle(ep)}.` : 'One question at a time. Type the answer.', { nav: navOf(PRACTICE, 'cold-read') }), strip.el, host));
  d = drill({ host, bar, mode: 'cold-read', noun: 'questions', pool: () => picked('cold-read', base()),
    run: (x, ctx) => { const st = store.S(); runFact(x, ctx, { reg: st.reg, nameEp: st.nameEp }); },
    emptyEl: () => whichEmpty('cold-read', ep ? 'No questions for this episode.' : 'No questions match these settings. Widen the seasons, depth or categories.', reset) });
}

export function whoSaidIt({ show }) {
  if (!D.quotes.length) return show(page(phead('Who Said It', null, { nav: navOf(PRACTICE, 'who-said-it') }), empty('No quotes in the data yet.')));
  const bar = runBar('Who Said It', 'who-said-it');
  const host = h('div', { class: 'run' }, bar.el);
  let d = null;
  const fb = filterBar({ label: 'Options' });
  const paint = () => {
    const st = store.S();
    fb.set({ groups: [{ label: 'Options', controls: [chip('Name the episode', st.nameEp, () => { store.setS({ nameEp: !st.nameEp }); paint(); if (d) d.restart(); })] },
      { label: 'Seasons', controls: [seasonsSeg(st, reset)] }, whichSeg('who-said-it', reset)],
      active: [st.nameEp ? { label: 'Name the episode', remove: () => { store.setS({ nameEp: false }); reset(); } } : null, seasonsToken(st, reset), whichToken('who-said-it', reset)] });
  };
  const reset = () => { paint(); if (d) d.restart(); };
  paint();
  show(page(phead('Who Said It', 'A line of dialogue with the name taken out. Type who says it.', { nav: navOf(PRACTICE, 'who-said-it') }), fb.el, host));
  const pool = () => { const st = store.S(), off = store.retiredSet(); return picked('who-said-it', D.quotes.filter((q) => !off.has(q.id) && st.seasons.indexOf(seasonOf(q.ep)) >= 0)); };
  d = drill({ host, bar, mode: 'who-said-it', noun: 'lines', pool,
    run: (q, ctx) => runQuote(q, ctx, { nameEp: store.S().nameEp }), emptyEl: () => whichEmpty('who-said-it', 'No lines in these seasons.', reset) });
}

// The seasons as a segmented switch: all, or one.
function seasonsSeg(st, after) {
  const v = st.seasons.length === 4 ? 'all' : st.seasons.length === 1 ? String(st.seasons[0]) : 'some';
  const opts = [['all', 'All seasons'], ['1', 'S1'], ['2', 'S2'], ['3', 'S3'], ['4', 'S4']];
  if (v === 'some') opts.push(['some', st.seasons.map((k) => `S${k}`).join('+')]);
  return segmented(opts, v, (k) => { store.setS({ seasons: k === 'all' ? [1, 2, 3, 4] : [+k] }); after(); }, 'Seasons');
}

const seasonsToken = (st, after) => (st.seasons.length < 4 ? { label: st.seasons.map((k) => `S${k}`).join(', '), remove: () => { store.setS({ seasons: [1, 2, 3, 4] }); after(); } } : null);

export function badCoverage({ show }) {
  const nav = navOf(PRACTICE, 'bad-coverage');
  if (!D.poorly.length) return show(page(phead('Bad Coverage', null, { nav }), empty('Nothing explained poorly in the data yet.')));
  const live = () => { const off = store.retiredSet(); return D.poorly.filter((p) => !off.has(p.id)); };
  const scopes = [];
  if (D.poorly.some((p) => !p.who)) scopes.push(['episodes', 'Episodes']);
  if (D.poorly.some((p) => p.who)) scopes.push(['characters', 'Characters']);
  if (scopes.length > 1) scopes.push(['both', 'Both']);
  let scope = scopes.some((x) => x[0] === store.S().bcScope) ? store.S().bcScope : scopes[scopes.length - 1][0];
  const bar = runBar('Bad Coverage', 'bad-coverage');
  const host = h('div', { class: 'run' }, bar.el);
  let d = null;
  const fb = filterBar({ label: 'Explaining' });
  const paint = () => fb.set({ groups: [scopes.length > 1 ? { label: 'Explaining', controls: [segmented(scopes, scope, (v) => { scope = v; store.setS({ bcScope: v }); reset(); }, 'Explaining')] } : null, whichSeg('bad-coverage', reset)],
    active: [scope !== 'both' && scopes.length > 1 ? { label: scopes.find((x) => x[0] === scope)[1], remove: () => { scope = 'both'; store.setS({ bcScope: scope }); reset(); } } : null, whichToken('bad-coverage', reset)],
    note: 'One wrong guess allowed. After it: the plainer wording, and for an episode the season.' });
  const reset = () => { paint(); if (d) d.restart(); };
  paint();
  show(page(phead('Bad Coverage', 'An episode or a character, explained poorly. Say which.', { nav }), fb.el, host));
  d = drill({ host, bar, mode: 'bad-coverage', noun: 'to place',
    pool: () => picked('bad-coverage', live().filter((p) => (scope === 'episodes' ? !p.who : scope === 'characters' ? !!p.who : true))),
    run: runPoorly, emptyEl: () => whichEmpty('bad-coverage', 'Nothing here yet.', reset) });
}

export function placement({ show }) {
  const nav = navOf(PUZZLES, 'placement');
  if (!D.beats.length) return show(page(phead('Placement', null, { nav }), empty('No events in the data yet.')));
  const ws = [[3, 'Headlines'], [2, 'Plot points'], [1, 'Small moments']].filter((x) => D.beats.some((b) => b.w === x[0]));
  let w = ws.some((x) => x[0] === store.S().placeW) ? store.S().placeW : ws[0][0];
  const bar = runBar('Placement', 'placement');
  const host = h('div', { class: 'run' }, bar.el);
  let d = null;
  const fb = filterBar({ label: 'Depth' });
  const paint = () => {
    const st = store.S();
    fb.set({ groups: [{ label: 'Depth', controls: [segmented(ws.map(([k, l]) => [String(k), l]), String(w), (v) => { w = +v; store.setS({ placeW: +v }); paint(); if (d) d.restart(); }, 'Depth')] },
      { label: 'Seasons', controls: [seasonsSeg(st, reset)] }, whichSeg('placement', reset)],
      active: [w !== ws[0][0] ? { label: ws.find((x) => x[0] === w)[1], remove: () => { w = ws[0][0]; store.setS({ placeW: w }); reset(); } } : null, seasonsToken(st, reset), whichToken('placement', reset)] });
  };
  const reset = () => { paint(); if (d) d.restart(); };
  paint();
  show(page(phead('Placement', 'A moment from the show. Which episode is it?', { nav }), fb.el, host));
  d = drill({ host, bar, mode: 'placement', noun: 'events',
    pool: () => { const st = store.S(), off = store.retiredSet(); return picked('placement', D.beats.filter((b) => b.w === w && !off.has(b.id) && st.seasons.indexOf(seasonOf(b.ep)) >= 0)); },
    run: runBeat, emptyEl: () => whichEmpty('placement', 'No events at this depth in these seasons.', reset) });
}
