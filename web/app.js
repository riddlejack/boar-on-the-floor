// Boar on the Floor: the shell (sidebar on a desk, tab bar on a phone) and the router. The shell is Study Hub's
// (web/app.js there): the same sidebar, sub-links under a section, page frame and phone tab bar.
import { h, fill, icon, brandMark } from './js/dom.js';
import * as store from './js/store.js';
import * as data from './js/data.js';
import { teardown } from './js/play.js';
import { nightToggle } from './js/night.js';
import { today } from './js/pages/today.js';
import { practiceLanding, puzzlesLanding } from './js/pages/landing.js';
import { coldRead, whoSaidIt, badCoverage, placement } from './js/pages/drills.js';
import { mixed } from './js/pages/mixed.js';
import { rollCall } from './js/pages/rollcall.js';
import { sides } from './js/pages/sides.js';
import { continuity } from './js/pages/continuity.js';
import { fours } from './js/pages/fours.js';
import { floor } from './js/pages/floor.js';
import { bible } from './js/pages/bible.js';
import { record } from './js/pages/record.js';
import { settings } from './js/pages/settings.js';
import { feedback } from './js/pages/feedback.js';

const view = document.getElementById('view');

const TABS = [
  ['today', 'Today', '#/', 'today'],
  ['practice', 'Practice', '#/practice', 'practice'],
  ['puzzles', 'Puzzles', '#/puzzles', 'puzzles'],
  ['floor', 'Boar on the Floor', '#/floor', 'floor', 'Floor'],
  ['bible', 'Series Bible', '#/bible', 'bible', 'Bible'],
  ['record', 'Record', '#/record', 'record'],
];
const SUBS = {
  practice: [['mixed', 'Mixed'], ['cold-read', 'Cold Read'], ['roll-call', 'Roll Call'], ['sides', 'Sides'], ['who-said-it', 'Who Said It'], ['bad-coverage', 'Bad Coverage']],
  puzzles: [['continuity', 'Continuity'], ['placement', 'Placement'], ['fours', 'Fours']],
};
const TAB_OF = {};
for (const [tab, subs] of Object.entries(SUBS)) for (const [k] of subs) TAB_OF[k] = tab;

export function route() {
  const [path, query] = location.hash.replace(/^#/, '').split('?');
  return { parts: path.split('/').filter(Boolean).map(decodeURIComponent), params: new URLSearchParams(query || '') };
}

export function go(base, params, { replace = false } = {}) {
  const q = params ? new URLSearchParams(params).toString() : '';
  const hash = `#${base}${q ? `?${q}` : ''}`;
  if (hash === location.hash) return render();
  if (replace) { history.replaceState(null, '', hash); render(); } else location.hash = hash;
}

let shellState = { tab: undefined, sub: undefined };

function drawShell(tab, sub) {
  shellState = { tab, sub };
  document.body.dataset.tab = tab || '';
  const side = document.getElementById('side');
  side.replaceChildren(...[
    h('a', { class: 'brand', href: '#/' }, h('span', { class: 'brand__mark' }, brandMark(26)), 'Boar on the Floor'),
    TABS.map(([key, label, href, ic]) => [
      h('a', { class: `navlink${tab === key ? (sub ? ' navlink--open' : ' navlink--active') : ''}`, href,
        'aria-current': tab === key ? (sub ? 'true' : 'page') : null }, icon(ic), h('span', { class: 'navlink__t' }, label)),
      SUBS[key] ? h('div', { class: 'navsub' }, SUBS[key].map(([k, l]) =>
        h('a', { href: `#/${k}`, class: tab === key && sub === k ? 'on' : '', 'aria-current': tab === key && sub === k ? 'page' : null }, l))) : null,
    ]),
    h('div', { class: 'side__gap' }),
    nightToggle(true),
    h('a', { class: `navlink${tab === 'feedback' ? ' navlink--active' : ''}`, href: '#/feedback', 'aria-current': tab === 'feedback' ? 'page' : null },
      icon('note'), h('span', { class: 'navlink__t' }, 'Feedback')),
    h('a', { class: `navlink${tab === 'settings' ? ' navlink--active' : ''}`, href: '#/settings', 'aria-current': tab === 'settings' ? 'page' : null },
      icon('settings'), h('span', { class: 'navlink__t' }, 'Settings')),
    h('div', { class: 'side__foot', id: 'side-foot' }, saveDot()),
  ].flat(Infinity).filter(Boolean));
  document.getElementById('tabbar').replaceChildren(...TABS.map(([key, label, href, ic, short]) =>
    h('a', { class: `tab${tab === key ? ' tab--active' : ''}`, href, 'aria-current': tab === key ? 'page' : null }, icon(ic, 22), short || label)));
  fill(document.getElementById('topbar'), h('a', { class: 'brand', href: '#/' }, h('span', { class: 'brand__mark' }, brandMark(24)), 'Boar on the Floor'),
    h('div', { class: 'topbar__end' }, h('span', { id: 'top-save' }, saveDot(true)), nightToggle(false),
      h('a', { class: `topbar__icon${tab === 'feedback' ? ' topbar__icon--on' : ''}`, href: '#/feedback', 'aria-label': 'Feedback' }, icon('note', 22)),
      h('a', { class: `topbar__icon${tab === 'settings' ? ' topbar__icon--on' : ''}`, href: '#/settings', 'aria-label': 'Settings' }, icon('settings', 22))));
}

// The save state: a dot and a word, quiet unless something is waiting.
function saveDot(short) {
  const st = store.status();
  const cls = st.state === 'saved' ? '' : st.state === 'saving' ? ' sync--idle' : ' sync--stale';
  const text = short ? (st.state === 'saved' ? '' : st.state === 'saving' ? 'Saving' : 'Not saved yet') : st.text;
  return h('span', { class: `sync${cls}`, title: st.n ? `${st.n} not on the server yet. They are kept here and sent when it answers.` : 'Every answer is on the server.' },
    h('span', { class: 'sync__dot' }), text ? h('span', { class: 'sync__t' }, text) : null);
}
store.onStatus(() => {
  const foot = document.getElementById('side-foot'), top = document.getElementById('top-save');
  if (foot) fill(foot, saveDot());
  if (top) fill(top, saveDot(true));
});

export function show(nodes, { keepScroll = false } = {}) {
  view.replaceChildren(...[nodes].flat(Infinity).filter(Boolean));
  if (!keepScroll) window.scrollTo(0, 0);
}

// Coming back from a list, a wall or an episode to the page it was opened from, he is put where he was on it.
const LISTS = ['roll-call', 'fours', 'bible'];
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const left = {};                 // where each of those pages was left
let at = route();
let leaving = 0;                 // how far down the page on screen is (a hash change may move it before we hear)
addEventListener('scroll', () => { leaving = window.scrollY; }, { passive: true });
function turn() {
  const from = at, y = leaving;
  at = route();
  const a = from.parts, b = at.parts;
  if (a.length === 1 && LISTS.indexOf(a[0]) >= 0 && b[0] === a[0]) left[a[0]] = y;
  const back = a.length > 1 && b.length === 1 && a[0] === b[0] && LISTS.indexOf(b[0]) >= 0;
  if (!back && a[0] !== b[0]) delete left[b[0]];
  return back && left[b[0]] ? left[b[0]] : 0;
}

let ready = false;
let renderToken = 0;
export async function render() {
  if (!ready) return;
  const { parts, params } = route();
  const token = ++renderToken;
  teardown();
  const p0 = parts[0] || '';
  const tab = !p0 ? 'today' : TAB_OF[p0] || p0;
  const sub = TAB_OF[p0] ? p0 : null;
  if (shellState.tab !== tab || shellState.sub !== sub) drawShell(tab, sub);
  const stale = () => token !== renderToken;
  const ctx = { show, go, stale, render };
  try {
    switch (p0) {
      case '': await today(ctx); break;
      case 'practice': await practiceLanding(ctx); break;
      case 'puzzles': await puzzlesLanding(ctx); break;
      case 'mixed': await mixed(ctx); break;
      case 'cold-read': await coldRead(params, ctx); break;
      case 'roll-call': await rollCall(parts[1], ctx); break;
      case 'sides': await sides(ctx); break;
      case 'who-said-it': await whoSaidIt(ctx); break;
      case 'bad-coverage': await badCoverage(ctx); break;
      case 'continuity': await continuity(params, ctx); break;
      case 'placement': await placement(ctx); break;
      case 'fours': await fours(parts[1], ctx); break;
      case 'floor': await floor(ctx); break;
      case 'bible': await bible(parts[1], params, ctx); break;
      case 'record': await record(params, ctx); break;
      case 'settings': await settings(ctx); break;
      case 'feedback': await feedback(ctx); break;
      default: go('/', null, { replace: true });
    }
  } catch (err) {
    console.error(err);
    if (!stale()) show(h('div', { class: 'stack' }, h('header', { class: 'screen-head' }, h('div', {},
      h('h1', { class: 'screen-head__title' }, 'This page did not load'),
      h('p', { class: 'screen-head__sub' }, `${err.message}. Your saved answers are not affected; try again in a moment.`),
      h('p', { style: { marginTop: '18px' } }, h('button', { type: 'button', class: 'btn primary', onclick: () => render() }, 'Try again'))))));
  }
}

async function boot() {
  drawShell(null, null);
  show(h('div', { class: 'stack', 'aria-busy': 'true' }, h('div', { class: 'skeleton', style: { height: '320px' } })));
  try {
    await Promise.all([data.load(), store.boot()]);
  } catch (err) {
    console.error(err);
    show(h('div', { class: 'stack' }, h('header', { class: 'screen-head' }, h('div', {},
      h('h1', { class: 'screen-head__title' }, 'The script did not load'),
      h('p', { class: 'screen-head__sub' }, `data.json could not be read (${err.message}).`),
      h('p', { style: { marginTop: '18px' } }, h('button', { type: 'button', class: 'btn primary', onclick: () => boot() }, 'Try again'))))));
    return;
  }
  ready = true;
  render();
}

// Another device's answers have come in: the pages that show standings are drawn again, where he was, unless he is in
// the middle of something on one. The pages that ask questions see to themselves.
const STANDING = ['', 'practice', 'puzzles', 'record', 'settings'], INDEX = ['roll-call', 'fours', 'bible'];
store.onSync(async () => {
  const { parts } = route(), p0 = parts[0] || '';
  if (!ready || !(STANDING.indexOf(p0) >= 0 || (INDEX.indexOf(p0) >= 0 && !parts[1]))) return;
  const a = document.activeElement;
  if ((a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || document.documentElement.classList.contains('dd-locked')
    || view.querySelector('[aria-expanded="true"], .confirm')) return;
  const y = window.scrollY;
  await render();
  window.scrollTo(0, y);
});

// A new version has been deployed: the next page opened loads it, so every device runs the same one.
window.addEventListener('hashchange', async () => {
  if (store.outdated()) { store.release(); location.reload(); return; }
  const y = turn();
  await render();
  if (y) window.scrollTo(0, y);
});
boot();
