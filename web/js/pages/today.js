// Today: what is due, one button to start a mixed session, and the episode map (the four seasons shaded by how much of
// each episode he knows, each cell opening that episode's Bible page). Laid out as Study Hub's Today: the status on its
// own tinted panel (.hero), then the day's work as rows, then the map.
import { h, icon, n as fmtN, pct, plural } from '../dom.js';
import * as L from '../logic.js';
import * as store from '../store.js';
import { D } from '../data.js';
import { factPool, sdot } from '../play.js';
import { rampKey, seq, onSeq } from '../charts.js';
import { mixPools } from './mixed.js';
import { savedRun } from './continuity.js';
import { perfectLists } from './rollcall.js';
import { wallsSolved } from './fours.js';

const counts = (list) => L.queueCounts(list.map((x) => x.id), store.allItems(), Date.now());

// The share of an episode's facts answered right at least once.
export function epMastery(id) {
  const fs = D.byEp[id].facts.filter((f) => !store.isRetired(f.id));
  const right = fs.filter((f) => { const r = store.item(f.id); return r && r.r > 0; }).length;
  return { total: fs.length, right };
}
const step = (share) => (share >= 0.9 ? 5 : share >= 0.7 ? 4 : share >= 0.5 ? 3 : share >= 0.3 ? 2 : share > 0 ? 1 : 0);

export function episodeMap() {
  const root = h('div', { class: 'epgrid epgrid--map' });
  for (let sn = 1; sn <= 4; sn++) {
    const cells = h('div', { class: 'epgrid__cells' });
    for (const ep of D.seasons[sn - 1]) {
      const m = epMastery(ep.id);
      const share = m.total ? m.right / m.total : 0;
      const k = m.total ? step(share) : -1;
      cells.append(h('a', { class: `groups__cell epmap${k < 0 ? ' epmap--none' : ''}`, href: `#/bible/${ep.id}`,
        style: k >= 0 ? { background: seq(k), color: onSeq(k) } : null,
        title: `Season ${sn}, episode ${ep.e}${ep.title ? `: ${ep.title}` : ''}`,
        'aria-label': `Season ${sn}, episode ${ep.e}${ep.title ? `, ${ep.title}` : ''}, ${m.total ? `${pct(m.right, m.total)}% known` : 'no facts yet'}` },
      String(ep.e), m.total ? h('small', {}, `${pct(m.right, m.total)}%`) : null));
    }
    root.append(h('div', { class: 'epgrid__row', 'data-s': sn }, h('span', { class: 'epgrid__l' }, sdot(sn), `Season ${sn}`), cells));
  }
  return root;
}

export function today({ show }) {
  const st = store.S();
  const mp = mixPools(st);
  const inMix = [].concat(...st.mixKinds.map((k) => mp[k] || []));
  const mix = counts(inMix);
  const run = savedRun();
  const modes = [
    ['#/cold-read', 'Cold Read', 'facts', counts(factPool(st))],
    ['#/sides', 'Sides', 'people and facts', counts(mp.person.concat(mp.fact))],
    ['#/who-said-it', 'Who Said It', 'lines', counts(mp.quote)],
    ['#/bad-coverage', 'Bad Coverage', 'explained poorly', counts(mp.poorly)],
    ['#/placement', 'Placement', 'events', counts(D.beats.filter((b) => !store.isRetired(b.id)))],
  ];
  const today = (href) => store.todayRows(href.slice(2)).length;
  const known = D.facts.filter((f) => { const r = store.item(f.id); return r && r.r > 0; }).length;
  const best = (store.getKv('best:run', null) || {}).best || 0;
  show(h('div', { class: 'stack today' },
    h('section', { class: 'hero' },
      h('div', { class: 'hero__left' },
        h('div', { class: 'hero__count' }, h('span', { class: 'hero__n' }, fmtN(mix.due)),
          h('span', { class: 'hero__l' }, mix.due === 1 ? 'item due' : 'items due', h('span', {}, mix.due ? 'Missed ones and ones whose interval is up, across the mix.' : `Nothing due. ${fmtN(mix.unseen)} not seen yet.`)))),
      h('div', { class: 'hero__right' },
        h('a', { class: 'btn primary hero__go', href: '#/mixed', id: 'start-mixed' }, 'Start a mixed session'),
        h('p', { class: 'hero__sub' }, `${fmtN(mix.total)} in the mix · ${fmtN(known)} of ${fmtN(D.facts.length)} facts known · best run ${best}`))),
    h('div', { class: 'grid-main today-row' },
      h('section', { class: 'card' },
        h('div', { class: 'card__header' }, h('h2', { class: 'card__title' }, 'Due by mode')),
        h('div', { class: 'rows' },
          run ? h('a', { class: 'row', href: '#/continuity?resume=1' }, h('div', { class: 'row__body' }, h('div', { class: 'row__t' }, 'Continuity'), h('div', { class: 'row__d' }, `A run in progress: ${run.label}`)),
            h('span', { class: 'row__end' }, `${run.line.length - 1} of ${run.n - 1} placed`), icon('chev', 16)) : null,
          modes.map(([href, name, what, c]) => h('a', { class: 'row', href },
            h('div', { class: 'row__body' }, h('div', { class: 'row__t' }, name), h('div', { class: 'row__d' }, `${fmtN(c.total)} ${what}${today(href) ? ` · ${fmtN(today(href))} answered today` : ''}`)),
            h('span', { class: 'row__end' }, c.due ? `${fmtN(c.due)} due` : c.unseen ? `${fmtN(c.unseen)} new` : 'Nothing due'), icon('chev', 16))),
          [['#/roll-call', 'Roll Call', 'lists', perfectLists(), D.lists.length, 'complete'], ['#/fours', 'Fours', 'walls', wallsSolved(), D.walls.length, 'solved']].map(([href, name, what, k, of, done]) => h('a', { class: 'row', href },
            h('div', { class: 'row__body' }, h('div', { class: 'row__t' }, name), h('div', { class: 'row__d' }, `${fmtN(of)} ${what}${today(href) ? ` · ${fmtN(today(href))} answered today` : ''}`)),
            h('span', { class: 'row__end' }, `${k} of ${of} ${done}`), icon('chev', 16))))),
      h('section', { class: 'card' },
        h('div', { class: 'card__header' }, h('h2', { class: 'card__title' }, 'The series'), h('span', { class: 'card__aside' }, 'Share of each episode’s facts known')),
        episodeMap(),
        h('div', { class: 'an-key' }, rampKey('None yet', 'All of them')),
        h('p', { class: 'caption', style: { marginTop: '10px' } }, `Known: answered right at least once. ${plural(D.eps.length, 'episode')}; open one for its page.`)))));
}
