// Small DOM, SVG and formatting helpers shared by every page, and the shared controls. Copied from Study Hub's
// web/js/dom.js (his own code) so both apps share one set of controls; the GRE-only parts (sign-in redirect, shell
// slots for the tutor, TeX titles) are gone.
//
// ============================================================================================================
// The shared controls. One pattern for every filter row; each kind
// of control looks different so a row never reads as a wall of identical grey buttons:
//
//   segmented   a switch between two to five views, every choice visible: a quiet track, the chosen one on paper.
//               Use it for the one pivot that changes what the page is about (Plain / Oblique / Cryptic).
//   dropdown    a field that opens a list: its name in muted ink, its value in ink, a chevron. Single or multi
//               select, options in labelled groups with counts, an "all" choice, search for long lists. Use it for
//               everything with more than four choices, and for most filters with fewer. A dropdown that narrows
//               the record (not on its "all" choice) wears the accent wash, as the removable tokens do.
//   chip        a toggle word: secondary ink at rest, ink with an ink underline when on. For a handful of on/off
//               words inside a section (the kinds in Mixed), not for the page's filter row.
//   searchBox   a quiet filled search field.
//   filterBar   the row that holds them: a few labelled groups, then the active filters as removable tokens with
//               "Clear all", and a count of what is in scope. On a phone the groups fold behind one "Filters" row;
//               the tokens stay visible. Sticky on a desk when asked.
//
// segmented(options, value, onChange, label)
//   options   [[key, label, count?], ...]; value is the chosen key; onChange(key) runs on a new choice only.
//   Keys: Tab reaches the chosen option, arrows move and choose, Home and End jump. Focus survives a redraw.
//
// dropdown({ label, options, value, onChange, multi, allLabel, allCount, searchable, showLabel, align, id })
//   label       the field's name ("Period"), shown before the value and read by screen readers
//   options     [{ key, label, short?, count?, group?, note?, swatch?, disabled? }]
//                 short   what the closed field says when this one is chosen ("TC" for Text completion)
//                 group   options with the same group sit together under that heading, in the order given
//                 note    a second, muted line under the label
//                 swatch  a CSS colour from tokens.css (`var(--s1)`), a small square before the label
//   value       single: a key, or '' / null for the all choice. multi: an array of keys ([] means all)
//   onChange    single: (key) when a new one is picked ('' for all). multi: (keys) once, when the list closes,
//               and only if the set changed. Redraw freely in it: focus comes back to the redrawn field.
//   multi       false (default) or true
//   allLabel    the "all" choice ("All time", "Any"); keep it short, the field's name is already shown. Single
//               select without allLabel has no all choice (a sort order, say). Multi always has one ("All").
//   allCount    count shown beside the all choice
//   searchable  a search field above the list; default when there are more than 10 options. Typing a group's
//               name keeps that whole group.
//   showLabel   false hides the name visually (still read aloud): the field shows its value alone
//   align       'start' (default) or 'end': which edge of the field the list lines up with
//   Returns the field's element (div.dd). Keys on the field: Enter, Space or Down opens; Up opens at the end.
//   In the list: Up / Down / Home / End / PageUp / PageDown move, Enter picks (multi: toggles), Space toggles,
//   letters jump (when there is no search), Escape or Tab closes (multi: applies). On a phone (559 px and
//   narrower) the list opens as a sheet from the bottom with a Done button.
//
// chip(label, on, onClick, count?, extra?)          a toggle word; extra is merged into the button's attributes
// searchBox(value, placeholder, onInput, { delay, width })
//
// filterBar({ label, sticky, fold, id }) -> { el, set }
//   label     the row's name for screen readers ("Filters")
//   sticky    the page element it sticks within on a desk (its height goes to --bar-h on that element)
//   fold      true (default): on a phone the groups fold behind a "Filters" row that says how many are on
//   set({ groups, active, clear, note })   call on every update; it redraws the row in place
//     groups  [{ label, controls: [el, ...], showLabel? }] or plain elements; a few groups, never one long run
//     active  [{ label, remove }] the filters in force, each a token with a remove button
//     clear   () => {...}: "Clear all" appears when two or more are on
//     note    what is in scope ("412 questions"), muted, before the tokens
//
// stickyBar(bar, host) and foldingBar(bar) are the two halves filterBar uses; the bar is all most pages need.
//
// sheet({ title, label, onClose, doneLabel }) -> { el, body, close }
//   A dialog that rises from the bottom over a veil (the phone form of a panel). Fill .body; Escape, the veil or Done
//   closes it; focus stays inside while open and returns to the opener after.
//
// icon(name, size): 20-unit strokes in currentColor.
// ============================================================================================================

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  setProps(el, props);
  append(el, kids);
  return el;
}

const SVGNS = 'http://www.w3.org/2000/svg';
export function s(tag, props, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  setProps(el, props, true);
  append(el, kids);
  return el;
}

function setProps(el, props, isSvg) {
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') isSvg ? el.setAttribute('class', v) : (el.className = v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
}

function append(el, kids) {
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
}

/* ---------- formatting ---------- */

export const fmtTime = (sec) => {
  if (sec == null || !isFinite(sec)) return '';
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export const fmtDate = (iso, opts) => (iso ? new Date(iso).toLocaleDateString(undefined, opts || { month: 'short', day: 'numeric' }) : '');
export const fmtDay = (d) => d.toLocaleDateString(undefined, { weekday: 'short' });
export const pct = (r, t) => (t ? Math.round((100 * r) / t) : 0);
export const n = (x) => Number(x || 0).toLocaleString();
export const plural = (k, one, many) => `${n(k)} ${k === 1 ? one : many || `${one}s`}`;

export function ago(iso) {
  if (!iso) return null;
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.round(ms / 60000);
  if (mins < 2) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

export const humanize = (key) => (key ? String(key).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) : '');

export function localDay(d) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

/* ---------- icons (20 px strokes) ---------- */

const ICONS = {
  today: '<path d="M4 7.5h12M6.5 3v3M13.5 3v3"/><rect x="3.5" y="4.5" width="13" height="12" rx="2.5"/><path d="M7 11l2 2 4-4"/>',
  practice: '<path d="M4 15.5V5.5a2 2 0 012-2h8a2 2 0 012 2v10"/><path d="M3 16.5h14"/><path d="M7 7.5h6M7 10.5h4"/>',
  puzzles: '<rect x="3.5" y="3.5" width="5.5" height="5.5" rx="1.2"/><rect x="11" y="3.5" width="5.5" height="5.5" rx="1.2"/><rect x="3.5" y="11" width="5.5" height="5.5" rx="1.2"/><rect x="11" y="11" width="5.5" height="5.5" rx="1.2"/>',
  floor: '<path d="M5.5 4.5v9M9 4.5v9M12.5 4.5v9"/><path d="M3.5 12.5l13-6.5"/><path d="M3 16.5h14"/>',
  bible: '<path d="M10 5.5c-1.6-1.3-3.7-1.8-6-1.5v11c2.3-.3 4.4.2 6 1.5 1.6-1.3 3.7-1.8 6-1.5V4c-2.3-.3-4.4.2-6 1.5z"/><path d="M10 5.5v11"/>',
  record: '<path d="M3.5 16.5h13"/><path d="M6 13.5V9.5M10 13.5V5M14 13.5v-6"/>',
  settings: '<path d="M4 6h2.5M10.5 6H16M4 14h7M15 14h1"/><circle cx="8.5" cy="6" r="2"/><circle cx="13" cy="14" r="2"/>',
  note: '<path d="M4 5.5a2 2 0 012-2h8a2 2 0 012 2v6a2 2 0 01-2 2H9.5L6 16.5v-3a2 2 0 01-2-2z"/><path d="M7.5 7.5h5M7.5 10h3"/>',
  moon: '<path d="M16.2 11.9A6.6 6.6 0 118.1 3.8a5.2 5.2 0 008.1 8.1z"/>',
  search: '<circle cx="9" cy="9" r="5"/><path d="M13 13l3.5 3.5"/>',
  chev: '<path d="M8 5l5 5-5 5"/>',
  down: '<path d="M5 8l5 5 5-5"/>',
  up: '<path d="M5 12l5-5 5 5"/>',
  redo: '<path d="M15.5 9.5a5.5 5.5 0 11-1.8-4.1"/><path d="M15.5 3.5v3.5H12"/>',
  close: '<path d="M5 5l10 10M15 5L5 15"/>',
  filter: '<path d="M3.5 5.5h13M6 10h8M8.5 14.5h3"/>',
  plus: '<path d="M10 4.5v11M4.5 10h11"/>',
  back: '<path d="M12 5l-5 5 5 5"/>',
  check: '<path d="M4.5 10.5l3.5 3.5 7.5-8"/>',
  cards: '<rect x="3.5" y="4" width="13" height="5" rx="1.2"/><rect x="3.5" y="11" width="13" height="5" rx="1.2"/>',
  play: '<path d="M6.5 4.8l8.5 5.2-8.5 5.2z"/>',
  shuffle: '<path d="M3.5 6h3l7 8h3M3.5 14h3l2-2.3M11.5 8.3l2-2.3h3"/><path d="M14.5 4l2 2-2 2M14.5 12l2 2-2 2"/>',
};

export function icon(name, size = 20) {
  const el = s('svg', { width: size, height: size, viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
  el.innerHTML = ICONS[name] || '';
  return el;
}

export function brandMark(size = 26) {
  // a floor, and something left on it
  const el = s('svg', { width: Math.round(size * 0.62), height: Math.round(size * 0.62), viewBox: '0 0 64 64', 'aria-hidden': 'true' });
  el.innerHTML = '<path d="M8 46h48" stroke="currentColor" stroke-opacity=".38" stroke-width="7" stroke-linecap="round"/><path d="M8 46h20" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><circle cx="44" cy="30" r="8" fill="currentColor"/>';
  return el;
}

/* ---------- controls (the API is documented at the top of this file) ---------- */

// After a control's onChange redraws the page, put focus back on the redrawn control (same data-ctl name), so a
// keyboard user does not land at the top of the page.
function keepFocus(el, name, sel) {
  if (!name) return;
  const scope = `[data-ctl="${CSS.escape(name)}"]`;
  const parts = sel.split(',').map((x) => `${scope} ${x.trim()}`);   // in order of preference
  const tryFocus = () => {
    if (el.isConnected) return true;
    const a = document.activeElement;
    if (a && a !== document.body && a.isConnected) return true;
    const next = parts.map((q) => [...document.querySelectorAll(q)].find((x) => x.getClientRects().length)).find(Boolean);
    next?.focus({ preventScroll: true });
    return !!next;
  };
  // the redraw is usually synchronous; a route change redraws a moment later
  setTimeout(() => { if (!tryFocus()) setTimeout(tryFocus, 300); }, 0);
}

export function segmented(options, value, onChange, label) {
  const anyOn = options.some(([key]) => key === value);
  const wrap = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': label, 'data-ctl': label },
    options.map(([key, name, count], i) => h('button', {
      type: 'button',
      class: 'segmented__option' + (key === value ? ' segmented__option--active' : ''),
      role: 'radio', 'aria-checked': String(key === value),
      tabindex: key === value || (!anyOn && i === 0) ? '0' : '-1',
      onclick: () => { if (key !== value) { onChange(key); keepFocus(wrap, label, '.segmented__option--active'); } },
    }, name, count != null ? h('span', { class: 'n' }, n(count)) : null)));
  wrap.addEventListener('keydown', (e) => {
    const opts = [...wrap.querySelectorAll('.segmented__option')];
    const i = opts.indexOf(document.activeElement);
    if (i < 0) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const j = step ? (i + step + opts.length) % opts.length : e.key === 'Home' ? 0 : e.key === 'End' ? opts.length - 1 : -1;
    if (j < 0 || j === i) return;
    e.preventDefault();
    opts[i].tabIndex = -1;
    opts[j].tabIndex = 0;
    opts[j].focus();
    opts[j].click();
  });
  return wrap;
}

export function chip(label, on, onClick, count, extra) {
  return h('button', { type: 'button', class: 'chip', 'aria-pressed': String(!!on), onclick: onClick, ...(extra || {}) },
    h('span', { class: 'chip__t' }, label), count != null ? h('span', { class: 'n' }, n(count)) : null);
}

export function searchBox(value, placeholder, onInput, opts = {}) {
  let timer;
  const input = h('input', {
    type: 'search', value: value || '', placeholder, 'aria-label': placeholder, autocomplete: 'off', spellcheck: 'false',
    oninput: (e) => { clearTimeout(timer); timer = setTimeout(() => onInput(e.target.value.trim()), opts.delay ?? 220); },
    onkeydown: (e) => { if (e.key === 'Escape' && e.target.value) { e.target.value = ''; onInput(''); } },
  });
  return h('label', { class: 'search', style: opts.width ? { width: opts.width } : null }, icon('search', 16), input);
}

/* ---------- dropdown ---------- */

let ctlSeq = 0;
const SHEET = '(max-width: 559px)';
const fold = (x) => String(x ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function dropdown({ label, options = [], value, onChange, multi = false, allLabel, allCount, searchable, showLabel = true, align = 'start', id } = {}) {
  const uid = `dd${++ctlSeq}`;
  const isAll = (k) => k == null || k === '';
  const hasAll = multi || allLabel != null;
  const allText = allLabel ?? 'All';
  let base = multi ? [...new Set(value || [])] : isAll(value) ? '' : value;
  let chosen = multi ? new Set(base) : base;
  const search = searchable ?? options.length > 10;
  const byKey = new Map(options.map((o) => [o.key, o]));

  const wrap = h('div', { class: 'dd', 'data-ctl': label });
  const val = h('span', { class: 'dd__v' });
  const trig = h('button', { type: 'button', class: 'dd__btn', id, 'aria-haspopup': 'listbox', 'aria-expanded': 'false' },
    showLabel ? h('span', { class: 'dd__k', 'aria-hidden': 'true' }, label) : null, val, icon('down', 14));
  wrap.append(trig);

  const text = () => {
    if (!multi) { const o = byKey.get(chosen); return o ? o.short || o.label : hasAll ? allText : label; }
    if (!chosen.size) return allText;
    const picked = options.filter((o) => chosen.has(o.key));
    if (picked.length !== chosen.size) return `${chosen.size} chosen`;
    if (picked.length === 1) return picked[0].short || picked[0].label;
    const joined = picked.map((o) => o.short || o.label).join(', ');
    return picked.length === 2 && joined.length <= 22 ? joined : `${picked.length} chosen`;
  };
  const isSet = () => (multi ? chosen.size > 0 : hasAll && !isAll(chosen));
  const paint = () => {
    const t = text();
    val.textContent = t;
    trig.classList.toggle('dd__btn--set', isSet());
    trig.setAttribute('aria-label', `${label}: ${t}`);
  };
  paint();

  let pop = null, list = null, input = null, scrim = null, count = null, sheet = false;
  let rows = [], active = -1, typed = '', typedAt = 0, raf = 0;

  const emit = (v) => { onChange?.(v); keepFocus(wrap, label, '.dd__btn'); };

  function close(commit = true, refocus = true) {
    if (!pop) return;
    pop.remove(); scrim?.remove();
    pop = scrim = list = input = count = null;
    rows = []; active = -1;
    trig.setAttribute('aria-expanded', 'false');
    trig.removeAttribute('aria-controls');
    removeEventListener('pointerdown', outside, true);
    removeEventListener('scroll', onScroll, true);
    removeEventListener('resize', onScroll);
    removeEventListener('hashchange', onHash);
    document.documentElement.classList.remove('dd-locked');
    if (refocus && trig.isConnected) trig.focus({ preventScroll: true });
    if (commit && multi) {
      const now = options.filter((o) => chosen.has(o.key)).map((o) => o.key).concat([...chosen].filter((k) => !byKey.has(k)));
      const same = now.length === base.length && now.every((k) => base.includes(k));
      if (!same) { base = now; emit(now); }
    }
  }
  const outside = (e) => { if (!wrap.contains(e.target) && !pop?.contains(e.target)) close(true, false); };
  const onHash = () => close(false, false);
  const onScroll = (e) => {
    if (sheet || (e && e.target && pop?.contains(e.target))) return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(place);
  };

  function place() {
    if (!pop || sheet) return;
    if (!trig.isConnected) return close(false, false);
    const r = trig.getBoundingClientRect();
    const vw = document.documentElement.clientWidth, vh = innerHeight;
    if (r.bottom < 0 || r.top > vh) return close(true, false);
    pop.style.minWidth = `${Math.max(Math.round(r.width), 220)}px`;
    pop.style.maxHeight = 'none';
    const natural = pop.offsetHeight;
    const below = vh - r.bottom - 14, above = r.top - 14;
    const down = below >= Math.min(natural, 300) || below >= above;
    pop.style.maxHeight = `${Math.round(Math.max(180, Math.min(down ? below : above, 480)))}px`;
    const w = pop.offsetWidth;
    const left = Math.max(8, Math.min(align === 'end' ? r.right - w : r.left, vw - w - 8));
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = down ? `${Math.round(r.bottom + 6)}px` : '';
    pop.style.bottom = down ? '' : `${Math.round(vh - r.top + 6)}px`;
  }

  const selectedOf = (o) => (o.all ? (multi ? !chosen.size : isAll(chosen)) : multi ? chosen.has(o.key) : chosen === o.key);

  function optEl(o, i) {
    const el = h('div', { class: 'dd__opt' + (o.all ? ' dd__opt--all' : ''), role: 'option', id: `${uid}-o${i}`,
      'aria-selected': String(selectedOf(o)), 'aria-disabled': o.disabled ? 'true' : null },
      h('span', { class: 'dd__mark', 'aria-hidden': 'true' }),
      o.swatch ? h('span', { class: 'dd__sw', style: { background: o.swatch }, 'aria-hidden': 'true' }) : null,
      h('span', { class: 'dd__ol' }, o.label, o.note ? h('span', { class: 'dd__note' }, o.note) : null),
      o.count != null ? h('span', { class: 'dd__n' }, n(o.count)) : null);
    el.addEventListener('pointerdown', (e) => e.preventDefault());   // keep focus in the search field or list
    el.addEventListener('pointermove', () => { if (active !== i) mark(i, false); });
    el.addEventListener('click', () => pick(i));
    return el;
  }

  function draw(q) {
    const nq = fold(q).trim();
    rows = [];
    const kids = [];
    if (hasAll && !nq) { const o = { all: true, key: '', label: allText, count: allCount }; rows.push({ ...o, el: optEl(o, 0) }); kids.push(rows[0].el); }
    let group = null, groupEl = null;
    for (const o of options) {
      if (nq && ![o.label, o.short, o.group].some((x) => fold(x).includes(nq))) continue;
      if (o.group && o.group !== group) {
        group = o.group;
        const hid = `${uid}-g${kids.length}`;
        groupEl = h('div', { class: 'dd__group', role: 'group', 'aria-labelledby': hid }, h('div', { class: 'dd__head', id: hid, role: 'presentation' }, o.group));
        kids.push(groupEl);
      } else if (!o.group) { group = groupEl = null; }
      const el = optEl(o, rows.length);
      rows.push({ ...o, el });
      (groupEl ? groupEl.append(el) : kids.push(el));
    }
    if (!rows.length) kids.push(h('div', { class: 'dd__empty' }, `Nothing matches “${q.trim()}”`));
    list.replaceChildren(...kids);
    active = -1;
    if (nq) mark(step(-1, 1));
  }

  function step(from, dir, times = 1) {
    let i = from, last = from;
    for (let k = 0, moved = 0; k < rows.length + 1 && moved < times; k++) {
      i += dir;
      if (i < 0 || i >= rows.length) break;
      if (!rows[i].disabled) { last = i; moved++; }
    }
    return last;
  }

  function mark(i, scroll = true) {
    rows[active]?.el.classList.remove('dd__opt--active');
    active = i;
    const owner = input || list;
    const r = rows[i];
    if (!r || !owner) { owner?.removeAttribute('aria-activedescendant'); return; }
    r.el.classList.add('dd__opt--active');
    owner.setAttribute('aria-activedescendant', r.el.id);
    if (scroll) r.el.scrollIntoView({ block: 'nearest' });
  }

  const paintCount = () => { if (count) count.textContent = chosen.size ? `${chosen.size} chosen` : allText; };

  function pick(i) {
    const r = rows[i];
    if (!r || r.disabled) return;
    if (!multi) {
      const k = r.all ? '' : r.key;
      const changed = k !== chosen;
      chosen = k;
      paint();
      close(false);
      if (changed) emit(k);
      return;
    }
    if (r.all) chosen.clear();
    else if (chosen.has(r.key)) chosen.delete(r.key);
    else chosen.add(r.key);
    for (const x of rows) x.el.setAttribute('aria-selected', String(selectedOf(x)));
    paint(); paintCount(); mark(i, false);
  }

  function onKey(e) {
    const k = e.key;
    const inList = document.activeElement === list;
    if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); return close(); }
    if (k === 'Tab') { e.preventDefault(); return close(); }
    if (k === 'ArrowDown') { e.preventDefault(); return mark(active < 0 ? step(-1, 1) : step(active, 1)); }
    if (k === 'ArrowUp') { e.preventDefault(); return mark(active < 0 ? step(rows.length, -1) : step(active, -1)); }
    if (k === 'PageDown') { e.preventDefault(); return mark(step(Math.max(active, -1), 1, 8)); }
    if (k === 'PageUp') { e.preventDefault(); return mark(step(active < 0 ? rows.length : active, -1, 8)); }
    if (inList && k === 'Home') { e.preventDefault(); return mark(step(-1, 1)); }
    if (inList && k === 'End') { e.preventDefault(); return mark(step(rows.length, -1)); }
    if (k === 'Enter') { e.preventDefault(); if (active >= 0) pick(active); else close(); return; }
    if (k === ' ' && inList) { e.preventDefault(); if (active >= 0) pick(active); return; }
    if (inList && k.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const now = Date.now();
      typed = now - typedAt > 700 ? k : typed + k;
      typedAt = now;
      const cycle = [...typed].every((c) => c === typed[0]);   // "lll" steps through the l's
      const q = fold(cycle ? typed[0] : typed);
      const from = cycle ? active + 1 : Math.max(active, 0);
      for (let j = 0; j < rows.length; j++) {
        const i = (from + j) % rows.length;
        if (!rows[i].disabled && fold(rows[i].label).startsWith(q)) { mark(i); break; }
      }
    }
  }

  function open(at) {
    sheet = matchMedia(SHEET).matches;
    pop = h('div', { class: 'dd__pop' + (multi ? ' dd__pop--multi' : '') + (sheet ? ' dd__pop--sheet' : '') });
    list = h('div', { class: 'dd__list', id: `${uid}-list`, role: 'listbox', tabindex: '-1', 'aria-label': label, 'aria-multiselectable': multi ? 'true' : null });
    if (sheet) pop.append(h('div', { class: 'dd__sheethead' }, h('span', { class: 'dd__title' }, label), h('button', { type: 'button', class: 'btn small', onclick: () => close() }, 'Done')));
    if (search) {
      input = h('input', { type: 'search', placeholder: `Search ${label.toLowerCase()}`, autocomplete: 'off', spellcheck: 'false',
        role: 'combobox', 'aria-expanded': 'true', 'aria-controls': list.id, 'aria-autocomplete': 'list', 'aria-label': `Search ${label.toLowerCase()}` });
      input.addEventListener('input', () => draw(input.value));
      pop.append(h('label', { class: 'search dd__search' }, icon('search', 16), input));
    }
    pop.append(list);
    if (multi && !sheet) pop.append(h('div', { class: 'dd__foot' }, count = h('span', { class: 'dd__count' }), h('button', { type: 'button', class: 'btn small', onclick: () => close() }, 'Done')));
    pop.addEventListener('keydown', onKey);
    draw('');
    paintCount();
    if (sheet) {
      scrim = h('div', { class: 'dd__scrim', 'aria-hidden': 'true' });
      document.body.append(scrim);
      document.documentElement.classList.add('dd-locked');
    }
    document.body.append(pop);
    trig.setAttribute('aria-expanded', 'true');
    trig.setAttribute('aria-controls', list.id);
    place();
    addEventListener('pointerdown', outside, true);
    addEventListener('scroll', onScroll, true);
    addEventListener('resize', onScroll);
    addEventListener('hashchange', onHash);
    (input && !sheet ? input : list).focus({ preventScroll: true });
    const sel = rows.findIndex((r) => !r.all && selectedOf(r));
    mark(at === 'last' ? step(rows.length, -1) : sel >= 0 ? sel : step(-1, 1));
  }

  trig.addEventListener('click', () => (pop ? close() : open()));
  trig.addEventListener('keydown', (e) => {
    if (pop || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    e.preventDefault();
    open(e.key === 'ArrowUp' ? 'last' : null);
  });
  return wrap;
}

/* ---------- sheet: a layer from the bottom on a phone ---------- */

// sheet({ title, label, onClose }) -> { el, body, close }. A dialog that rises from the bottom edge over a veil:
// a title row with Done, a body that scrolls, focus kept inside, Escape or the veil closes it, focus goes back to
// whatever opened it. For any short task; on a desk, prefer a panel or a
// dropdown. Put content into .body; the caller decides when to open (call sheet() to open, .close() to close).
let sheetSeq = 0;
export function sheet({ title, label, onClose, doneLabel = 'Done' } = {}) {
  const id = `sheet${++sheetSeq}`;
  const opener = document.activeElement;
  const scrim = h('div', { class: 'sheet-scrim', 'aria-hidden': 'true' });
  const body = h('div', { class: 'sheet__body' });
  const el = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': `${id}-t`, 'aria-label': label || null, tabindex: '-1' },
    h('div', { class: 'sheet__head' }, h('h2', { class: 'sheet__title', id: `${id}-t` }, title || ''),
      h('button', { type: 'button', class: 'btn small', onclick: () => close() }, doneLabel)),
    body);
  const focusables = () => [...el.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.getClientRects().length);
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    const f = focusables(); if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  };
  // iOS: the keyboard shrinks the visual viewport but not the layout one a fixed sheet sits in, so the sheet follows the
  // visual viewport while open: --sheet-kb lifts its bottom onto the keyboard, --sheet-max caps its height to what is
  // seen (app.css; a sheet that sets its own height uses var(--sheet-max)).
  const vv = window.visualViewport;
  const fit = () => {
    if (!vv) return;
    el.style.setProperty('--sheet-kb', `${Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))}px`);
    el.style.setProperty('--sheet-vh', `${Math.round(vv.height)}px`);
  };
  vv?.addEventListener('resize', fit);
  vv?.addEventListener('scroll', fit);
  fit();
  let open = true;
  function close() {
    if (!open) return;
    open = false;
    vv?.removeEventListener('resize', fit);
    vv?.removeEventListener('scroll', fit);
    el.remove(); scrim.remove();
    document.documentElement.classList.remove('dd-locked');
    document.removeEventListener('keydown', onKey, true);
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    onClose?.();
  }
  scrim.addEventListener('click', close);
  document.addEventListener('keydown', onKey, true);
  document.documentElement.classList.add('dd-locked');
  document.body.append(scrim, el);
  setTimeout(() => (focusables().find((x) => x.closest('.sheet__body')) || el).focus({ preventScroll: true }), 0);
  return { el, body, close };
}

/* ---------- tooltip (one per chart, mark-anchored) ---------- */

export function tooltip(host) {
  const tip = h('div', { class: 'tip', role: 'status', 'aria-live': 'polite' });
  host.append(tip);
  return {
    show(x, y, nodes) {
      tip.replaceChildren(...[nodes].flat().filter(Boolean));
      tip.classList.add('tip--on');
      const hw = host.clientWidth;
      const tw = tip.offsetWidth;
      const th = tip.offsetHeight;
      const left = Math.max(0, Math.min(hw - tw, x - tw / 2));
      const top = y - th - 12 < -40 ? y + 18 : y - th - 12;
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    },
    hide() { tip.classList.remove('tip--on'); },
  };
}

/* ---------- the filter bar ---------- */

/* A sticky filter bar: a hairline once it sticks, and its height in --bar-h on host so sticky columns and opened
   rows can sit below it (0 on a phone, where the bar scrolls away). */
export function stickyBar(bar, host) {
  const io = new IntersectionObserver(([e]) => bar.classList.toggle('filterbar--stuck', e.intersectionRatio < 1), { threshold: [1], rootMargin: '-1px 0px 0px 0px' });
  io.observe(bar);
  const measure = () => {
    const sticky = getComputedStyle(bar).position === 'sticky';
    host.style.setProperty('--bar-h', `${sticky ? Math.round(bar.offsetHeight) : 0}px`);
  };
  new ResizeObserver(measure).observe(bar);
  measure();
}
/* On a phone the filters fold into one row that says what is on; it opens in place. On a desk the body is
   display: contents, so the controls lay out exactly as if the fold were not there. */
let foldSeq = 0;
export function foldingBar(bar) {
  const id = `filters-${++foldSeq}`;
  const body = h('div', { class: 'filterbar__body', id });
  const toggle = h('button', { type: 'button', class: 'filterbar__toggle', 'aria-expanded': 'false', 'aria-controls': id });
  toggle.addEventListener('click', () => {
    const open = bar.classList.toggle('filterbar--folded') === false;
    toggle.setAttribute('aria-expanded', String(open));
  });
  bar.classList.add('filterbar--folded');
  bar.append(toggle, body);
  return {
    body,
    label(active) {
      fill(toggle, icon('filter', 16), h('span', { class: 'filterbar__tl' }, 'Filters'),
        h('span', { class: 'filterbar__sum' + (active ? ' filterbar__sum--on' : '') }, active || 'None on'), icon('down', 15));
    },
  };
}

/* The filter row: grouped controls, then what is on as removable tokens. See the top of this file. */
export function filterBar({ label = 'Filters', sticky = null, fold: folds = true, id } = {}) {
  const el = h('div', { class: 'filterbar filterbar--grouped' + (sticky ? ' filterbar--sticky' : ''), role: 'group', 'aria-label': label, 'data-ctl': label, id });
  const folder = folds ? foldingBar(el) : null;
  const body = folder ? folder.body : el.appendChild(h('div', { class: 'filterbar__body' }));
  const shown = h('div', { class: 'filterbar__active', hidden: true });
  el.append(shown);
  if (sticky) stickyBar(el, sticky);
  const api = {
    el,
    set({ groups = [], active = [], clear, note } = {}) {
      fill(body, groups.filter(Boolean).map((g) => (g.nodeType ? g
        : h('div', { class: 'filterbar__group', role: 'group', 'aria-label': g.label || null },
          g.label && g.showLabel ? h('span', { class: 'filterbar__label' }, g.label) : null, g.controls))));
      const on = active.filter(Boolean);
      folder?.label(on.length ? `${on.length} on` : '');
      const after = (btn) => keepFocus(btn, label, '.filterbar__token, .filterbar__clear, .filterbar__toggle, .dd__btn');
      fill(shown,
        note ? h('span', { class: 'filterbar__note' }, note) : null,
        on.map((a) => h('button', { type: 'button', class: 'filterbar__token', 'aria-label': `Remove filter: ${a.label}`,
          onclick: (e) => { const b = e.currentTarget; a.remove(); after(b); } }, h('span', {}, a.label), icon('close', 12))),
        clear && on.length > 1 ? h('button', { type: 'button', class: 'filterbar__clear', onclick: (e) => { const b = e.currentTarget; clear(); after(b); } }, 'Clear all') : null);
      shown.hidden = !note && !on.length;
      return api;
    },
  };
  return api;
}
export const barHeight = (el) => parseFloat(getComputedStyle(el).getPropertyValue('--bar-h')) || 0;

export const reducedMotion = () =>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const coarse = () => window.matchMedia('(hover: none) and (pointer: coarse)').matches;

/* replaceChildren that accepts nested arrays and skips null/false, like h(). */
export function fill(el, ...kids) {
  el.replaceChildren(...kids.flat(Infinity).filter((k) => k != null && k !== false).map((k) => (k.nodeType ? k : document.createTextNode(String(k)))));
  return el;
}

