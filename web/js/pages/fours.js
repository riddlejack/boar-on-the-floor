// Fours: sixteen tiles, four groups of four, four mistakes allowed, "One away." Version one's (foursIndex, foursPlay),
// the groups kept easiest first, so a band's colour is its difficulty. The result per wall is kept in kv best:wall:<id> ({ok, m}). A group that is out (solved,
// or shown at the end) opens on a click: its four tiles, each with its episode and the lines it comes from.
import { h, icon, plural } from '../dom.js';
import * as L from '../logic.js';
import * as store from '../store.js';
import { D } from '../data.js';
import { phead, navOf, PUZZLES, empty, dockEnd, itemLines, setKeys, keysHint } from '../play.js';

const result = (w) => store.getKv(`best:wall:${w.id}`, null);
const RUN = (w) => `run:wall:${w.id}`;
const runOf = (w) => L.wallRun(store.getKv(RUN(w), null), w);
export function wallStatus(w) {
  const r = result(w);
  const run = runOf(w);
  if (run && !(r && r.ok)) return `${run.s.length} of 4 found, ${plural(4 - run.m, 'mistake')} left`;
  if (!r) return 'Not tried';
  return r.ok ? `Solved${r.m != null ? `, ${r.m} ${r.m === 1 ? 'mistake' : 'mistakes'}` : ''}` : 'Not solved yet';
}
export const wallsSolved = () => D.walls.filter((w) => (result(w) || {}).ok).length;

export function fours(id, ctx) {
  const live = D.walls.filter((w) => !store.isRetired(w.id));
  if (id) { const w = D.wallRoute[id]; if (w) return play(w, ctx); return ctx.go('/fours', null, { replace: true }); }
  const nav = navOf(PUZZLES, 'fours');
  if (!D.walls.length) return ctx.show(h('div', { class: 'pg pg--one' }, phead('Fours', null, { nav }), empty('No walls in the data.')));
  ctx.show(h('div', { class: 'pg' },
    phead('Fours', 'Sixteen tiles, four groups of four. Four mistakes allowed.', { nav }),
    h('section', { class: 'standing' }, h('div', { class: 'fig' }, h('span', { class: 'fig__n' }, `${wallsSolved()} of ${D.walls.length}`), h('span', { class: 'fig__l' }, 'walls solved'))),
    live.length ? h('div', { class: 'fwalls' }, live.map(wallCard)) : empty('Every wall is retired. Record lists them, with a way to bring them back.')));
}

// A wall as a card: its board in small, the groups found in their colours.
function wallCard(w) {
  const r = result(w), run = runOf(w), solved = !!(r && r.ok);
  const bands = solved ? [0, 1, 2, 3] : run ? run.s : [];
  return h('a', { class: `fwall${solved ? ' fwall--done' : ''}`, href: `#/fours/${w.route}` },
    h('span', { class: 'fwall__board', 'aria-hidden': 'true' }, [0, 1, 2, 3].map((row) => h('span', { class: `fwall__row${bands[row] != null ? ` band--${bands[row]}` : ''}` }, bands[row] != null ? null : [0, 1, 2, 3].map(() => h('i'))))),
    h('span', { class: 'fwall__t' }, `Wall ${D.walls.indexOf(w) + 1}`),
    h('span', { class: `fwall__d${solved ? ' right-text' : ''}` }, wallStatus(w)),
    h('span', { class: 'fwall__go' }, solved ? 'Play again' : run ? 'Resume' : r ? 'Try again' : 'Play', icon('chev', 14)));
}
// The other walls, from one of them.
function wallNav(w) {
  const live = D.walls.filter((x) => !store.isRetired(x.id) || x === w);
  return h('nav', { class: 'wnav', 'aria-label': 'Walls' }, live.map((x) => h('a', { class: `wnav__a${(result(x) || {}).ok ? ' wnav__a--done' : ''}`, href: `#/fours/${x.route}`,
    'aria-current': x === w ? 'page' : null, title: `Wall ${D.walls.indexOf(x) + 1}: ${wallStatus(x).toLowerCase()}` }, String(D.walls.indexOf(x) + 1))));
}

// A long word gets smaller letters on a phone, so it is not broken in two.
const wide = (t) => { const k = Math.max(...t.split(/[\s-]+/).map((x) => x.length)); return k >= 10 ? ' tile--w2' : k >= 8 ? ' tile--w1' : ''; };

function play(w, { show, render }) {
  const nav = navOf(PUZZLES, 'fours');
  const all16 = w.groups.flatMap((g, gi) => g.items.map((t) => ({ t, g: gi })));
  const saved = runOf(w);
  let tiles = saved ? saved.o.map((t) => all16.find((x) => x.t === t)) : L.shuffle(all16);
  const sel = new Set(), solved = saved ? saved.s.slice() : [], tried = new Set(saved ? saved.k : []), trail = saved ? saved.t.slice() : [];
  let mistakes = saved ? saved.m : 0, over = false;
  const save = () => store.setKv(RUN(w), over || !trail.length ? null : { o: tiles.map((x) => x.t), s: solved, m: mistakes, t: trail, k: [...tried] });
  const opened = new Set();      // groups whose lines are showing
  const board = h('div', { class: 'tiles', role: 'group', 'aria-label': 'Tiles' });
  const lives = h('div', { class: 'fours__lives', 'aria-live': 'polite' });
  const hint = h('p', { class: 'q__hint', 'aria-live': 'polite' });
  const submit = h('button', { type: 'button', class: 'btn primary run__go', id: 'fours-submit', disabled: true }, 'Submit');
  const shuffleB = h('button', { type: 'button', class: 'btn', id: 'fours-shuffle' }, icon('shuffle', 16), 'Shuffle');
  const clear = h('button', { type: 'button', class: 'btn ghost', id: 'fours-clear' }, 'Deselect');
  const restart = h('button', { type: 'button', class: 'btn ghost', id: 'fours-restart', hidden: !saved }, 'Start over');
  restart.addEventListener('click', () => { store.setKv(RUN(w), null); render(); });
  const controls = h('div', { class: 'run__actions' }, submit, shuffleB, clear, restart, keysHint('Enter to submit · Esc to deselect'));
  const after = h('div', { class: 'run__explain q__after', hidden: true });
  const [tabs, head] = phead(`Wall ${D.walls.indexOf(w) + 1}`, 'Find four groups of four.', { nav });
  show(h('div', { class: 'pg pg--one' }, tabs,
    D.walls.length > 1 ? h('div', { class: 'crumb crumb--rc' }, h('a', { class: 'link', href: '#/fours' }, 'All walls'), wallNav(w)) : null, head,
    h('div', { class: 'run fours' }, lives, board, hint, controls, after)));
  function paint() {
    const band = (gi, missed) => {
      const g = w.groups[gi], on = opened.has(gi), lines = `band-lines-${gi}`;
      const hasLines = g.src.some((it) => it.ln || it.nt);
      const moreLabel = on ? (hasLines ? 'Hide the lines' : 'Hide') : (hasLines ? 'Show the lines' : 'Show why');
      const b = h('button', { type: 'button', class: `band band--${gi}${missed ? ' band--missed' : ''}${on ? ' band--open' : ''}`, id: `band-${gi}`, 'aria-expanded': String(on), 'aria-controls': on ? lines : null,
        title: on ? 'Hide' : 'Show where each of the four comes from' },
      h('b', {}, g.label), h('span', {}, g.items.join(', ')), h('span', { class: 'band__more' }, moreLabel, icon('chev', 14)));
      b.addEventListener('click', () => { if (on) opened.delete(gi); else opened.add(gi); paint(); document.getElementById(`band-${gi}`)?.focus({ preventScroll: true }); });
      return [b, on ? h('div', { class: 'band__lines', id: lines }, itemLines(g.src, { hint: true, gp: g.gp })) : null];
    };
    const bands = solved.flatMap((gi) => band(gi));
    const missed = over ? w.groups.map((g, gi) => gi).filter((gi) => solved.indexOf(gi) < 0).flatMap((gi) => band(gi, true)) : [];
    const left = over ? [] : tiles.filter((x) => solved.indexOf(x.g) < 0).map((x) => {
      const i = tiles.indexOf(x);
      const b = h('button', { type: 'button', class: `tile${wide(x.t)}`, id: `tile-${i}`, 'aria-pressed': String(sel.has(i)) }, x.t);
      b.addEventListener('click', () => {
        if (sel.has(i)) sel.delete(i); else if (sel.size < 4) sel.add(i);
        hint.textContent = '';
        paint();
        const again = document.getElementById(`tile-${i}`);
        if (again && !window.matchMedia('(hover: none) and (pointer: coarse)').matches) again.focus();
      });
      return b;
    });
    board.replaceChildren(...[...bands, ...missed, ...left].filter(Boolean));
    lives.replaceChildren(h('span', { class: 'fours__l' }, over ? '' : `${4 - mistakes} ${4 - mistakes === 1 ? 'mistake' : 'mistakes'} left`),
      h('span', { class: 'lives' }, [0, 1, 2, 3].map((i) => h('i', { class: i < mistakes ? 'lives__x' : '' }))));
    submit.disabled = sel.size !== 4;
    restart.hidden = !trail.length;
    clear.disabled = !sel.size;
  }
  function send() {
    if (sel.size !== 4 || over) return;
    const picked = [...sel].map((i) => tiles[i]);
    const key = picked.map((x) => x.t).sort().join('|');
    if (tried.has(key)) { hint.textContent = 'Already tried.'; return; }
    tried.add(key);
    trail.push(picked.map((x) => x.g));
    const counts = {};
    picked.forEach((x) => { counts[x.g] = (counts[x.g] || 0) + 1; });
    const best = Math.max(...Object.values(counts));
    if (best === 4) {
      solved.push(picked[0].g);
      sel.clear();
      hint.textContent = '';
      if (solved.length === 4) { end(true); return; }
    } else {
      mistakes++;
      hint.textContent = best === 3 ? 'One away.' : 'No.';
      if (mistakes >= 4) { end(false); return; }
    }
    save();
    paint();
  }
  submit.addEventListener('click', send);
  // Enter submits once four are chosen, even from a tile (Space chooses one); Esc lets them go.
  setKeys((e) => {
    if (over || e.repeat) return;
    if (e.key === 'Enter' && sel.size === 4 && (!/^(A|BUTTON)$/.test(e.target.tagName) || e.target.classList.contains('tile'))) { e.preventDefault(); send(); }
    if (e.key === 'Escape' && sel.size) { e.preventDefault(); sel.clear(); paint(); }
  });
  shuffleB.addEventListener('click', () => { const idx = [...sel].map((i) => tiles[i]); tiles = L.shuffle(tiles); sel.clear(); idx.forEach((x) => sel.add(tiles.indexOf(x))); if (trail.length) save(); paint(); });
  clear.addEventListener('click', () => { sel.clear(); paint(); });
  function end(ok) {
    over = true;
    sel.clear();
    save();
    controls.remove();
    const old = result(w);
    const rec = { ok: ok || !!(old && old.ok), m: ok ? Math.min(mistakes, old && old.ok && old.m != null ? old.m : 9) : (old && old.m != null ? old.m : null) };
    store.setKv(`best:wall:${w.id}`, rec);
    store.record(w.id, ok, { kind: 'wall', mode: 'fours', grade: false });
    paint();
    hint.textContent = '';
    after.hidden = false;
    after.append(h('p', { class: `run__verdict ${ok ? 'run__verdict--r' : 'run__verdict--m'}` }, ok ? `Solved with ${mistakes} ${mistakes === 1 ? 'mistake' : 'mistakes'}.` : 'Out of mistakes.'),
      h('div', { class: 'trail', role: 'img', 'aria-label': `Your guesses: ${trail.map((r) => (new Set(r).size === 1 ? w.groups[r[0]].label : 'a miss')).join(', ')}` },
        trail.map((r) => h('div', { class: 'trail__r' }, r.map((g) => h('i', { class: `band--${g}` }))))),
      h('p', { class: 'trail__k' }, 'Easiest to hardest', w.groups.map((g, gi) => h('i', { class: `band--${gi}` }))),
      ...(w.note ? [h('p', { class: 'q__note' }, w.note)] : []));
    const hasAnyLines = w.groups.some((g) => g.src.some((it) => it.ln || it.nt));
    const all = h('button', { type: 'button', class: 'btn', id: 'fours-lines' }, hasAnyLines ? 'Show every line' : 'Show all explanations');
    all.addEventListener('click', () => {
      const hide = opened.size === 4;
      for (let gi = 0; gi < 4; gi++) { if (hide) opened.delete(gi); else opened.add(gi); }
      all.textContent = hide ? (hasAnyLines ? 'Show every line' : 'Show all explanations') : (hasAnyLines ? 'Hide the lines' : 'Hide explanations');
      paint();
      if (!hide) board.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
    const order = D.walls.filter((x) => x !== w && !store.isRetired(x.id) && !(result(x) || {}).ok), here = D.walls.indexOf(w);
    const nx = ok ? order.find((x) => D.walls.indexOf(x) > here) || order[0] : null;
    const next = nx ? h('a', { href: `#/fours/${nx.route}`, class: 'btn primary run__go', id: 'fours-next' }, `Wall ${D.walls.indexOf(nx) + 1}`) : null;
    const again = h('button', { type: 'button', class: `btn${nx ? '' : ' primary run__go'}`, id: 'fours-again' }, 'Play again');
    again.addEventListener('click', () => render());
    after.append(h('div', { class: 'run__actions' }, next, again, all, D.walls.length > 1 ? h('a', { href: '#/fours', class: 'btn ghost' }, 'All walls') : null,
      keysHint(nx ? 'Enter for the next wall' : 'Enter to play again'), dockEnd(w.id)));
    const at = performance.now();
    setKeys((e) => { if (e.key === 'Enter' && !e.repeat && performance.now() - at > 250 && !/^(BUTTON|A|INPUT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); (next || again).click(); } });
  }
  paint();
}
