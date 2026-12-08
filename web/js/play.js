// How a question is played: the pieces every mode shares. Ported from version one (site/index.html, sections 10 and
// 11: entry, the episode grid, placeStep, settle, playLoop and the runners), laid out the way Study Hub lays out a
// question (web/js/practice/question.js): the prompt, a field and a primary button, then the verdict, the answer and
// what explains it, and a row of actions with Next first. The rules are version one's; what is new here:
//   - the script quote under a fact's answer, then the note (change 1)
//   - a quiet Retire control once an item is revealed (change 2)
//   - Esc gives up from anywhere on the page while a question is open (change 3)
//   - the in-session return rule and the review load (change 6) come from the settings
import { h, icon, segmented, dropdown, chip, filterBar, coarse, n as fmtN, fill } from './dom.js';
import * as L from './logic.js';
import * as store from './store.js';
import { D, CATS, CAT_KEYS, seasonOf, epShort, epLong, word, cap } from './data.js';
import { opens } from './tx.js';

/* ---------- page-wide keys and cleanup ---------- */

let keyHandler = null;
let cleanups = [];
let openQ = null;        // the question on screen: { giveUp() }. Esc anywhere calls it.
export const onCleanup = (f) => cleanups.push(f);
export const setKeys = (f) => { keyHandler = f; };

// The router calls this before it draws a page.
export function teardown() {
  for (const f of cleanups.splice(0)) { try { f(); } catch { /* the page is going anyway */ } }
  keyHandler = null;
  openQ = null;
  store.release();
}

const inField = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented) return;
  // A dropdown or sheet that is open owns Escape.
  if (e.key === 'Escape' && openQ && !document.documentElement.classList.contains('dd-locked') && !document.querySelector('.dd__pop')) {
    e.preventDefault();
    const q = openQ;
    openQ = null;
    q.giveUp();
    return;
  }
  // A dialog or an open dropdown owns the keyboard: Enter must not move the page on behind it.
  if (keyHandler && !document.documentElement.classList.contains('dd-locked')) keyHandler(e);
});
function setOpen(giveUp) { const q = { giveUp }; openQ = q; return () => { if (openQ === q) openQ = null; }; }

/* ---------- small pieces ---------- */

export const sdot = (sn) => h('span', { class: 'sdot', 'data-s': sn || null, 'aria-hidden': 'true' });
export function epTag(id, link) {
  return h(link ? 'a' : 'span', { class: 'eptag', 'data-s': id ? seasonOf(id) : null, href: link && D.ep[id] ? `#/bible/${id}` : null,
    title: id && D.ep[id] ? epLong(id) : null }, epShort(id));
}
export function epLine(id) {
  if (!D.ep[id]) return null;
  return h('p', { class: 'q__ep' }, epTag(id, true), h('span', {}, epLong(id).replace(/^Season \d+, episode \d+:? ?/, '') || ''));
}
export const empty = (msg, more) => h('div', { class: 'empty' }, h('p', {}, msg), more || null);
export const keysHint = (text) => (coarse() ? null : h('span', { class: 'keys' }, text));

// The head of a play page: Study Hub's .phead, with the section's other modes as text tabs on a phone (.pnav).
export function phead(title, sub, { nav, tools } = {}) {
  return [
    nav ? h('nav', { class: 'pnav', 'aria-label': nav.label }, nav.items.map(([href, label, on]) =>
      h('a', { class: 'pnav__a', href, 'aria-current': on ? 'page' : null }, label))) : null,
    h('header', { class: 'phead' }, h('div', { class: 'phead__row' },
      h('div', { class: 'phead__text' }, h('h1', { class: 'phead__title' }, title), sub ? h('p', { class: 'phead__sub' }, sub) : null),
      tools ? h('div', { class: 'phead__tools' }, tools) : null)),
  ];
}

export const PRACTICE = [['#/mixed', 'Mixed', 'mixed'], ['#/cold-read', 'Cold Read', 'cold-read'], ['#/roll-call', 'Roll Call', 'roll-call'],
  ['#/sides', 'Sides', 'sides'], ['#/who-said-it', 'Who Said It', 'who-said-it'], ['#/bad-coverage', 'Bad Coverage', 'bad-coverage']];
export const PUZZLES = [['#/continuity', 'Continuity', 'continuity'], ['#/placement', 'Placement', 'placement'], ['#/fours', 'Fours', 'fours']];
export const navOf = (group, key) => ({ label: group === PRACTICE ? 'Practice' : 'Puzzles', items: group.map(([href, label, k]) => [href, label, k === key]) });

/* ---------- answer slots and the verdict ---------- */

function slot(label) { return h('span', { class: 'slot', 'aria-label': label || 'Hidden answer' }, h('span', { class: 'slot__t' })); }
function openSlot(el, text, cls) {
  el.querySelector('.slot__t').textContent = text;
  el.classList.add('slot--open');
  el.classList.remove('slot--r', 'slot--m');
  if (cls) el.classList.add(cls);
  el.removeAttribute('aria-label');
}

// "Right." / "Wrong." with what he typed. flip(r) when the verdict is overturned.
function verdictLine(after, { right, typed, text }) {
  const v = h('span', {}, text || (typed == null ? 'Not answered.' : right ? 'Right.' : 'Wrong.'));
  const p = h('p', { class: `run__verdict ${right ? 'run__verdict--r' : 'run__verdict--m'}` }, v,
    typed ? h('span', { class: 'run__key' }, ` You typed “${typed}”.`) : null);
  after.append(p);
  return {
    flip(r) {
      v.textContent = r ? 'Marked right.' : 'Marked wrong.';
      p.className = `run__verdict ${r ? 'run__verdict--r' : 'run__verdict--m'}`;
    },
  };
}

// What the answer rests on: the lines of the episode as aired (its captions, which name no speakers), then the note.
// x.quote is the sentence a fact, list or person comes from; x.sc = [before, the line, after] for a line of dialogue.
export function scriptBlock(x) {
  if (!x) return null;
  const ep = x.qep || x.ep;
  const cap_ = (can) => h('figcaption', { class: 'run__l' }, x.qep && D.ep[x.qep] ? `As aired · ${epShort(x.qep)}` : 'As aired',
    can ? h('span', { class: 'scriptq__hint' }, coarse() ? 'tap for the whole episode' : 'click for the whole episode') : null);
  if (Array.isArray(x.sc) && x.sc[1]) {
    const r = x.scr;
    return h('figure', { class: 'scriptq' }, cap_(!!r),
      opens(h('blockquote', {}, x.sc[0] || '', h('mark', { class: 'scriptq__hit' }, x.sc[1]), x.sc[2] || ''), ep, r && { from: r[0], to: r[1], hitFrom: r[2], hitTo: r[3] }));
  }
  if (!x.quote) return null;
  return h('figure', { class: 'scriptq' }, cap_(!!x.qr), opens(h('blockquote', {}, x.quote), ep, x.qr && { from: x.qr[0], to: x.qr[1] }));
}
// The passages an item rests on (an event, a Bad Coverage line, a clue), each with its episode, the words that carry it
// marked. Each opens its episode there. o.bare: just the passages, no heading (inside a row that has one).
export function srcBlock(src, o = {}) {
  if (!src || !src.length) return null;
  const can = src.some((p) => p.lr || p.r), tags = o.ep || src.some((p) => p.ep !== src[0].ep);
  return h('figure', { class: `scriptq${o.bare ? ' scriptq--bare' : ''}` },
    o.bare ? null : h('figcaption', { class: 'run__l' }, 'As aired', can ? h('span', { class: 'scriptq__hint' }, coarse() ? 'tap for the whole episode' : 'click for the whole episode') : null),
    src.map((p, i) => [(tags && (!i || src[i - 1].ep !== p.ep)) || p.silent ? h('p', { class: 'scriptq__ep' }, tags && D.ep[p.ep] ? epTag(p.ep, true) : null, p.silent ? h('span', { class: 'scriptq__hint' }, 'The moment has no words; these are the lines around it.') : null) : null,
      p.r ? stretchEl(p) : opens(h('blockquote', {}, p.t[0], h('mark', { class: 'scriptq__hit' }, p.t[1]), p.t[2]), p.ep, p.lr && { from: p.lr[0], to: p.lr[1], hitFrom: p.hr ? p.hr[0] : null, hitTo: p.hr ? p.hr[1] : null })]));
}
// A stretch of script that several answers come from, each one's words marked; with filled, as found or missed.
function stretchEl(p, cls = '', filled = null) {
  return opens(h('blockquote', { class: cls }, p.t.map((g) => (g.of.length
    ? h('mark', { class: `scriptq__hit${filled && !g.of.some((i) => filled[i]) ? ' scriptq__hit--m' : ''}` }, g.s) : g.s))), p.ep,
  p.r && { from: p.r[0], to: p.r[1], hitFrom: p.h ? p.h[0] : null, hitTo: p.h ? p.h[1] : null });
}
// A person: where the name is first heard, then each clue with the lines that bear it out. Clues from the same stretch
// of script share it (cg), and so does the name if it is in there too (qin).
export function personLines(p) {
  const rows = p.cg.length ? p.cg.map((g) => ({ c: g.i.map((i) => p.clues[i]), src: g.p })) : p.clues.map((c, i) => ({ c: [c], src: p.csrc[i] || [] })).filter((x) => x.src.length);
  return [p.qin ? null : scriptBlock(p) || srcBlock(p.src, { ep: true }),
    rows.length ? h('figure', { class: 'scriptq scriptq--items' }, h('figcaption', { class: 'run__l' }, 'The clues, as aired', h('span', { class: 'scriptq__hint' }, coarse() ? 'tap for the whole episode' : 'click for the whole episode')),
      h('div', { class: 'ilines' }, rows.map((x) => h('div', { class: 'iline' }, h('div', { class: 'iline__cs' }, x.c.map((c) => h('p', { class: 'iline__c' }, c))), srcBlock(x.src, { bare: true, ep: true }))))) : null].filter(Boolean);
}
// Everything an item rests on, whatever its kind: the same lines its answer shows. For pages that list items (the
// Bible, Record, Feedback). o.answer: say the answer too.
export function evidence(id, o = {}) {
  const hit = D.any[id];
  if (!hit) return [];
  const { kind, x } = hit;
  const ans = (t) => (o.answer && t ? h('p', { class: 'ev__a' }, t) : null);
  const bits = {
    fact: () => [ans(x.answers.map((a) => a.a).join(', ')), ...quoteAndNote(x)],
    quote: () => [ans(x.by), scriptBlock(x)],
    person: () => [ans(x.role), ...personLines(x)],
    list: () => listAfter(x),
    beat: () => [srcBlock(x.src)],
    poorly: () => [ans(x.who ? x.who.a : epLong(x.ep)), o.answer && x.why ? h('p', { class: 'q__note' }, x.why) : null, srcBlock(x.src, { ep: !!x.who })],
    wall: () => x.groups.map((g) => [h('p', { class: 'run__l' }, g.label), itemLines(g.src, { bare: true, gp: g.gp })]),
  }[kind];
  return bits ? bits().flat().filter(Boolean) : [];
}
// A "Lines" button and the box it opens and shuts, for rows in a list. make() is called the first time.
export function linesToggle(make, { label = 'Lines', open = false } = {}) {
  const box = h('div', { class: 'lbox', hidden: true });
  const btn = h('button', { type: 'button', class: 'btn ghost small lbtn', 'aria-expanded': 'false' }, label);
  let made = false;
  const set = (on) => {
    if (on && !made) { made = true; box.append(...make().flat().filter(Boolean)); if (!box.childNodes.length) box.append(h('p', { class: 'iline__t iline__t--none' }, 'No lines for this one.')); }
    box.hidden = !on;
    btn.setAttribute('aria-expanded', String(on));
    btn.classList.toggle('lbtn--on', on);
  };
  btn.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); set(box.hidden); });
  if (open) set(true);
  return { btn, box, set };
}
// A note that only states what a list counts and leaves out is set quieter than one about the show.
const noteEl = (t) => (t ? h('p', { class: /^Scope:/.test(t) ? 'q__meta q__scope' : 'q__note' }, t.replace(/^Scope:\s*/, 'What counts: ')) : null);

// One answer's line with the answer marked in it, if it is there word for word.
function markedLine(ln, forms) {
  const low = ln.toLowerCase();
  for (const f of forms) {
    const k = f ? low.indexOf(f.toLowerCase()) : -1;
    if (k >= 0) return [ln.slice(0, k), h('mark', { class: 'scriptq__hit' }, ln.slice(k, k + f.length)), ln.slice(k + f.length)];
  }
  return [ln];
}
const forms = (it) => (it.at ? [it.at] : []).concat([it.a], it.alt, [it.a].concat(it.alt).map((x) => x.replace(/^(a|an|the) /i, '')));

// Every answer of a list (or every part of an answer) with the line it is said in and, across the series, its episode.
// o.filled: which were found (green and red, as the slots are). o.only: just the items that carry a line. o.ep: the
// episode of an item that names none (a list or fact of one episode). Each line opens its episode at that point.
// o.bare: no heading. o.gp: the stretches of script that several of them share, each shown once with those answers.
export function itemLines(items, o = {}) {
  const rows = items.map((it, i) => ({ it, i })).filter((r) => (o.only ? r.it.ln : true));
  const hasLines = rows.some((r) => r.it.ln || r.it.nt);
  const hasWhy = rows.some((r) => r.it.w);
  if (!hasLines && !hasWhy) return null;
  const can = rows.some((r) => r.it.lr && (r.it.ep || o.ep));
  const name = (it, i, tag) => h('div', { class: `iline__a${o.filled ? (o.filled[i] ? ' iline__a--r' : ' iline__a--m') : ''}` },
    h('span', {}, it.a), tag && it.ep && D.ep[it.ep] ? epTag(it.ep, true) : null, it.w ? h('p', { class: 'iline__w' }, it.w) : null);
  return h('figure', { class: 'scriptq scriptq--items' }, o.only || o.bare ? null : h('figcaption', { class: 'run__l' }, hasLines ? 'As aired' : 'Why these four',
    can ? h('span', { class: 'scriptq__hint' }, coarse() ? 'tap a line for the whole episode' : 'click a line for the whole episode') : null),
    h('div', { class: 'ilines' }, rows.map(({ it, i }) => {
      const g = (o.gp || []).find((x) => x.i.indexOf(i) >= 0);
      if (g && g.i[0] !== i) return null;             // shown with the first of them
      if (g) return h('div', { class: 'iline' }, h('div', { class: `iline__as${it.w ? ' iline__as--why' : g.i.length > 6 ? ' iline__as--many' : ''}` }, g.i.map((k) => name(items[k], k, k === i))), stretchEl(g, `iline__t iline__t--shared${it.t ? ' iline__t--scene' : ''}`, o.filled));
      return h('div', { class: 'iline' }, name(it, i, true), it.t ? opens(h('blockquote', { class: 'iline__t iline__t--scene' }, it.t[0], h('mark', { class: 'scriptq__hit' }, it.t[1]), it.t[2]), it.ep || o.ep, it.tr && { from: it.tr[0], to: it.tr[1], hitFrom: it.tr[2], hitTo: it.tr[3] })
        : it.ln ? opens(h('blockquote', { class: 'iline__t' }, markedLine(it.ln, forms(it))), it.ep || o.ep, it.lr && { from: it.lr[0], to: it.lr[1] })
          : hasLines ? h('p', { class: 'iline__t iline__t--none' }, it.nt || 'No single line.') : null);
    })));
}
// A list once it is over: each answer's line, or failing that the one line the list rests on; then the note.
export function listAfter(l, filled) {
  return [itemLines(l.items, { filled, ep: l.ep, gp: l.gp }) || scriptBlock(l), noteEl(l.note)].filter(Boolean);
}
// A fact: the lines it rests on, a line for any part of the answer those do not contain, then the note.
export function quoteAndNote(f) {
  return [scriptBlock(f), f.answers ? itemLines(f.answers, { only: true, ep: f.ep }) : null, noteEl(f.note)];
}

/* ---------- a note on a card (the Feedback page keeps the log; scripts/notes.py reads it) ---------- */

// What the card said, kept with the note so it still reads after the content changes.
export function snapOf(id) {
  const hit = D.any[id] || (D.poor[id] ? { kind: 'poorly', x: D.poor[id] } : D.wall[id] ? { kind: 'wall', x: D.wall[id] } : null);
  if (!hit) return { kind: 'unknown', label: String(id) };
  const { kind, x } = hit;
  const label = {
    fact: () => `${x.plain} → ${x.answers.map((a) => a.a).join(' / ')}`,
    quote: () => `“${x.q}” — ${x.by}`,
    person: () => `${x.name}: ${x.role}`,
    list: () => `${x.title}: ${x.prompt}`,
    beat: () => x.t,
    poorly: () => `${x.text} → ${x.who ? x.who.a : epShort(x.ep)}`,
    wall: () => x.groups.map((g) => g.label).join(' | '),
  }[kind]();
  return { kind, ep: x.ep || (x.eps && x.eps[0]) || null, label: label.slice(0, 500) };
}

const noteDay = (ms) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
export function noteRow(n, { onChange, withCard } = {}) {
  const del = h('button', { type: 'button', class: 'btn ghost small' }, 'Delete');
  del.addEventListener('click', async () => { del.disabled = true; try { await store.updateNote(n, { delete: true }); if (onChange) onChange(); } catch { del.disabled = false; } });
  const lt = withCard && n.item && D.any[n.item] ? linesToggle(() => evidence(n.item)) : null;
  const card = withCard && n.item ? [h('div', { class: 'note__card' },
    n.snap && n.snap.ep && D.ep[n.snap.ep] ? epTag(n.snap.ep, true) : null, h('span', {}, (n.snap && n.snap.label) || n.item), lt ? lt.btn : null), lt ? lt.box : null] : null;
  return h('div', { class: `note${n.status === 'done' ? ' note--done' : ''}` },
    h('div', { class: 'note__meta' }, h('span', {}, noteDay(n.at)), h('span', { class: 'note__st' }, n.status === 'done' ? 'Done' : n.n ? 'Open' : 'Not sent yet'),
      withCard && !n.item ? h('span', {}, 'General') : null, h('span', { class: 'note__end' }, del)),
    card, h('p', { class: 'note__t' }, n.text), n.reply ? h('p', { class: 'note__reply' }, h('span', { class: 'run__l' }, 'What was done'), n.reply) : null);
}

// "Note" on a revealed card: opens a box under the actions row with the notes already on it and a field for a new one.
export function noteButton(id) {
  document.querySelectorAll('.notebox').forEach((x) => { if (x.dataset.id !== id) x.remove(); });
  const b = h('button', { type: 'button', class: 'btn ghost small retire', 'data-note': id });
  const paint = () => { const k = store.notesFor(id).length; fill(b, k ? `Note · ${k}` : 'Note'); b.title = 'Write what should change about this card. It goes in the log on the Feedback page.'; };
  paint();
  b.addEventListener('click', () => {
    const open = document.querySelector('.notebox');
    if (open && open.dataset.id === id) { open.remove(); return; }
    if (open) open.remove();
    const list = h('div', { class: 'notebox__list' });
    const ta = h('textarea', { class: 'notebox__ta', rows: '3', 'aria-label': 'Your note on this card', placeholder: 'What should change about this card' });
    const save = h('button', { type: 'button', class: 'btn primary small' }, 'Save note');
    const close = h('button', { type: 'button', class: 'btn ghost small' }, 'Close');
    const msg = h('span', { class: 'q__hint', 'aria-live': 'polite' });
    const box = h('div', { class: 'notebox', 'data-id': id }, list, ta, h('div', { class: 'notebox__row' }, save, close, msg, keysHint('Ctrl or ⌘ + Enter to save')));
    const paintList = () => { list.replaceChildren(...store.notesFor(id).map((n) => noteRow(n, { onChange: () => { paintList(); paint(); } }))); };
    const doSave = () => {
      if (!ta.value.trim()) { ta.focus(); return; }
      store.addNote({ item: id, text: ta.value, snap: snapOf(id) });
      ta.value = '';
      msg.textContent = 'Saved to the log.';
      paintList(); paint();
    };
    save.addEventListener('click', doSave);
    close.addEventListener('click', () => box.remove());
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); doSave(); }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); box.remove(); b.focus(); }
    });
    paintList();
    (b.closest('.run__actions') || b.parentElement).after(box);
    ta.focus();
  });
  return b;
}
// The quiet end of an actions row: Note, then Retire.
export const dockEnd = (id) => h('span', { class: 'q__dock-end' }, noteButton(id), retireButton(id));

/* ---------- Retire (change 2) ---------- */

// A quiet control: "Retire" takes the item out of every mode; "Undo" puts it back.
export function retireButton(id, label = 'Retire') {
  const b = h('button', { type: 'button', class: 'btn ghost small retire', 'data-retire': id });
  const paint = () => {
    const off = store.isRetired(id);
    fill(b, off ? 'Retired. Undo' : label);
    b.title = off ? 'Bring it back into play' : 'Never show this again, in any mode. Record keeps a list to restore from.';
  };
  b.addEventListener('click', () => { if (store.isRetired(id)) store.restore(id); else store.retire(id); paint(); });
  paint();
  return b;
}

/* ---------- typed entry ---------- */

// Input + primary button + a quiet "give up". Enter submits; Esc (anywhere on the page) gives up.
export function entry(area, o) {
  const input = h('input', { type: 'text', class: 'pq__input q__input', id: o.id, autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off',
    spellcheck: 'false', enterkeyhint: 'go', 'aria-label': o.label, placeholder: o.placeholder || '' });
  const go = h('button', { type: 'button', class: 'btn primary', id: `${o.id}-go` }, o.submitText || 'Answer');
  const hint = h('p', { class: 'q__hint', 'aria-live': 'polite' });
  const give = h('button', { type: 'button', class: 'btn ghost', id: `${o.id}-giveup` }, o.giveUpText || 'Don’t know');
  const extra = h('div', { class: 'q__extra' });
  const row = h('div', { class: 'q__entry' }, input, go, give, keysHint(o.keys || 'Enter to answer · Esc to give up'));
  area.append(row, hint, extra);
  let off = false;
  const giveUp = () => { if (!off) o.onGiveUp(); };
  const close = setOpen(giveUp);
  const submit = () => { if (off) return; const v = input.value.trim(); if (!v) { input.focus(); return; } o.onSubmit(v); };
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter') { e.preventDefault(); submit(); }
  });
  input.addEventListener('input', () => { hint.textContent = ''; if (o.onInput && !off) o.onInput(input.value); });
  go.addEventListener('click', submit);
  give.addEventListener('click', giveUp);
  return {
    input, hint, extra,
    disable() { off = true; close(); input.disabled = true; input.blur(); row.remove(); hint.textContent = ''; },
  };
}

/* ---------- the settings strip: register, seasons, depth, categories (Cold Read, Mixed, the gauntlet) ---------- */

const REGS = [['plain', 'Plain'], ['oblique', 'Oblique'], ['cryptic', 'Cryptic']];
export function factPool(st = store.S()) {
  const off = store.retiredSet();
  return D.facts.filter((f) => !off.has(f.id) && L.tierOk(f, st.bench) && st.seasons.indexOf(seasonOf(f.ep)) >= 0
    && f.niche >= st.depth && (!st.cats.length || st.cats.indexOf(f.cat) >= 0));
}
export function settingsStrip(onChange, { note, count, which: mode, ep } = {}) {
  const bar = filterBar({ label: 'Question settings' });
  const changed = (patch) => { store.setS(patch); paint(); onChange(store.S()); };
  function paint() {
    const st = store.S();
    const seasons = dropdown({ label: 'Seasons', multi: true, value: st.seasons.length === 4 ? [] : st.seasons.map(String), allLabel: 'All',
      options: [1, 2, 3, 4].map((k) => ({ key: String(k), label: `Season ${k}`, swatch: `var(--s${k})` })),
      onChange: (keys) => changed({ seasons: keys.length ? keys.map(Number).sort() : [1, 2, 3, 4] }) });
    const depth = dropdown({ label: 'Depth', value: String(st.depth),
      options: [1, 2, 3, 4, 5].map((k) => ({ key: String(k), label: k === 1 ? 'Any' : `${k} and up`, note: k === 1 ? 'From well known' : k === 5 ? 'Freeze-frame details only' : null })),
      onChange: (k) => changed({ depth: +k || 1 }) });
    const cats = dropdown({ label: 'Categories', multi: true, value: st.cats, allLabel: 'All',
      options: CAT_KEYS.filter((k) => D.facts.some((f) => f.cat === k)).map((k) => ({ key: k, label: CATS[k] })),
      onChange: (keys) => changed({ cats: keys.length === CAT_KEYS.length ? [] : keys }) });
    const active = [
      ep || null,
      mode ? whichToken(mode, () => { paint(); onChange(store.S()); }) : null,
      ep ? null : st.seasons.length < 4 ? { label: st.seasons.map((k) => `S${k}`).join(', '), remove: () => changed({ seasons: [1, 2, 3, 4] }) } : null,
      !ep && st.depth > 1 ? { label: `Depth ${st.depth}+`, remove: () => changed({ depth: 1 }) } : null,
      !ep && st.cats.length ? { label: st.cats.length === 1 ? CATS[st.cats[0]] : `${st.cats.length} categories`, remove: () => changed({ cats: [] }) } : null,
      st.nameEp ? { label: 'Name the episode', remove: () => changed({ nameEp: false }) } : null,
      st.bench ? { label: 'Bench in', remove: () => changed({ bench: false }) } : null,
    ];
    bar.set({
      groups: [
        { label: 'Register', controls: [segmented(REGS, st.reg, (v) => changed({ reg: v }), 'Register')] },
        ep ? null : { label: 'Scope', controls: [seasons, depth, cats] },
        mode ? whichSeg(mode, () => { paint(); onChange(store.S()); }) : null,
        { label: 'Options', controls: [
          chip('Name the episode', st.nameEp, () => changed({ nameEp: !st.nameEp })),
          chip('Include the bench', st.bench, () => changed({ bench: !st.bench }), null, { title: 'Bench questions are weaker ones, left out by default' }),
        ] },
      ],
      active,
      clear: () => changed({ seasons: [1, 2, 3, 4], depth: 1, cats: [], nameEp: false, bench: false }),
      note: count ? count() : note,
    });
  }
  paint();
  return { el: bar.el, paint };
}

/* ---------- the seasons and their episodes as a filter: one cell per episode, a season's name for all of it ---------- */

// scope: '', '1'-'4', 'series' or an episode id; pick(key) is called with '' when the chosen one is chosen again.
// cell(ep) -> { sub, style, title, off }; season(sn) -> { sub, title }; series: { name, sub, text, style, title } or null.
export function epMap({ scope, pick, cell, season, series }) {
  const on = (key) => String(scope === key);
  const choose = (key) => () => pick(scope === key ? '' : key);
  const root = h('div', { class: 'epgrid epgrid--map rcmap', role: 'group', 'aria-label': 'Seasons and episodes' });
  const head = (key, name, dot, o) => h('button', { type: 'button', class: 'epgrid__l rcmap__l', 'aria-pressed': on(key), 'aria-label': o.title || name, onclick: choose(key), title: o.title || null }, dot, h('span', { class: 'rcmap__long' }, name), h('span', { class: 'rcmap__short' }, /^[1-4]$/.test(key) ? `S${key}` : name), o.sub ? h('small', {}, o.sub) : null);
  for (let sn = 1; sn <= 4; sn++) {
    const cells = h('div', { class: 'epgrid__cells' }, D.seasons[sn - 1].map((ep) => {
      const o = cell(ep);
      return h('button', { type: 'button', class: `groups__cell epmap${o.style ? '' : ' epmap--few'}`, disabled: !!o.off, style: o.style || null, 'aria-pressed': on(ep.id), onclick: choose(ep.id), title: o.title || null, 'aria-label': o.title || null },
        String(ep.e), o.sub ? h('small', {}, o.sub) : null);
    }));
    root.append(h('div', { class: 'epgrid__row', 'data-s': sn }, head(String(sn), `Season ${sn}`, sdot(sn), season(sn)), cells));
  }
  if (series) root.append(h('div', { class: 'epgrid__row' }, head('series', series.name, sdot(null), series),
    h('button', { type: 'button', class: `groups__cell epmap rcmap__series${series.style ? '' : ' epmap--few'}`, style: series.style || null, 'aria-pressed': on('series'), onclick: choose('series') }, series.text)));
  return root;
}

/* ---------- the episode grid: every "which episode?" is answered on it; numbers only ---------- */

export function episodeGrid({ onPick }) {
  const root = h('div', { class: 'epgrid', role: 'group', 'aria-label': 'Episode grid' });
  const cells = {}, rows = {};
  for (let sn = 1; sn <= 4; sn++) {
    const cellsEl = h('div', { class: 'epgrid__cells' });
    const row = h('div', { class: 'epgrid__row', 'data-s': sn }, h('span', { class: 'epgrid__l' }, sdot(sn), `Season ${sn}`), cellsEl);
    for (const ep of D.seasons[sn - 1]) {
      const c = h('button', { type: 'button', class: 'tcell epcell', id: `pick-${ep.id}`, 'aria-label': `Season ${sn}, episode ${ep.e}` }, String(ep.e));
      c.addEventListener('click', () => { if (!c.disabled && !root.classList.contains('epgrid--locked')) onPick(ep.id); });
      cells[ep.id] = c;
      cellsEl.append(c);
    }
    rows[sn] = row;
    root.append(row);
  }
  return {
    el: root, cells,
    lock() { root.classList.add('epgrid--locked'); for (const id in cells) cells[id].disabled = true; },
    restrict(sn) {
      for (const k in rows) rows[k].classList.toggle('epgrid__row--dim', +k !== sn);
      for (const id in cells) if (seasonOf(id) !== sn) cells[id].disabled = true;
    },
    mark(id, cls) { if (cells[id]) cells[id].classList.add(cls); },
  };
}

// Place something on the grid. tries 2 = one wrong guess allowed, then the season is shown.
// done(outcome, firstGuessScore): outcome is exact | second | near | miss.
export function placeStep(host, truth, o, done) {
  const status = h('p', { class: 'q__hint', 'aria-live': 'polite' });
  const grid = episodeGrid({ onPick: pick });
  const wrap = h('div', { class: 'place' }, h('p', { class: 'q__label' }, o.prompt || 'Which episode?'), grid.el, status,
    h('div', { class: 'q__entry' }, (() => { const b = h('button', { type: 'button', class: 'btn ghost', id: 'place-giveup' }, 'Don’t know'); b.addEventListener('click', () => giveUp()); return b; })(),
      keysHint('Esc to give up')));
  host.append(wrap);
  const guesses = [];
  const tries = o.tries || 1;
  let over = false;
  const close = setOpen(() => giveUp());
  setTimeout(() => { if (wrap.isConnected) wrap.scrollIntoView({ block: 'nearest', behavior: coarse() ? 'smooth' : 'auto' }); }, coarse() ? 50 : 0);
  function giveUp() {
    if (over) return;
    over = true;
    close();
    grid.mark(truth, 'epcell--ok');
    grid.lock();
    wrap.querySelector('#place-giveup')?.closest('.q__entry')?.remove();
    status.textContent = 'Not answered.';
    done('miss', 'miss');
  }
  function pick(id) {
    if (over) return;
    guesses.push(id);
    const sc = L.placeScore(id, truth);
    grid.mark(id, sc === 'exact' ? 'epcell--ok' : 'epcell--no');
    if (sc !== 'exact' && guesses.length < tries) {
      const sn = seasonOf(truth);
      grid.restrict(sn);
      grid.cells[id].disabled = true;
      status.textContent = `Season ${sn}. One more guess.`;
      if (o.onHint) o.onHint(sn);
      return;
    }
    over = true;
    close();
    if (sc !== 'exact') grid.mark(truth, 'epcell--ok');
    grid.lock();
    wrap.querySelector('#place-giveup')?.closest('.q__entry')?.remove();
    const first = L.placeScore(guesses[0], truth);
    const at = guesses.indexOf(truth);
    const outcome = at === 0 ? 'exact' : at > 0 ? 'second' : first === 'near' ? 'near' : 'miss';
    status.textContent = { exact: 'Right episode.', second: 'Right, on the second guess.', near: 'Right season, wrong episode.', miss: 'Wrong season.' }[outcome];
    done(outcome, first);
  }
  return wrap;
}

// After an overturn, Enter should mean Next, not "toggle it back".
function focusNext() { const nx = document.getElementById('next'); if (nx) nx.focus({ preventScroll: true }); }

// After an answer: optional placement, reveal, record, and the "I was right" overturn.
export function settle(ctx, o) {
  let answerRight = o.answerRight, place = null, token = null;
  const result = () => ({ right: answerRight && (!o.nameEp || place === 'exact'), near: answerRight && place === 'near', place });
  const finish = () => {
    if (o.reveal) o.reveal();
    token = store.record(o.id, result().right, { kind: o.kind, mode: ctx.mode, reg: o.reg, place: o.nameEp ? place : undefined, near: result().near });
    const flip = h('button', { type: 'button', class: 'btn ghost', id: 'overturn' }, answerRight ? 'I was wrong' : 'I was right');
    flip.addEventListener('click', () => {
      answerRight = !answerRight;
      token = store.regrade(token, result().right, result().near);
      flip.textContent = answerRight ? 'I was wrong' : 'I was right';
      if (o.onFlip) o.onFlip(answerRight);
      ctx.amend(result());
      focusNext();
    });
    ctx.finish(result(), [flip]);
  };
  if (o.nameEp && o.ep) placeStep(o.after, o.ep, { tries: 1 }, (out) => { place = out === 'second' ? 'near' : out; finish(); });
  else finish();
}

/* ---------- the play loop: one item at a time, Next in the actions row, Enter to advance ---------- */

export function playLoop(host, o) {
  const body = h('div', { class: 'q' });
  const dock = h('div', { class: 'run__actions q__dock', hidden: true });
  host.append(body, dock);
  let ctx = null;
  function advance() {
    store.release();
    host.querySelectorAll('.notebox').forEach((x) => x.remove());
    body.replaceChildren();
    dock.replaceChildren();
    dock.hidden = true;
    const item = o.next();
    if (!item) { ctx = null; if (o.empty) o.empty(body); return; }
    const c = { body, item, mode: o.mode, finished: false, result: null, keys: null, at: 0, touched: false };
    c.finish = (res, extras) => {
      if (c.finished || c !== ctx) return;
      c.finished = true;
      c.at = performance.now();
      c.result = res;
      const label = o.onResult ? o.onResult(res, null, item) : null;
      const next = h('button', { type: 'button', class: 'btn primary run__go', id: 'next' }, label || 'Next');
      next.addEventListener('click', advanceFromUser);
      const rid = o.retireOf ? o.retireOf(item) : item && item.id;
      dock.replaceChildren(next, ...(extras || []), keysHint('Enter for next'), rid ? dockEnd(rid) : null);
      dock.hidden = false;
      const a = document.activeElement;
      if (a && a !== document.body && a.blur && !dock.contains(a)) a.blur();
    };
    c.amend = (res) => {
      if (c !== ctx) return;
      const prev = c.result;
      c.result = res;
      if (o.onResult) o.onResult(res, prev, item);
    };
    ctx = c;
    const id = o.retireOf ? o.retireOf(item) : item && item.id;
    const note = o.seen === false || !id ? '' : L.seenNote(store.item(id), Date.now());
    o.run(item, c);
    const kind = note && body.querySelector('.q__kind');
    if (kind) kind.append(h('span', { class: 'q__seen' }, ` · ${note}`));
  }
  for (const ev of ['input', 'click']) body.addEventListener(ev, () => { if (ctx) ctx.touched = true; });
  function advanceFromUser() {
    if (o.beforeNext && o.beforeNext() === false) return;
    advance();
    const inp = body.querySelector('input:not([disabled])');
    if (inp) inp.focus({ preventScroll: !coarse() });
    const top = body.getBoundingClientRect().top + window.scrollY - 140;
    if (window.scrollY > top) window.scrollTo(0, Math.max(0, top));
  }
  setKeys((e) => {
    if (!ctx) return;
    if (!ctx.finished) { if (ctx.keys) ctx.keys(e); return; }
    if (e.key !== 'Enter' || e.repeat || performance.now() - ctx.at < 250) return;
    const t = e.target && e.target.tagName;
    if (t === 'BUTTON' || t === 'A' || inField(e.target)) return;
    e.preventDefault();
    advanceFromUser();
  });
  advance();
  if (!coarse()) { const inp = body.querySelector('input:not([disabled])'); if (inp) inp.focus({ preventScroll: true }); }
  // ids: answered on another device. The question on screen goes if it is one of them and he has not started on it.
  function skip(ids) {
    if (!ctx || ctx.finished || ctx.touched) return;
    const id = o.retireOf ? o.retireOf(ctx.item) : ctx.item && ctx.item.id;
    const r = store.item(id);
    if (!ids.has(id) || !r || !r.n) return;
    const typing = body.contains(document.activeElement);
    advance();
    if (typing) body.querySelector('input:not([disabled])')?.focus({ preventScroll: true });
  }
  return { skip, restart() { advance(); if (!coarse()) body.querySelector('input:not([disabled])')?.focus({ preventScroll: true }); } };
}

/* ---------- the run bar: what is in play, and today's answers ---------- */

// With a mode: every answer in that mode today, on any device, so a section never looks untouched on the computer after
// an hour of it on the phone. Without one (a run, an arrangement): only what is added here.
export function runBar(label, mode) {
  const label_ = h('span', { class: 'run__count' });
  const tally = h('span', { class: 'run__pace' });
  const track = h('div', { class: 'run__track', 'aria-hidden': 'true' });
  const el = h('div', { class: 'run__bar' }, h('div', { class: 'run__what' }, h('span', { class: 'run__label' }, label), tally), h('div', { class: 'run__right' }, label_), track);
  const marks = [], had = new Set();
  const t = { right: 0, wrong: 0, near: 0 };
  let lastOwn = -1;           // where in marks the last answer given here is
  const paint = () => {
    tally.textContent = t.right + t.wrong + t.near ? `${t.right} right · ${t.wrong} wrong${t.near ? ` · ${t.near} near` : ''}${mode ? ' today' : ''}` : mode ? 'No answers today' : 'No answers yet';
    const last = marks.slice(-40);
    track.replaceChildren(...last.map((m) => h('i', { class: m })), ...Array.from({ length: Math.max(0, 12 - last.length) }, () => h('i')));
  };
  const cls = (res) => (res.right ? 'r' : res.near ? 'b' : 'm');
  const count = (res) => { if (res.right) t.right++; else if (res.near) t.near++; else t.wrong++; marks.push(cls(res)); };
  const fill_ = (own) => { for (const r of store.todayRows(mode)) if (!had.has(r.cid) && (own || !r.own)) { had.add(r.cid); count(r); } };
  if (mode) {
    fill_(true);
    onCleanup(store.onSync(() => { fill_(false); paint(); }));
  }
  paint();
  return {
    el,
    count(text) { label_.textContent = text; },
    add(res) { count(res); lastOwn = marks.length - 1; paint(); },
    amend(prev, res) {
      if (prev.right) t.right--; else if (prev.near) t.near--; else t.wrong--;
      if (res.right) t.right++; else if (res.near) t.near++; else t.wrong++;
      if (lastOwn >= 0) marks[lastOwn] = cls(res);
      paint();
    },
    get tally() { return t; },
  };
}

// Which of a drill's cards to draw from: all of them (due first), or only the due, the new or the missed. Kept on the
// device per mode. The filter itself is logic.js pickCards.
export const WHICH = [['', 'All'], ['due', 'Due'], ['new', 'New'], ['missed', 'Missed']];
export const which = (mode) => store.pref('which', {})[mode] || '';
export const picked = (mode, list) => L.pickCards(list, which(mode), store.allItems(), Date.now());
export function whichSeg(mode, after) {
  return { label: 'Cards', controls: [segmented(WHICH, which(mode), (v) => { store.setPref('which', { [mode]: v }); after(); }, 'Cards')] };
}
// The filter as a removable token, when one is on.
export const whichToken = (mode, after) => (which(mode) ? { label: `${WHICH.find((x) => x[0] === which(mode))[1]} only`, remove: () => { store.setPref('which', { [mode]: '' }); after(); } } : null);
export function whichEmpty(mode, text, after) {
  const w = which(mode);
  if (!w) return empty(text);
  const b = h('button', { type: 'button', class: 'btn primary', onclick: () => { store.setPref('which', { [mode]: '' }); after(); } }, 'All cards');
  return empty(w === 'due' ? 'Nothing due here now.' : w === 'new' ? 'Nothing new left here.' : 'Nothing missed here now.', b);
}

/* ---------- a drill over one pool: due first, then unseen, then the rest; misses come back ---------- */

export function drill(o) {
  let queue = [], pos = 0, items = [], byId = {};
  const pending = new Set();     // misses on their way back in this queue
  const bar = o.bar;
  function rebuild() {
    items = o.pool();
    byId = {};
    items.forEach((x) => { byId[x.id] = x; });
    const ids = items.map((x) => x.id);
    queue = L.buildQueue(ids, store.allItems(), Date.now(), Math.random, store.S().returns);
    pos = 0;
    pending.clear();
    paintCount();
  }
  function paintCount() {
    const ids = items.map((x) => x.id), c = L.queueCounts(ids, store.allItems(), Date.now());
    bar.count(ids.length ? `${fmtN(c.total)} ${c.total === 1 ? o.noun.replace(/s$/, '') : o.noun} · ${fmtN(c.due)} due · ${fmtN(c.unseen)} new` : '');
  }
  rebuild();
  const loop = playLoop(o.host, {
    mode: o.mode,
    next() {
      if (!items.length) return null;
      for (let k = 0; k < queue.length + 1; k++) {
        if (pos >= queue.length) rebuild();
        if (!items.length) return null;
        const x = byId[queue[pos++]];
        if (x) pending.delete(x.id);
        if (x && !store.isRetired(x.id)) return x;
      }
      return null;
    },
    run: o.run,
    retireOf: o.retireOf,
    onResult(res, prev, item) {
      if (prev) bar.amend(prev, res); else bar.add(res);
      // A miss comes back later in the session (the setting); overturning it to right cancels that.
      // A miss comes back after a random number of other items (the setting), never beside another returning miss.
      if (!prev && !res.right && queue.length - pos > 1 && queue.indexOf(item.id, pos) < 0) {
        const k = queue.length;
        queue = L.insertReturn(queue, pos, item.id, store.S().returns, Math.random, pending);
        if (queue.length > k) pending.add(item.id);
      }
      if (prev && !prev.right && res.right && pending.has(item.id)) { queue = L.cancelReturn(queue, pos, item.id); pending.delete(item.id); }
      return null;
    },
    empty(body) { body.append(o.emptyEl ? o.emptyEl() : empty(o.emptyText())); },
  });
  // Answered on another device meanwhile: not asked again here, and if it is the one on screen, on to the next.
  onCleanup(store.onSync(({ items: ids }) => {
    if (!ids.size) return;
    queue = L.dropElsewhere(queue, pos, ids, store.allItems(), Date.now(), store.S().returns, Math.random, pending);
    paintCount();
    loop.skip(ids);
  }));
  return { restart() { rebuild(); loop.restart(); } };
}

/* ---------- the runners: one item each, shared by the modes, Mixed and the gauntlet ----------
   Each calls ctx.finish({right, near}) once the verdict is in. */

function qhead(bits, epId, hidden) {
  return h('div', { class: 'q__head' }, h('span', { class: 'q__kind' }, bits.filter(Boolean).join(' · ')),
    epId ? (hidden ? h('span', { class: 'eptag eptag--hidden' }, 'Episode hidden') : epTag(epId)) : null);
}

export function runFact(f, ctx, o) {
  const reg = L.registerUsed(f, o.reg);
  const multi = f.answers.length > 1;
  const k = f.answers.length;
  const head = qhead([CATS[f.cat] || cap(f.cat || 'fact'), `depth ${f.niche}`, multi ? `${word(k)} parts` : null,
    f.grade === 'open' ? 'you mark this one' : null, f.tier === 'bench' ? 'bench' : null, reg !== o.reg ? `${reg}: no ${o.reg} form` : null], f.ep, o.nameEp);
  const slots = f.answers.map(() => slot());
  ctx.body.append(head, f.scene ? h('p', { class: 'q__scene' }, f.scene) : null, h('p', { class: 'q__prompt' }, L.questionText(f, o.reg)),
    h('div', { class: `slots${multi ? '' : ' slots--one'}` }, slots));
  const area = h('div', { class: 'q__area' }), after = h('div', { class: 'run__explain q__after', hidden: true });
  ctx.body.append(area, after);
  const filled = f.answers.map(() => false);
  let done = false;
  // With "name the episode" on, the lines as aired would give the episode away: they wait for the reveal.
  const reveal = () => { head.lastChild?.replaceWith(epTag(f.ep, true)); if (o.nameEp) after.append(...afterBits().filter(Boolean)); };
  const afterBits = () => {
    const alts = f.answers.filter((p) => p.alt.length).map((p) => (multi ? `${p.alt.join(', ')} for ${p.a}` : p.alt.join(', ')));
    return [alts.length ? h('p', { class: 'q__alts' }, `Also accepted: ${alts.join('; ')}.`) : null, ...quoteAndNote(f)];
  };

  function verdict(right, typed, gaveUp) {
    after.hidden = false;
    f.answers.forEach((p, i) => { if (!filled[i]) openSlot(slots[i], p.a, right ? 'slot--r' : 'slot--m'); });
    let line;
    if (multi && !gaveUp) {
      const got = filled.filter(Boolean).length;
      line = verdictLine(after, { right, text: right ? `All ${word(k)}.` : `${got} of ${k}.` });
    } else line = verdictLine(after, { right, typed: gaveUp ? null : typed });
    if (!o.nameEp) after.append(...afterBits().filter(Boolean));
    settle(ctx, { id: f.id, kind: 'fact', reg, ep: f.ep, nameEp: o.nameEp, answerRight: right, after, reveal,
      onFlip: (r) => { line.flip(r); slots.forEach((x, i) => { if (!filled[i] || !r) x.classList.toggle('slot--r', r); x.classList.toggle('slot--m', !r && !filled[i]); }); } });
  }

  if (f.grade === 'open') {
    const show = h('button', { type: 'button', class: 'btn primary', id: 'cr-show' }, 'Show answer');
    area.append(h('p', { class: 'q__hint' }, 'Answer it in your head, then check.'), h('div', { class: 'q__entry' }, show, keysHint('Enter to show · Esc to give up')));
    let shown = false;
    const mark = (right) => {
      if (done) return; done = true; closeQ();
      area.replaceChildren();
      after.hidden = false;
      f.answers.forEach((p, i) => openSlot(slots[i], p.a, right ? 'slot--r' : 'slot--m'));
      const line = verdictLine(after, { right, text: right ? 'Got it.' : 'Missed.' });
      if (!o.nameEp) after.append(...afterBits().filter(Boolean));
      settle(ctx, { id: f.id, kind: 'fact', reg, ep: f.ep, nameEp: o.nameEp, answerRight: right, after, reveal,
        onFlip: (x) => { line.flip(x); slots.forEach((el) => { el.classList.toggle('slot--r', x); el.classList.toggle('slot--m', !x); }); } });
    };
    const doShow = () => {
      if (shown) return;
      shown = true;
      ctx.keys = null;
      area.replaceChildren();
      f.answers.forEach((p, i) => { openSlot(slots[i], p.a); });
      const got = h('button', { type: 'button', class: 'btn primary', id: 'cr-got' }, 'Got it');
      const miss = h('button', { type: 'button', class: 'btn', id: 'cr-missed' }, 'Missed');
      area.append(h('div', { class: 'q__entry' }, got, miss));
      got.addEventListener('click', () => mark(true));
      miss.addEventListener('click', () => mark(false));
      if (!coarse()) got.focus();
    };
    const closeQ = setOpen(() => mark(false));
    show.addEventListener('click', doShow);
    ctx.keys = (e) => { if (e.key === 'Enter' && !e.repeat && !inField(e.target)) { e.preventDefault(); doShow(); } };
    return;
  }

  const tried = h('p', { class: 'q__tried' });
  const ent = entry(area, {
    id: 'cr-input', label: 'Your answer', placeholder: multi ? 'Type each part' : 'Type your answer',
    submitText: multi ? 'Enter' : 'Answer', giveUpText: multi ? 'Give up' : 'Don’t know',
    onInput: (v) => { if (!multi) return; const m = L.matchFirst(v, f.answers, filled, {}); if (m.i >= 0) fillSlot(m.i); },
    onSubmit: (v) => {
      if (!multi) { end(L.matchPart(v, f.answers[0], true), v, false); return; }
      const m = L.matchFirst(v, f.answers, filled, { fuzzy: true });
      if (m.i >= 0) { fillSlot(m.i); return; }
      ent.hint.textContent = m.dup ? 'Already in.' : 'Not one of them.';
      tried.append(h('span', {}, v));
      ent.input.select();
    },
    onGiveUp: () => end(false, null, !multi),
  });
  if (multi) ent.extra.append(tried);
  function fillSlot(i) {
    filled[i] = true;
    openSlot(slots[i], f.answers[i].a, 'slot--r');
    ent.input.value = '';
    if (filled.every(Boolean)) end(true, null, false);
  }
  function end(right, typed, gaveUp) {
    if (done) return;
    done = true;
    ent.disable();
    verdict(right, typed, gaveUp);
  }
}

export function runQuote(q, ctx, o) {
  const cue = slot('Hidden speaker');
  ctx.body.append(qhead(['Who said it'], q.ep, o.nameEp),
    q.ctx ? h('p', { class: 'q__scene' }, q.ctx) : null,
    h('div', { class: 'q__line' }, h('div', { class: 'q__cue' }, cue, q.to ? h('span', { class: 'q__to' }, `to ${q.to}`) : null),
      h('p', { class: 'q__prompt q__prompt--line' }, `“${q.q}”`)));
  const area = h('div', { class: 'q__area' }), after = h('div', { class: 'run__explain q__after', hidden: true });
  ctx.body.append(area, after);
  let done = false;
  const sugg = h('div', { class: 'sugg', 'aria-label': 'Suggestions' });
  const ent = entry(area, { id: 'ws-input', label: 'Who said it', placeholder: 'Character', keys: 'Tab for the next name · Enter to answer · Esc to give up',
    onInput: (v) => paint(v), onSubmit: (v) => end(L.matchSpeaker(v, q.by), v), onGiveUp: () => end(false, null) });
  ent.extra.append(sugg);
  let hits = [], at = -1;       // the names on offer for what he typed, and the one Tab has filled in
  function paint(v) {
    const t = L.norm(v);
    sugg.replaceChildren();
    hits = []; at = -1;
    if (!t) return;
    hits = L.suggest(D.speakers, v, 6);
    if (hits.length === 1 && L.norm(hits[0]) === t) { hits = []; return; }
    for (const nm of hits) {
      const b = h('button', { type: 'button', class: 'btn small', tabindex: '-1' }, nm);
      b.addEventListener('click', () => { ent.input.value = nm; end(L.matchSpeaker(nm, q.by), nm); });
      sugg.append(b);
    }
  }
  // Tab fills in the first name on offer, Tab again the next, round and round; Shift+Tab goes back. Typing starts over.
  ent.input.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || !hits.length) return;
    e.preventDefault();
    at = L.cycle(at, hits.length, e.shiftKey ? -1 : 1);
    ent.input.value = hits[at];
    [...sugg.children].forEach((b, i) => b.classList.toggle('sugg__on', i === at));
  });
  function end(right, typed) {
    if (done) return;
    done = true;
    ent.disable();
    sugg.remove();
    after.hidden = false;
    openSlot(cue, q.by, right ? 'slot--r' : 'slot--m');
    const line = verdictLine(after, { right, typed });
    const lines = () => { const fig = scriptBlock(q); if (fig) after.append(fig); };
    if (!o.nameEp) lines();
    settle(ctx, { id: q.id, kind: 'quote', ep: q.ep, nameEp: o.nameEp, answerRight: right, after,
      reveal: () => { ctx.body.querySelector('.q__head .eptag')?.replaceWith(epTag(q.ep, true)); if (o.nameEp) lines(); },
      onFlip: (r) => { line.flip(r); cue.classList.toggle('slot--r', r); cue.classList.toggle('slot--m', !r); } });
  }
}

export function personClue(p, reg) {
  if (reg === 'cryptic') return p.clues[0] || p.role;
  if (reg === 'oblique') return p.clues[1] || p.role;
  return p.role || p.clues[p.clues.length - 1] || '';
}
export function runPerson(p, ctx, o) {
  const clue = personClue(p, o.reg);
  const nm = slot('Hidden name');
  ctx.body.append(qhead([p.kind === 'mentioned' ? 'Name this person · mentioned, never seen' : 'Name this person']),
    h('p', { class: 'q__prompt' }, clue), h('div', { class: 'slots slots--one' }, nm));
  const area = h('div', { class: 'q__area' }), after = h('div', { class: 'run__explain q__after', hidden: true });
  ctx.body.append(area, after);
  let done = false;
  const ans = { a: p.name, alt: p.alt };
  const ent = entry(area, { id: 'gp-input', label: 'Name', placeholder: 'Name',
    onSubmit: (v) => end(L.matchPart(v, ans, true), v), onGiveUp: () => end(false, null) });
  function end(right, typed) {
    if (done) return;
    done = true;
    ent.disable();
    after.hidden = false;
    openSlot(nm, p.name, right ? 'slot--r' : 'slot--m');
    const line = verdictLine(after, { right, typed });
    if (p.alt.length) after.append(h('p', { class: 'q__alts' }, `Also accepted: ${p.alt.join(', ')}.`));
    if (p.role && clue !== p.role) after.append(h('p', { class: 'q__note' }, p.role));
    after.append(...personLines(p));
    if (p.eps.length) after.append(h('p', { class: 'q__eps' }, p.eps.map((e) => epTag(e, true))));
    settle(ctx, { id: p.id, kind: 'person', answerRight: right, after, nameEp: false,
      onFlip: (r) => { line.flip(r); nm.classList.toggle('slot--r', r); nm.classList.toggle('slot--m', !r); } });
  }
}

// Bad Coverage (change 9): the oblique line only; after the first wrong guess the plainer wording and, for an episode,
// the season; then the reveal with why.
export function runPoorly(p, ctx) {
  if (p.who) { runPoorlyWho(p, ctx); return; }
  const plain = h('p', { class: 'q__plainer', hidden: true }, h('span', { class: 'run__l' }, 'Put plainly'), p.hint || '');
  ctx.body.append(qhead(['An episode, explained poorly']), h('p', { class: 'q__prompt q__prompt--big' }, p.text), plain);
  const after = h('div', { class: 'run__explain q__after', hidden: true });
  placeStep(ctx.body, p.ep, { tries: 2, prompt: 'Which episode is this?', onHint: () => { if (p.hint) plain.hidden = false; } }, (out, first) => {
    if (p.hint) plain.hidden = false;
    after.hidden = false;
    const right = out === 'exact' || out === 'second';
    verdictLine(after, { right, text: { exact: 'Right.', second: 'Right, on the second guess.', near: 'Right season, wrong episode.', miss: 'Wrong.' }[out] });
    after.append(epLine(p.ep));
    if (p.why) after.append(h('p', { class: 'q__note' }, p.why));
    after.append(...[srcBlock(p.src)].filter(Boolean));
    store.record(p.id, right, { kind: 'poorly', mode: ctx.mode, how: out === 'second' ? 'hard' : null, second: out === 'second', place: first, near: out === 'near' });
    ctx.finish({ right, near: out === 'near' });
  });
  ctx.body.append(after);
}

// A character explained poorly: typed, no suggestions (they would give it away), two guesses.
export function runPoorlyWho(p, ctx) {
  const plain = h('p', { class: 'q__plainer', hidden: true }, h('span', { class: 'run__l' }, 'Put plainly'), p.hint || '');
  const nm = slot('Hidden name');
  ctx.body.append(qhead(['A character, explained poorly']), h('p', { class: 'q__prompt q__prompt--big' }, p.text), plain,
    h('div', { class: 'slots slots--one' }, nm));
  const area = h('div', { class: 'q__area' }), after = h('div', { class: 'run__explain q__after', hidden: true });
  ctx.body.append(area, after);
  const tried = h('p', { class: 'q__tried' });
  let tries = 0, done = false;
  const ent = entry(area, { id: 'bc-input', label: 'Who is it', placeholder: 'Character',
    onSubmit: (v) => {
      tries++;
      if (L.matchPart(v, p.who, true)) { end(true, v); return; }
      tried.append(h('span', {}, v));
      if (tries >= 2) { end(false, v); return; }
      ent.hint.textContent = 'Not them. One more guess.';
      if (p.hint) plain.hidden = false;
      ent.input.value = '';
    },
    onGiveUp: () => end(false, null) });
  ent.extra.append(tried);
  function end(right, typed) {
    if (done) return;
    done = true;
    ent.disable();
    if (p.hint) plain.hidden = false;
    after.hidden = false;
    openSlot(nm, p.who.a, right ? 'slot--r' : 'slot--m');
    const line = verdictLine(after, { right, typed: right ? typed : null, text: right ? (tries > 1 ? 'Right, on the second guess.' : 'Right.') : typed == null ? 'Not answered.' : 'Wrong.' });
    const whoAlts = p.who.alt.filter((a) => a.toLowerCase() !== p.who.a.toLowerCase());
    if (whoAlts.length) after.append(h('p', { class: 'q__alts' }, `Also accepted: ${whoAlts.join(', ')}.`));
    if (p.why) after.append(h('p', { class: 'q__note' }, p.why));
    after.append(...[srcBlock(p.src, { ep: true })].filter(Boolean));
    const second = right && tries > 1;
    let tk = store.record(p.id, right, { kind: 'poorly', mode: ctx.mode, how: second ? 'hard' : null, second });
    let r = right;
    const flip = h('button', { type: 'button', class: 'btn ghost', id: 'overturn' }, r ? 'I was wrong' : 'I was right');
    flip.addEventListener('click', () => {
      r = !r; tk = store.regrade(tk, r);
      flip.textContent = r ? 'I was wrong' : 'I was right';
      line.flip(r);
      nm.classList.toggle('slot--r', r); nm.classList.toggle('slot--m', !r);
      ctx.amend({ right: r, near: false });
      focusNext();
    });
    ctx.finish({ right, near: false }, [flip]);
  }
}

export function runBeat(b, ctx) {
  ctx.body.append(qhead(['A moment from the show', { 3: 'headline', 2: 'plot point', 1: 'small moment' }[b.w]]), h('p', { class: 'q__prompt q__prompt--big' }, b.t));
  const after = h('div', { class: 'run__explain q__after', hidden: true });
  placeStep(ctx.body, b.ep, { tries: 1 }, (out) => {
    after.hidden = false;
    verdictLine(after, { right: out === 'exact', text: { exact: 'Right episode.', near: 'Right season, wrong episode.', miss: 'Wrong season.' }[out] || 'Wrong.' });
    after.append(epLine(b.ep));
    const all = D.byEp[b.ep].beats;
    if (all.length > 1) after.append(h('p', { class: 'q__meta' }, `Beat ${all.indexOf(b) + 1} of ${all.length} in that episode.`));
    after.append(...[srcBlock(b.src)].filter(Boolean));
    store.record(b.id, out === 'exact', { kind: 'beat', mode: ctx.mode, place: out, near: out === 'near' });
    ctx.finish({ right: out === 'exact', near: out === 'near' });
  });
  ctx.body.append(after);
}

// Mixed and the gauntlet: name any three from a list.
export function runListBit(l, ctx, o) {
  const need = Math.min(3, l.items.length);
  ctx.body.append(qhead([l.title, `name any ${word(need)} of the ${word(l.items.length)}`], l.ep || null),
    h('p', { class: 'q__prompt' }, (o.reg !== 'plain' && l.oblique) || l.prompt));
  const bars = Array.from({ length: need }, () => slot('Empty'));
  ctx.body.append(h('div', { class: 'slots' }, bars));
  const area = h('div', { class: 'q__area' }), after = h('div', { class: 'run__explain q__after', hidden: true });
  ctx.body.append(area, after);
  const filled = l.items.map(() => false);
  let got = 0, done = false;
  const take = (i) => {
    filled[i] = true;
    openSlot(bars[got], l.items[i].a, 'slot--r');
    got++;
    ent.input.value = '';
    if (got >= need) end(true);
  };
  const ent = entry(area, { id: 'gl-input', label: 'Answer', placeholder: 'Type one at a time', submitText: 'Enter', giveUpText: 'Give up',
    onInput: (v) => { const m = L.matchFirst(v, l.items, filled, {}); if (m.i >= 0) take(m.i); },
    onSubmit: (v) => { const m = L.matchFirst(v, l.items, filled, { fuzzy: true }); if (m.i >= 0) take(m.i); else { ent.hint.textContent = m.dup ? 'Already in.' : 'Not on the list.'; ent.input.select(); } },
    onGiveUp: () => end(false) });
  function end(right) {
    if (done) return;
    done = true;
    ent.disable();
    after.hidden = false;
    verdictLine(after, { right, text: right ? 'Right.' : `${got} of ${need}.` });
    after.append(h('p', { class: 'run__l' }, 'The whole list'),
      h('ul', { class: 'q__list' }, l.items.map((it, i) => h('li', { class: filled[i] ? 'r' : '' }, it.a))),
      ...listAfter(l, filled));
    store.record(l.id, right, { kind: 'list', mode: ctx.mode, reg: o.reg !== 'plain' && l.oblique ? 'oblique' : 'plain' });
    ctx.finish({ right });
  }
}

/* ---------- arrange then check, corrected in place (Continuity at five, the gauntlet's three) ---------- */

const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
export const ordinal = (i) => ORD[i] || `${i + 1}th`;
export const beatLabel = (b, scope) => (scope === 'episode' ? `Beat ${D.byEp[b.ep].beats.indexOf(b) + 1}` : null);

// Reorder by drag (a desk), tap one then tap where it goes, or the arrows. After Check the list itself becomes the
// right order: each row with its episode, a right mark, or where he had put it and an arrow for how far it moved.
export function arrange(host, beats, { scope, prompt, onCheck }) {
  const correct = beats.map((b) => b.id);
  const byId = {};
  beats.forEach((b) => { byId[b.id] = b; });
  let order = correct.slice();
  for (let k = 0; k < 12 && order.join() === correct.join(); k++) order = L.shuffle(correct);
  let picked = null, checked = null, dragId = null;
  const list = h('ol', { class: 'order', 'aria-label': 'Events, first at the top' });
  const status = h('p', { class: 'q__hint', 'aria-live': 'polite' }, coarse() ? 'Tap one, then tap where it goes. Or use the arrows.' : 'Drag to reorder, or click one and then where it goes.');
  const check = h('button', { type: 'button', class: 'btn primary', id: 'order-check' }, 'Check order');
  const actions = h('div', { class: 'q__entry' }, check);
  host.append(h('p', { class: 'q__label' }, prompt), list, status, actions);
  const move = (from, to) => {
    if (to < 0 || to >= order.length || from === to) return;
    const [x] = order.splice(from, 1);
    order.splice(to, 0, x);
    picked = null;
    render();
  };
  function render() {
    const before = new Map([...list.children].map((li) => [li.dataset.id, li.getBoundingClientRect().top]));
    const rows = checked ? checked.rows.map((r) => r.id) : order;
    list.replaceChildren(...rows.map((id, i) => {
      const b = byId[id];
      if (checked) {
        const r = checked.rows[i];
        const away = Math.abs(r.delta);
        const mark = r.right
          ? h('span', { class: 'order__mark tag tag--right' }, 'Right place')
          : h('span', { class: 'order__mark tag tag--missed' }, icon(r.delta > 0 ? 'up' : 'down', 14),
            `You had this ${ordinal(r.had)}`, h('span', { class: 'order__away' }, ` · ${away} ${away === 1 ? 'place' : 'places'} ${r.delta > 0 ? 'up' : 'down'}`));
        return h('li', { class: `orow orow--done ${r.right ? 'orow--r' : 'orow--m'}`, 'data-id': id },
          h('span', { class: 'onum' }, String(i + 1)),
          h('span', { class: 'orow__body' }, h('span', { class: 'orow__t' }, b.t),
            h('span', { class: 'orow__meta' }, epTag(b.ep, true), beatLabel(b, scope) ? h('span', {}, beatLabel(b, scope)) : null, mark),
            srcBlock(b.src, { bare: true })));
      }
      const up = h('button', { type: 'button', class: 'mini', 'aria-label': 'Move up', disabled: i === 0 }, icon('up', 16));
      const down = h('button', { type: 'button', class: 'mini', 'aria-label': 'Move down', disabled: i === order.length - 1 }, icon('down', 16));
      up.addEventListener('click', (e) => { e.stopPropagation(); move(i, i - 1); list.children[i - 1]?.querySelector('.mini')?.focus(); });
      down.addEventListener('click', (e) => { e.stopPropagation(); move(i, i + 1); list.children[i + 1]?.querySelectorAll('.mini')[1]?.focus(); });
      const li = h('li', { class: `orow${picked === id ? ' orow--picked' : ''}`, draggable: 'true', tabindex: '0', 'data-id': id,
        'aria-selected': picked === id ? 'true' : null },
      h('span', { class: 'onum' }, String(i + 1)), h('span', { class: 'orow__body' }, h('span', { class: 'orow__t' }, b.t)), h('span', { class: 'omove' }, up, down));
      li.addEventListener('click', () => tap(id));
      li.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === li) { e.preventDefault(); e.stopPropagation(); tap(id); } });
      li.addEventListener('dragstart', (e) => { dragId = id; try { e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move'; } catch { /* old browser */ } });
      li.addEventListener('dragover', (e) => { if (dragId) { e.preventDefault(); li.classList.add('orow--over'); } });
      li.addEventListener('dragleave', () => li.classList.remove('orow--over'));
      li.addEventListener('drop', (e) => { e.preventDefault(); li.classList.remove('orow--over'); if (dragId) move(order.indexOf(dragId), order.indexOf(id)); dragId = null; });
      li.addEventListener('dragend', () => { dragId = null; });
      return li;
    }));
    // Each row slides from where it was to where it is now.
    if (before.size && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const li of list.children) {
        const was = before.get(li.dataset.id);
        if (was == null) continue;
        const dy = was - li.getBoundingClientRect().top;
        if (!dy) continue;
        li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: checked ? 520 : 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      }
    }
  }
  function tap(id) {
    if (checked) return;
    if (!picked) { picked = id; status.textContent = 'Picked. Tap where it goes.'; }
    else if (picked === id) { picked = null; status.textContent = ''; }
    else { const from = order.indexOf(picked); status.textContent = ''; move(from, order.indexOf(id)); return; }
    render();
  }
  check.addEventListener('click', () => {
    if (checked) return;
    picked = null;
    checked = L.arrangeCheck(order, correct);
    render();
    actions.remove();
    status.textContent = `${checked.right} of ${checked.n} in the right place. This is the right order.`;
    onCheck(checked);
  });
  render();
}

export function runOrder(beats, ctx, o) {
  ctx.body.append(qhead(['Continuity']));
  arrange(ctx.body, beats, { scope: o.scope, prompt: o.prompt, onCheck: (sc) => {
    store.record(`order:${o.scope}`, sc.right === sc.n, { kind: 'order', mode: ctx.mode, grade: false, hold: true });
    ctx.finish({ right: sc.right === sc.n, score: sc.right, n: sc.n });
  } });
}
