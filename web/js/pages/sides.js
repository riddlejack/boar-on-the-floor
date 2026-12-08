// Sides: flashcards for people and facts. Version one's (sides()): turn the card, then Again, Hard or Good; swipe on
// a phone, arrows on a desk; a card marked Again comes back by the return setting. The card is Study Hub's word card.
import { h, segmented, dropdown, chip, filterBar, coarse, n as fmtN } from '../dom.js';
import * as L from '../logic.js';
import * as store from '../store.js';
import { D, CATS, CAT_KEYS, seasonOf } from '../data.js';
import { phead, navOf, PRACTICE, empty, epTag, quoteAndNote, personLines, dockEnd, setKeys, keysHint, runBar, onCleanup, picked, whichSeg, whichToken, whichEmpty } from '../play.js';

export function sides({ show }) {
  const nav = navOf(PRACTICE, 'sides');
  const decks = [];
  if (D.people.length) decks.push(['people', 'People']);
  if (D.facts.length) decks.push(['facts', 'Facts']);
  if (!decks.length) return show(h('div', { class: 'pg pg--one' }, phead('Sides', null, { nav }), empty('No people or facts in the data yet.')));
  let st = store.S();
  let deck = decks.some((x) => x[0] === st.sidesDeck) ? st.sidesDeck : decks[0][0];
  const fb = filterBar({ label: 'Deck' });
  const bar = runBar('Sides', 'sides');
  const stage = h('div', { class: 'sides' });
  show(h('div', { class: 'pg pg--one' }, phead('Sides', 'Flashcards. Turn the card over, then say how it went.', { nav }), fb.el, h('div', { class: 'run' }, bar.el, stage)));
  let queue = [], pos = 0, seen = 0, flipped = false, clueN = 1, cur = null;

  const reset = () => { paintBar(); rebuild(); };
  function paintBar() {
    st = store.S();
    const groups = [{ label: 'Deck', controls: [segmented(decks, deck, (v) => { deck = v; store.setS({ sidesDeck: v }); paintBar(); rebuild(); }, 'Deck')] }];
    if (deck === 'people') {
      groups.push({ label: 'Front', controls: [segmented([['role', 'Role'], ['name', 'Name']], st.sidesFront, (v) => { store.setS({ sidesFront: v }); paintBar(); showCard(); }, 'Front of card')] });
      if (st.sidesFront === 'role') groups.push({ label: 'Clues', controls: [chip('Clues one at a time', st.sidesClues, () => { store.setS({ sidesClues: !st.sidesClues }); paintBar(); showCard(); })] });
    } else {
      groups.push({ label: 'Scope', controls: [
        dropdown({ label: 'Seasons', multi: true, value: st.sidesSeasons.length === 4 ? [] : st.sidesSeasons.map(String), allLabel: 'All',
          options: [1, 2, 3, 4].map((k) => ({ key: String(k), label: `Season ${k}`, swatch: `var(--s${k})` })),
          onChange: (keys) => { store.setS({ sidesSeasons: keys.length ? keys.map(Number).sort() : [1, 2, 3, 4] }); paintBar(); rebuild(); } }),
        dropdown({ label: 'Category', value: st.sidesCat, allLabel: 'All',
          options: CAT_KEYS.filter((k) => D.facts.some((f) => f.cat === k)).map((k) => ({ key: k, label: CATS[k] })),
          onChange: (k) => { store.setS({ sidesCat: k }); paintBar(); rebuild(); } }),
      ] });
    }
    groups.push(whichSeg('sides', reset));
    fb.set({ groups, active: [
      deck !== 'people' ? { label: 'Facts', remove: () => { deck = 'people'; store.setS({ sidesDeck: deck }); reset(); } } : null,
      deck === 'people' && st.sidesFront === 'name' ? { label: 'Name first', remove: () => { store.setS({ sidesFront: 'role' }); paintBar(); showCard(); } } : null,
      deck === 'facts' && st.sidesSeasons.length < 4 ? { label: st.sidesSeasons.map((k) => `S${k}`).join(', '), remove: () => { store.setS({ sidesSeasons: [1, 2, 3, 4] }); reset(); } } : null,
      deck === 'facts' && st.sidesCat ? { label: CATS[st.sidesCat], remove: () => { store.setS({ sidesCat: '' }); reset(); } } : null,
      whichToken('sides', reset)] });
  }
  function ids() {
    st = store.S();
    const off = store.retiredSet();
    if (deck === 'people') return picked('sides', D.people.filter((p) => !off.has(p.id) && !p.pair)).map((p) => p.id);
    return picked('sides', D.facts.filter((f) => !off.has(f.id) && L.tierOk(f, st.bench) && st.sidesSeasons.indexOf(seasonOf(f.ep)) >= 0 && (!st.sidesCat || f.cat === st.sidesCat))).map((f) => f.id);
  }
  function paintCount() {
    const c = L.queueCounts(ids(), store.allItems(), Date.now());
    bar.count(`${fmtN(c.total)} ${c.total === 1 ? 'card' : 'cards'} · ${fmtN(c.due)} due · ${fmtN(c.unseen)} new${seen ? ` · ${seen} turned` : ''}`);
  }
  const pending = new Set();   // cards marked Again that are on their way back
  function rebuild() { queue = L.buildQueue(ids(), store.allItems(), Date.now(), Math.random, store.S().returns); pos = 0; pending.clear(); paintCount(); showCard(); }
  function showCard() {
    flipped = false;
    clueN = 1;
    if (!queue.length) { cur = null; stage.replaceChildren(whichEmpty('sides', 'No cards match.', reset)); return; }
    if (pos >= queue.length) { queue = L.buildQueue(ids(), store.allItems(), Date.now(), Math.random, store.S().returns); pos = 0; pending.clear(); }
    while (pos < queue.length && store.isRetired(queue[pos])) pos++;
    if (pos >= queue.length) { cur = null; stage.replaceChildren(whichEmpty('sides', 'No cards match.', reset)); return; }
    cur = queue[pos];
    paint();
  }
  const label = (t) => h('span', { class: 'run__l' }, t);
  function faces() {
    st = store.S();
    if (deck === 'people') {
      const p = D.person[cur];
      const eps = p.eps.length ? h('p', { class: 'q__eps' }, p.eps.map((e) => epTag(e, true))) : null;
      const useClues = st.sidesFront === 'role' && st.sidesClues && p.clues.length;
      if (st.sidesFront === 'name') {
        return {
          front: [label('Name'), h('p', { class: 'wcard__word' }, p.name)],
          back: [label(p.kind === 'mentioned' ? 'Role · mentioned, never seen' : 'Role'), h('p', { class: 'wcard__word wcard__word--small' }, p.name), h('p', { class: 'wcard__def' }, p.role), eps, ...personLines(p)],
        };
      }
      const front = useClues
        ? [label(`Clue ${clueN} of ${p.clues.length}`), p.clues.slice(0, clueN).map((c) => h('p', { class: 'wcard__def' }, c))]
        : [label(p.kind === 'mentioned' ? 'Role · mentioned, never seen' : 'Role'), h('p', { class: 'wcard__def' }, p.role)];
      return {
        front,
        back: [label('Name'), h('p', { class: 'wcard__word' }, p.name),
          p.alt.length ? h('p', { class: 'q__alts' }, `Also: ${p.alt.join(', ')}`) : null,
          h('p', { class: 'wcard__def' }, p.role), eps, ...personLines(p)],
      };
    }
    const f = D.fact[cur];
    return {
      front: [h('div', { class: 'q__head' }, h('span', { class: 'q__kind' }, [CATS[f.cat] || f.cat, f.scene].filter(Boolean).join(' · ')), epTag(f.ep)),
        h('p', { class: 'wcard__def' }, L.questionText(f, st.reg))],
      back: [h('div', { class: 'q__head' }, label(f.answers.length > 1 ? 'Answers' : 'Answer'), epTag(f.ep, true)),
        f.answers.map((a) => h('p', { class: 'wcard__word wcard__word--small' }, a.a)), h('p', { class: 'wcard__def wcard__def--q' }, L.questionText(f, st.reg)), ...quoteAndNote(f)],
    };
  }
  function paint() {
    const fc = faces();
    const card = h('div', { class: `wcard sides__card${flipped ? ' sides__card--back' : ''}`, id: 'sides-card', role: 'button', tabindex: '0',
      'aria-label': flipped ? 'Card, back. Tap to see the front.' : 'Card, front. Tap to turn over.' }, flipped ? fc.back : fc.front);
    let sx = 0, sy = 0, down = false;
    card.addEventListener('pointerdown', (e) => { if (e.target.closest('a,button,.scriptq__go')) return; down = true; sx = e.clientX; sy = e.clientY; });
    card.addEventListener('pointerup', (e) => {
      if (!down) return;
      down = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (flipped && Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) { grade(dx < 0 ? 'again' : 'good'); return; }
      if (Math.abs(dx) < 12 && Math.abs(dy) < 12) flip();
    });
    card.addEventListener('pointercancel', () => { down = false; });
    const controls = h('div', { class: 'run__actions' });
    if (!flipped) {
      const turn = h('button', { type: 'button', class: 'btn primary run__go', id: 'sides-flip' }, 'Turn over');
      turn.addEventListener('click', flip);
      controls.append(turn);
      const p = deck === 'people' ? D.person[cur] : null;
      if (p && store.S().sidesFront === 'role' && store.S().sidesClues && clueN < p.clues.length) {
        const more = h('button', { type: 'button', class: 'btn ghost', id: 'sides-more' }, 'Another clue');
        more.addEventListener('click', () => { clueN++; paint(); });
        controls.append(more);
      }
      const k = keysHint('Space to turn');
      if (k) controls.append(k);
    } else {
      const mk = (how, text, cls) => { const b = h('button', { type: 'button', class: `btn ${cls}`, id: `sides-${how}` }, text); b.addEventListener('click', () => grade(how)); return b; };
      controls.append(mk('again', 'Again', ''), mk('hard', 'Hard', ''), mk('good', 'Good', 'primary run__go'),
        h('span', { class: 'keys' }, coarse() ? 'Or swipe the card: left for again, right for good.' : '← again · ↓ hard · → good'),
        dockEnd(cur));
    }
    stage.replaceChildren(card, controls);
    if (!coarse() && document.activeElement !== card) card.focus({ preventScroll: true });
  }
  function flip() { if (!cur) return; flipped = !flipped; paint(); }
  function grade(how) {
    if (!cur || !flipped) return;
    const res = { right: how !== 'again', near: false };
    store.record(cur, res.right, { kind: deck === 'people' ? 'person' : 'fact', mode: 'sides', how: how === 'hard' ? 'hard' : null, reg: deck === 'facts' ? L.registerUsed(D.fact[cur], store.S().reg) : undefined });
    store.release();
    bar.add(res);
    seen++;
    pos++;
    pending.delete(cur);
    if (how === 'again' && queue.length - pos > 1 && queue.indexOf(cur, pos) < 0) {
      const k = queue.length;
      queue = L.insertReturn(queue, pos, cur, store.S().returns, Math.random, pending);
      if (queue.length > k) pending.add(cur);
    }
    paintCount();
    showCard();
  }
  setKeys((e) => {
    if (!cur) return;
    const t = e.target && e.target.tagName;
    if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || t === 'BUTTON' || t === 'A') return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); return; }
    if (!flipped) { if (e.key === 'ArrowUp') { e.preventDefault(); flip(); } return; }
    const map = { ArrowLeft: 'again', 1: 'again', ArrowDown: 'hard', 2: 'hard', ArrowRight: 'good', 3: 'good' };
    if (map[e.key]) { e.preventDefault(); grade(map[e.key]); }
  });
  onCleanup(store.onSync(({ items }) => {
    if (!items.size) return;
    const swap = cur && !flipped && items.has(cur) && (store.item(cur) || {}).n;
    queue = L.dropElsewhere(queue, cur && !swap ? pos + 1 : pos, items, store.allItems(), Date.now(), store.S().returns, Math.random, pending);
    paintCount();
    if (swap) showCard();
  }));
  paintBar();
  rebuild();
}
