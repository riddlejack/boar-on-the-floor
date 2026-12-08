// The Practice and Puzzles landings: Study Hub's practice landing (web/js/practice.js there): where he stands in a
// few figures, then one row per mode with what it is, how far along he is, and a start button.
import { h, n as fmtN, pct } from '../dom.js';
import * as L from '../logic.js';
import * as store from '../store.js';
import { D } from '../data.js';
import { phead, factPool } from '../play.js';
import { mixPools } from './mixed.js';
import { perfectLists } from './rollcall.js';
import { wallsSolved } from './fours.js';
import { savedRun } from './continuity.js';

const counts = (list) => L.queueCounts(list.map((x) => x.id), store.allItems(), Date.now());
const live = (list) => { const off = store.retiredSet(); return list.filter((x) => !off.has(x.id)); };

function fig(value, label, note) {
  return h('div', { class: 'fig' }, h('span', { class: 'fig__n' }, value), h('span', { class: 'fig__l' }, label), note ? h('span', { class: 'fig__note' }, note) : null);
}
// A mode's row: name and what it is, a figure with a bar (share known), and its start button.
// Under it, how much of it he has played today, on any device.
function area({ href, title, desc, links, num, unit, share, go = 'Start', primary = false, off = false }) {
  const today = store.todayRows(href.replace(/^#\/|\?.*$/g, '')).length;
  return h('div', { class: `area${off ? ' area--off' : ''}` },
    h('div', { class: 'area__main' }, h('div', { class: 'area__t' }, h('a', { href }, title)), h('p', { class: 'area__d' }, desc), links ? h('p', { class: 'area__links' }, links.map(([to, t]) => h('a', { class: 'link', href: to }, t))) : null, today ? h('p', { class: 'area__today' }, `${fmtN(today)} answered today`) : null),
    h('div', { class: 'area__pts' }, h('span', { class: 'plan__num' }, num), h('span', { class: 'plan__unit' }, unit),
      share != null ? h('span', { class: 'stake' }, h('i', { style: { width: `${Math.round(share * 100)}%` } })) : null),
    h('div', { class: 'area__go' }, off ? h('span', { class: 'muted' }, 'No data yet') : h('a', { class: `btn${primary ? ' primary' : ''}`, href }, go)));
}
const dueBit = (c) => (c.due ? [fmtN(c.due), 'due'] : c.unseen ? [fmtN(c.unseen), 'new'] : ['0', 'due']);

export function practiceLanding({ show }) {
  const mp = mixPools();
  const mix = counts([].concat(...store.S().mixKinds.map((k) => mp[k] || [])));
  const cr = counts(factPool());
  const sd = counts(live(D.people).concat(live(D.facts)));
  const ws = counts(live(D.quotes)), bc = counts(live(D.poorly));
  const known = (c) => (c.total ? c.right / c.total : 0);
  show(h('div', { class: 'pg' },
    phead('Practice', 'Questions with typed answers, lists against the clock, and flashcards. Due items come first everywhere.'),
    h('section', { class: 'standing' },
      fig(fmtN(mix.due), 'due now', `across the mix, of ${fmtN(mix.total)}`),
      fig(fmtN(mix.unseen), 'not seen yet'),
      fig(`${perfectLists()} of ${D.lists.length}`, 'lists complete')),
    h('div', { class: 'areas' },
      area({ href: '#/mixed', title: 'Mixed', desc: 'Everything shuffled: facts, lists, lines, people, bad coverage and placement. No lives.', num: dueBit(mix)[0], unit: dueBit(mix)[1], share: known(mix), go: 'Start mixed', primary: true }),
      area({ href: '#/cold-read', title: 'Cold Read', desc: 'One question at a time. Type the answer.', num: dueBit(cr)[0], unit: dueBit(cr)[1], share: known(cr), off: !D.facts.length }),
      area({ href: '#/roll-call', title: 'Roll Call', desc: 'Name everything on a list, against the clock.', links: [['#/roll-call/shuffle', 'Shuffle all of them']], num: `${perfectLists()}`, unit: `of ${D.lists.length} complete`, share: D.lists.length ? perfectLists() / D.lists.length : 0, go: 'Pick a list', off: !D.lists.length }),
      area({ href: '#/sides', title: 'Sides', desc: 'Flashcards for people and facts. Turn the card, say how it went.', num: dueBit(sd)[0], unit: dueBit(sd)[1], share: known(sd), off: !D.people.length && !D.facts.length }),
      area({ href: '#/who-said-it', title: 'Who Said It', desc: 'A line of dialogue. Name the speaker.', num: `${pct(ws.right, ws.total)}%`, unit: `of ${fmtN(ws.total)} known`, share: known(ws), off: !D.quotes.length }),
      area({ href: '#/bad-coverage', title: 'Bad Coverage', desc: 'An episode or a character, explained poorly. Say which.', num: `${pct(bc.right, bc.total)}%`, unit: `of ${fmtN(bc.total)} known`, share: known(bc), off: !D.poorly.length }))));
}

export function puzzlesLanding({ show }) {
  const pl = counts(live(D.beats));
  const cont = store.getKv('best:cont', {}) || {};
  const run = savedRun();
  const sc = L.orderScopes(D.beats);
  show(h('div', { class: 'pg' },
    phead('Puzzles', 'Order, placement and groups: the shape of the show rather than its lines.'),
    h('section', { class: 'standing' },
      fig(`${pct(pl.right, pl.total)}%`, 'of events placed right at least once', `${fmtN(pl.total)} events`),
      fig(`${cont.p || 0} of ${cont.n || 0}`, 'fives put in order'),
      fig(`${wallsSolved()} of ${D.walls.length}`, 'walls solved')),
    h('div', { class: 'areas' },
      area({ href: run ? '#/continuity?resume=1' : '#/continuity', title: 'Continuity', desc: run ? `A run in progress: ${run.label}.` : 'Five events to arrange, or ten, a season or the whole series placed one at a time.',
        num: run ? `${run.line.length - 1}` : `${cont.n || 0}`, unit: run ? `of ${run.n - 1} placed` : 'fives played', share: run ? (run.line.length - 1) / Math.max(1, run.n - 1) : null, go: run ? 'Resume' : 'Start', primary: !!run, off: !(sc.episode || sc.season || sc.series) }),
      area({ href: '#/placement', title: 'Placement', desc: 'A moment from the show. Which episode is it?', num: dueBit(pl)[0], unit: dueBit(pl)[1], share: pl.total ? pl.right / pl.total : 0, off: !D.beats.length }),
      area({ href: '#/fours', title: 'Fours', desc: 'Sixteen tiles, four groups of four. Four mistakes allowed.', num: `${wallsSolved()}`, unit: `of ${D.walls.length} solved`, share: D.walls.length ? wallsSolved() / D.walls.length : 0, go: 'Pick a wall', off: !D.walls.length }))));
}
