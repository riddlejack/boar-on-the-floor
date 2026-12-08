// House charts, copied from Study Hub's web/js/charts.js (his own code, itself from the BryceCast career page): hand-rolled SVG in pixel space (crisp text at any width), built once on
// first view (bars rise, dots land, lines draw, numbers roll like an odometer) and drawn at rest under reduced motion.
// Every mark answers hover, keyboard focus and tap with one small card anchored to it; a second tap acts. Direct labels
// rather than legends, hairline grids, 2 px surface gaps between touching marks and 2 px rings on dots. Colours come
// only from the palette roles in tokens.css (docs/overhaul-2.md); nothing here names a colour of its own.
import { h, s, tooltip as baseTooltip, n, pct, reducedMotion, coarse } from './dom.js';

/* ---------- palette roles ---------- */

// The sequential ramp (activity, share right: anything "how much"), and the ink that sits on each step.
export const seq = (i) => `var(--seq-${i})`;
export const onSeq = (i) => `var(--on-seq-${i})`;
export const ROLE = {
  right: 'var(--right)', missed: 'var(--missed)', near: 'var(--near)',
  ink: 'var(--ink)', faint: 'var(--ink-faint)', track: 'var(--track)', paper: 'var(--paper)', accent: 'var(--accent)',
  goal: 'var(--goal)', s1: 'var(--s1)', s2: 'var(--s2)', s3: 'var(--s3)', s4: 'var(--s4)',
};
const clamp01 = (t) => Math.min(1, Math.max(0, t));
export const ease = (t) => 1 - (1 - clamp01(t)) ** 4;

/* ---------- drawing into a measured box ---------- */

/* Draw into a box at its measured width; redraw when the width changes. */
export function responsive(box, draw) {
  let last = 0;
  const run = () => {
    const w = Math.round(box.clientWidth);
    if (!w || Math.abs(w - last) < 2) return;
    last = w;
    draw(w);
  };
  const ro = new ResizeObserver(run);
  ro.observe(box);
  requestAnimationFrame(run);
  // A chart that measures its labels (textMeter) draws again once the web fonts have loaded.
  if (document.fonts?.status === 'loading') document.fonts.ready.then(() => { last = 0; run(); });
  return box;
}

function swapSvg(box, svg) {
  const old = box.querySelector(':scope > svg');
  if (old) old.replaceWith(svg); else box.prepend(svg);
}

/* ---------- labels fitted to their text ---------- */

// The width a string draws at in this box's SVG text with a class (its font, size and digits), measured in a hidden SVG
// so axes and label columns are sized to their text, not guessed from a character count. Call .done() before swapSvg.
function textMeter(box) {
  const svg = s('svg', { width: 1, height: 1, 'aria-hidden': 'true', style: { position: 'absolute', left: '0', top: '0', visibility: 'hidden', overflow: 'hidden', pointerEvents: 'none' } });
  const t = s('text', {});
  svg.append(t);
  box.append(svg);
  const cache = new Map();
  const width = (str, cls = '') => {
    const key = `${cls}|${str}`;
    if (!cache.has(key)) { t.setAttribute('class', cls); t.textContent = str; cache.set(key, t.getComputedTextLength()); }
    return cache.get(key);
  };
  width.done = () => svg.remove();
  return width;
}

// The left margin a y axis needs: its widest label, the 8 px gap before the plot and a pixel to spare, at least `min`.
const axisLeft = (width, labels, min) => Math.max(min, Math.ceil(Math.max(0, ...labels.map((l) => width(String(l), 'ax')))) + 9);

const niceStep = (span, target) => {
  const raw = span / Math.max(1, target);
  const mag = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((x) => x >= raw) || 10 * mag;
};

/* ---------- the build: once, on first view ---------- */

// Marks carry a build class (b-rise, b-grow, b-land, b-fade, b-draw) and a delay in --d. The box waits with its marks
// hidden until it scrolls into view, plays once, then rests: a redraw (a resize, a filter) never replays it.
export function armBuild(box, ms = 1500) {
  if (reducedMotion() || typeof IntersectionObserver === 'undefined') return box;
  box.classList.add('build-wait');
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    box.classList.replace('build-wait', 'build-go');
    setTimeout(() => box.classList.remove('build-go'), ms + 200);
  }, { rootMargin: '0px 0px -10% 0px' });
  io.observe(box);
  return box;
}
const delay = (ms) => `--d:${Math.round(ms)}ms`;

/* ---------- numbers that roll like an odometer ---------- */

const WHEEL = '01234567890';
const wheelPosition = (value, place, lowest) => {
  const scaled = value / 10 ** place;
  if (lowest) return scaled % 10;
  const whole = Math.floor(scaled) % 10;
  const below = scaled - Math.floor(scaled);
  return whole + (below > 0.9 ? (below - 0.9) * 10 : 0);
};

// A ready-made display string ("84%", "0:31", "3,337", "2 of 5") whose digits are wheels while it rolls. el.set(p)
// turns them to progress p (0-1); at rest (p >= 1, where it starts) it is plain text in proportional digits.
export function odometer(display, cls = '') {
  const text = String(display);
  const el = h('span', { class: `odo ${cls}`.trim(), role: 'text', 'aria-label': text });
  const nums = [];
  const wheelsView = [];
  const restView = [];
  for (const t of text.match(/\d[\d,]*(?:\.\d+)?|[^\d]+/g) || [text]) {
    const kind = /^\d/.test(t) ? 'num' : /^[%+]$/.test(t.trim()) ? 'odo__mark' : /^[:.,]$/.test(t) ? 'odo__sep' : 'odo__unit';
    if (kind !== 'num') {
      wheelsView.push(h('span', { class: kind, 'aria-hidden': 'true' }, t));
      restView.push(h('span', { class: kind, 'aria-hidden': 'true' }, t));
      continue;
    }
    restView.push(h('span', { class: 'odo__plain', 'aria-hidden': 'true' }, t));
    const [ip, dp = ''] = t.split('.');
    const intDigits = ip.replace(/,/g, '').length;
    const num = { target: Number(t.replace(/,/g, '')), decimals: dp.length, wheels: [] };
    const wrap = h('span', { class: 'odo__num', 'aria-hidden': 'true' });
    let k = 0;
    for (const ch of t) {
      if (ch < '0' || ch > '9') { wrap.append(h('span', { class: 'odo__sep' }, ch)); continue; }
      const place = k < intDigits ? intDigits - 1 - k : -(k - intDigits + 1);
      k += 1;
      const strip = h('span', { class: 'odo__strip' }, [...WHEEL].map((d) => h('span', {}, d)));
      const wheel = h('span', { class: 'odo__wheel' }, strip);
      num.wheels.push({ wheel, strip, place, digit: Number(ch) });
      wrap.append(wheel);
    }
    nums.push(num);
    wheelsView.push(wrap);
  }
  let resting = null;
  el.set = (p) => {
    const done = p >= 1;
    if (done !== resting) {
      resting = done;
      el.replaceChildren(...(done ? restView : wheelsView));
      el.classList.toggle('odo--rest', done);
    }
    if (done) return;
    for (const nm of nums) {
      const v = nm.target * ease(p);
      for (const w of nm.wheels) {
        const pos = wheelPosition(v, w.place, w.place === -nm.decimals);
        w.strip.style.transform = `translateY(${(-pos * 1.1).toFixed(3)}em)`;
        w.wheel.classList.toggle('odo__wheel--rest', w.place > 0 && v < 10 ** w.place);
      }
    }
  };
  el.set(1);
  return el;
}

// Roll every odometer under `box` once it is on screen, each a beat after the one before.
export function rollOnView(box, { run = 1900, stagger = 70 } = {}) {
  if (reducedMotion() || typeof IntersectionObserver === 'undefined') return box;
  const odos = () => [...box.querySelectorAll('.odo')].filter((o) => o.set);
  for (const o of odos()) o.set(0);
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    const list = odos();
    const start = performance.now();
    const tick = (now) => {
      const t = now - start;
      list.forEach((o, i) => o.set((t - i * stagger) / run));
      if (t < run + stagger * list.length) requestAnimationFrame(tick); else list.forEach((o) => o.set(1));
    };
    requestAnimationFrame(tick);
  }, { rootMargin: '0px 0px -10% 0px' });
  io.observe(box);
  return box;
}

/* ---------- the mark card: hover, focus, tap ---------- */

// The bottom of the bar stuck to the top of the window (the sticky filter row, a sticky header), 0 when none is: a
// card never sits under it. Only a sticky or fixed bar in the top half of the window counts (on a phone the filter row
// scrolls away: static).
function stickyCeiling() {
  let top = 0;
  for (const el of document.querySelectorAll('.filterbar--sticky, .filters, .topbar')) {
    const pos = getComputedStyle(el).position;
    if (pos !== 'sticky' && pos !== 'fixed') continue;
    const r = el.getBoundingClientRect();
    if (r.height && r.bottom > 0 && r.top < window.innerHeight / 2) top = Math.max(top, r.bottom);
  }
  return top;
}
// The top of the bar fixed to the bottom of the window (a phone's tab bar), else the window's bottom.
function floorOfWindow() {
  let bottom = window.innerHeight;
  for (const el of document.querySelectorAll('.tabbar')) {
    if (getComputedStyle(el).position !== 'fixed') continue;
    const r = el.getBoundingClientRect();
    if (r.height && r.top > window.innerHeight / 2) bottom = Math.min(bottom, r.top);
  }
  return bottom;
}
// A card shown for a mark whose top is at y (host's coordinates) and whose bottom is at yBelow, kept inside the window:
// above the mark when it fits below the sticky bar, else below the mark, else on the side with more room, never above
// the sticky bar. dom.js places it first (and centers it across); this moves it up or down only.
function keepOnScreen(el, host, y, yBelow) {
  const cb = el.offsetParent;
  if (!cb) return;
  const hr = host.getBoundingClientRect(), base = cb.getBoundingClientRect().top + cb.clientTop;
  const th = el.offsetHeight, gap = 12, margin = 8;
  const ceil = stickyCeiling() + margin, floor = floorOfWindow() - margin;
  const markTop = hr.top + y, markBottom = hr.top + yBelow;
  const above = markTop - gap - th, below = markBottom + gap;
  let top;
  if (above >= ceil) top = above;
  else if (below + th <= floor) top = below;
  else top = markTop - gap - ceil >= floor - below ? above : below;
  top = Math.max(ceil, Math.min(top, floor - th));
  el.style.top = `${Math.round(top - base)}px`;
}
// dom.js's card on a mark, kept inside the window (keepOnScreen). show(x, y, nodes, yBelow): yBelow is the mark's
// bottom, when the mark has a height (an HTML mark); a point mark leaves it at y + 6, as dom.js places a card below.
export function tooltip(host) {
  const tip = baseTooltip(host);
  const el = host.lastElementChild;      // dom.js appends its card to the host
  const own = el?.classList.contains('tip') ? el : null;
  return {
    el: own,
    show(x, y, nodes, yBelow = y + 6) { tip.show(x, y, nodes); if (own) keepOnScreen(own, host, y, yBelow); },
    hide() { tip.hide(); },
  };
}

let tapped = null;   // the mark whose card a tap opened; a second tap on it acts
document.addEventListener('pointerdown', (e) => {
  if (tapped && !tapped.el.contains(e.target)) { tapped.tip.hide(); tapped = null; }
}, true);

// What a card says it will do: "Click to practice these" with a mouse, "Tap again to practice these" on a phone.
export const act = (what) => h('em', {}, `${coarse() ? 'Tap again' : 'Click'} to ${what}`);

// touch: false leaves taps to the chart (a dense chart picks the nearest mark itself).
// below: the mark's bottom (host coordinates), for a card that cannot fit above it.
export function bindMark(el, tip, x, y, content, onClick, { focusable = true, touch = true, below = null } = {}) {
  if (focusable) el.setAttribute('tabindex', '0');
  el.classList.add('mark');
  const on = () => { const top = y(); tip.show(x(), top, content(), below ? below() : top + 6); };
  let kind = 'mouse';
  el.addEventListener('pointerdown', (e) => { kind = e.pointerType || 'mouse'; });
  if (!touch) {
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') on(); });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') tip.hide(); });
    el.addEventListener('click', () => { if (kind === 'mouse' && onClick) onClick(); });
    return;
  }
  el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') on(); });
  el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') tip.hide(); });
  el.addEventListener('focus', () => { if (kind === 'mouse') on(); });
  el.addEventListener('blur', () => { if (tapped?.el !== el) tip.hide(); });
  el.addEventListener('click', () => {
    if (kind !== 'mouse' && tapped?.el !== el) { on(); tapped = { el, tip }; return; }
    kind = 'mouse';
    if (onClick) onClick();
  });
  el.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && onClick) { e.preventDefault(); onClick(); } });
  el.setAttribute('role', onClick ? 'button' : 'img');
}

// The same for an HTML element: the card sits above its middle. Exported as markCard for pages that draw their own marks.
export function markCard(el, box, tip, content, onClick) { bindBox(el, box, tip, content, onClick); }

// A card's one closed fold for its explanations (docs/language.md, Density 3): how its numbers are counted, caveats,
// arithmetic, sources. The label names what is inside. add(lines) fills it later (a part that loads after the card);
// the fold stays out of sight until it has a line.
let foldSeq = 0;
export function cardFold(label, lines = []) {
  const id = `an-fold-${++foldSeq}`;
  const note = h('div', { class: 'an-method', id, hidden: true });
  const btn = h('button', { type: 'button', class: 'rec-keyline__toggle', 'aria-expanded': 'false', 'aria-controls': id },
    label, h('span', { class: 'rec-fig__chev', 'aria-hidden': 'true' }));
  btn.addEventListener('click', () => { const open = note.hidden; note.hidden = !open; btn.setAttribute('aria-expanded', String(open)); });
  const el = h('div', { class: 'an-fold', hidden: true }, btn, note);
  const add = (more, { first = false } = {}) => {
    const ps = (more || []).filter(Boolean).map((t) => (typeof t === 'string' ? h('p', {}, t) : t));
    if (!ps.length) return;
    if (first) note.prepend(...ps); else note.append(...ps);
    el.hidden = false;
  };
  add(lines);
  return { el, add };
}
function bindBox(el, box, tip, content, onClick) {
  const place = () => { const r = el.getBoundingClientRect(), b = box.getBoundingClientRect(); return [r.left - b.left + r.width / 2, r.top - b.top, r.bottom - b.top]; };
  bindMark(el, tip, () => place()[0], () => place()[1], content, onClick, { focusable: false, below: () => place()[2] });
  if (onClick) el.setAttribute('role', 'button');
}

/* ---------- heat map: rows x columns, the cell's shade is the share missed ---------- */

export function lossColor(missRate) {
  const i = missRate <= 0.05 ? 0 : missRate <= 0.12 ? 1 : missRate <= 0.2 ? 2 : missRate <= 0.3 ? 3 : missRate <= 0.45 ? 4 : 5;
  return { bg: seq(i), fg: onSeq(i), step: i };
}

// The share right on the green ramp: the more he gets right, the deeper the green.
export function rightColor(share) {
  const i = share >= 0.95 ? 5 : share >= 0.88 ? 4 : share >= 0.8 ? 3 : share >= 0.7 ? 2 : share >= 0.55 ? 1 : 0;
  return { bg: seq(i), fg: onSeq(i), step: i };
}

// cols: [{key,label}], rows: [{key,label,cells: {colKey: {right,total,onClick}}}]
export function heatmap(rows, cols, { minN = 3 } = {}) {
  const box = armBuild(h('div', { class: 'chart' }));
  const tip = tooltip(box);
  // A column is at least as wide as its longest header word ("Medium", 45 px at 12 px): the row names' column, which
  // takes its space first, gives way down to its 80 px instead.
  const grid = h('div', { class: 'hm', role: 'table', style: { gridTemplateColumns: `minmax(80px, 220px) repeat(${cols.length}, minmax(48px, 1fr))` } });
  grid.append(h('span', { role: 'columnheader' }), ...cols.map((c) => h('span', { class: 'hm__h', role: 'columnheader' }, c.label)));
  rows.forEach((r, ri) => {
    grid.append(h('span', { class: 'hm__r', role: 'rowheader', title: r.label }, r.label));
    cols.forEach((c, ci) => {
      const cell = r.cells[c.key];
      if (!cell || !cell.total) { grid.append(h('span', { class: 'hm__c hm__c--none', role: 'cell', 'aria-label': 'none' }, '–')); return; }
      const miss = 1 - cell.right / cell.total;
      const few = cell.total < minN;
      const col = few ? { bg: 'var(--fill-quiet)', fg: 'var(--ink-muted)' } : rightColor(1 - miss);
      const b = h('button', { type: 'button', class: 'hm__c b-fade', role: 'cell', style: `background:${col.bg};color:${col.fg};${delay(ri * 50 + ci * 70)}`,
        'aria-label': `${r.label}, ${c.label}: ${cell.right} of ${cell.total} right on the first try` },
      `${pct(cell.right, cell.total)}%`, h('small', {}, `of ${cell.total}`));
      bindBox(b, box, tip, () => [h('strong', {}, `${r.label} · ${c.label}`), h('span', {}, [h('span', { class: 'v' }, `${cell.right} of ${cell.total}`), ' right on the first try', cell.total - cell.right ? ` · ${cell.total - cell.right} missed` : '']), cell.onClick ? act('redo the misses') : null], cell.onClick);
      grid.append(b);
    });
  });
  box.prepend(grid);
  return box;
}

/* A ramp key for the sequential scale, labelled at its ends. */
export function rampKey(low, high, steps = 6) {
  return h('div', { class: 'legend-ramp' }, low, Array.from({ length: steps }, (_, i) => h('i', { style: { background: seq(i) } })), high);
}

/* ---------- columns over time (stacked, 2 px gaps), rising on first view ---------- */

// bars: [{key, label, short, parts: [{key, value, color, name}], detail}]
export function columns(bars, { height = 150, yLabel, onClick, highlightLast, xLabels = true } = {}) {
  const box = armBuild(h('div', { class: 'chart' }));
  const tip = tooltip(box);
  return responsive(box, (w) => {
    const max = Math.max(1, ...bars.map((b) => b.parts.reduce((t, p) => t + p.value, 0)));
    const step = niceStep(max, 3);
    const yMax = Math.ceil(max / step) * step;
    const width = textMeter(box);
    const left = axisLeft(width, [n(yMax)], 34), right = 4, top = 10, bottom = xLabels ? 22 : 6;
    width.done();
    const plotH = height - top - bottom;
    const y = (v) => top + plotH - (v / yMax) * plotH;
    const slot = (w - left - right) / bars.length;
    const bw = Math.min(24, Math.max(3, slot - 3));
    const svg = s('svg', { width: w, height, role: 'group', 'aria-label': yLabel || 'Columns' });
    for (let v = 0; v <= yMax; v += step) {
      svg.append(s('line', { x1: left, x2: w - right, y1: y(v), y2: y(v), class: v === 0 ? 'baseline' : 'gridline' }));
      svg.append(s('text', { x: left - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'ax' }, n(v)));
    }
    const labelEvery = Math.ceil(bars.length / Math.max(2, Math.floor((w - left) / 64)));
    bars.forEach((b, i) => {
      const cx = left + slot * i + slot / 2;
      const g = s('g', {});
      const col = s('g', { class: 'b-rise', style: delay(Math.min(800, i * (700 / bars.length))) });
      let acc = 0;
      const total = b.parts.reduce((t, p) => t + p.value, 0);
      b.parts.forEach((p, j) => {
        if (!p.value) return;
        const y1 = y(acc + p.value), y0 = y(acc);
        const isTop = j === b.parts.length - 1 || b.parts.slice(j + 1).every((q) => !q.value);
        const hgt = Math.max(1, y0 - y1 - (acc > 0 ? 2 : 0));
        const rr = 0;   // square at both ends, like every bar on the hub's charts
        const d = `M${cx - bw / 2},${y1 + hgt} V${y1 + rr} Q${cx - bw / 2},${y1} ${cx - bw / 2 + rr},${y1} H${cx + bw / 2 - rr} Q${cx + bw / 2},${y1} ${cx + bw / 2},${y1 + rr} V${y1 + hgt} Z`;
        col.append(s('path', { d, fill: p.color, opacity: highlightLast && i !== bars.length - 1 ? 0.85 : 1 }));
        acc += p.value;
      });
      g.append(s('rect', { x: left + slot * i, y: top, width: slot, height: plotH, fill: 'transparent', class: 'mark__hit' }), col);
      bindMark(g, tip, () => cx, () => y(total) - 2, () => [h('strong', {}, b.label), ...b.parts.filter((p) => p.value || b.parts.length === 1).map((p) => h('div', {}, h('span', { class: 'k', style: { background: p.color } }), h('span', { class: 'v' }, n(p.value)), ` ${p.name}`)), b.detail ? h('div', {}, b.detail) : null], onClick ? () => onClick(b) : null);
      g.setAttribute('aria-label', `${b.label}: ${b.parts.map((p) => `${p.value} ${p.name}`).join(', ')}`);
      svg.append(g);
      // The last label always shows; a regular one too close to it gives way.
      if (xLabels && (i === bars.length - 1 || (i % labelEvery === 0 && bars.length - 1 - i >= labelEvery))) svg.append(s('text', { x: cx, y: height - 6, 'text-anchor': i === bars.length - 1 && slot < 40 ? 'end' : 'middle', class: 'ax' }, b.short || b.label));
    });
    swapSvg(box, svg);
  });
}

/* ---------- a line over time (accuracy), drawn on first view, crosshair readout ---------- */

// points: [{label, short, value (0-1) | null, n}]
export function lineChart(points, { height = 150, yMin = 0.5, target, targetLabel, color = ROLE.right, name = 'right on the first try' } = {}) {
  const box = armBuild(h('div', { class: 'chart' }));
  const tip = tooltip(box);
  return responsive(box, (w) => {
    const width = textMeter(box);
    const left = axisLeft(width, ['100%'], 34), right = 10, top = 12, bottom = 22;
    width.done();
    const plotH = height - top - bottom;
    const y = (v) => top + plotH - ((v - yMin) / (1 - yMin)) * plotH;
    const slot = (w - left - right) / points.length;
    const x = (i) => left + slot * i + slot / 2;
    const svg = s('svg', { width: w, height, role: 'img', 'aria-label': `Share ${name} by week` });
    for (let v = yMin; v <= 1.0001; v += 0.1) {
      svg.append(s('line', { x1: left, x2: w - right, y1: y(v), y2: y(v), class: Math.abs(v - yMin) < 1e-6 ? 'baseline' : 'gridline' }));
      svg.append(s('text', { x: left - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'ax' }, `${Math.round(v * 100)}%`));
    }
    if (target) {
      svg.append(s('line', { x1: left, x2: w - right, y1: y(target), y2: y(target), class: 'refline refline--accent' }));
      if (targetLabel) svg.append(s('text', { x: w - right, y: y(target) - 6, 'text-anchor': 'end', class: 'lbl-muted lbl-halo lbl-accent' }, targetLabel));
    }
    let d = '';
    points.forEach((p, i) => { if (p.value == null) return; d += `${d && points[i - 1]?.value != null ? 'L' : 'M'}${x(i)},${y(Math.max(yMin, p.value))}`; });
    svg.append(s('path', { d, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', pathLength: 1, class: 'b-draw' }));
    const labelEvery = Math.ceil(points.length / Math.max(2, Math.floor((w - left) / 64)));
    const cross = s('line', { y1: top, y2: top + plotH, stroke: 'var(--axis-baseline)', 'stroke-width': 1, opacity: 0 });
    svg.append(cross);
    points.forEach((p, i) => {
      if (i === points.length - 1 || (i % labelEvery === 0 && points.length - 1 - i >= labelEvery)) svg.append(s('text', { x: x(i), y: height - 6, 'text-anchor': 'middle', class: 'ax' }, p.short || p.label));
      if (p.value == null) return;
      const few = p.n < 10;
      svg.append(s('circle', { cx: x(i), cy: y(Math.max(yMin, p.value)), r: 4, fill: few ? ROLE.paper : color, stroke: few ? color : ROLE.paper, 'stroke-width': 2, class: 'b-fade', style: delay(200 + (i / points.length) * 900) }));
      const hit = s('rect', { x: left + slot * i, y: top, width: slot, height: plotH, fill: 'transparent' });
      bindMark(hit, tip, () => x(i), () => y(Math.max(yMin, p.value)) - 4, () => [h('strong', {}, p.label), h('div', {}, h('span', { class: 'v' }, `${Math.round(p.value * 100)}%`), ` ${name}`), h('div', {}, `${n(p.n)} first tries${few ? ' (too few to trust)' : ''}`)]);
      hit.addEventListener('pointerenter', () => { cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('opacity', 1); });
      hit.addEventListener('pointerleave', () => cross.setAttribute('opacity', 0));
      svg.append(hit);
    });
    swapSvg(box, svg);
  });
}

/* ---------- a segmented bar: one whole split into parts, named underneath ---------- */

// parts: [{name, value, color}]; the names sit under their parts where they fit, the card has the rest.
export function partsBar(parts, { onClick } = {}) {
  const total = parts.reduce((t, p) => t + p.value, 0) || 1;
  const box = armBuild(h('div', { class: 'chart parts' }));
  const tip = tooltip(box);
  const bar = h('div', { class: 'parts__bar', role: 'group', 'aria-label': parts.map((p) => `${p.name} ${p.value}`).join(', ') });
  const names = h('div', { class: 'parts__names', 'aria-hidden': 'true' });
  let i = 0;
  for (const p of parts) {
    if (!p.value) continue;
    const share = p.value / total;
    const seg = h('span', { class: 'parts__seg b-grow', style: `flex:${p.value} 1 0;background:${p.color};${delay(i * 90)}`, tabindex: '0', 'aria-label': `${p.name}: ${p.value}, ${Math.round(share * 100)}%` });
    bindBox(seg, box, tip, () => [h('strong', {}, p.name), h('span', {}, h('span', { class: 'v' }, n(p.value)), ` · ${Math.round(share * 100)}%`), onClick ? act('see these') : null], onClick ? () => onClick(p) : null);
    seg.setAttribute('tabindex', '0');
    bar.append(seg);
    names.append(h('span', { style: { flex: `${p.value} 1 0` } }, share >= 0.12 ? [h('b', {}, `${Math.round(share * 100)}%`), ` ${p.name}`] : ''));
    i += 1;
  }
  box.prepend(bar, names);
  return box;
}

/* ---------- small proportion bars: right and missed out of a whole, with direct labels ---------- */

// rows: [{label, right, of, onClick}]; the bar's full width is `of`, the missed end in the missed colour.
export function shareBars(rows, { what = 'right on the first try' } = {}) {
  const box = armBuild(h('div', { class: 'chart sb' }));
  const tip = tooltip(box);
  rows.forEach((r, i) => {
    const wrong = r.of - r.right;
    const bar = h('span', { class: 'sb__bar b-grow', style: `width:${r.of ? (r.right / r.of) * 100 : 0}%;${delay(i * 140)}` });
    const row = h('div', { class: 'sb__row' }, h('span', { class: 'sb__label' }, r.label), h('span', { class: 'sb__track' }, bar), h('span', { class: 'sb__v' }, `${pct(r.right, r.of)}%`));
    bindBox(row, box, tip, () => [h('strong', {}, r.label), h('div', {}, h('span', { class: 'v' }, `${n(r.right)} of ${n(r.of)}`), ` ${what}`), h('div', {}, `${n(wrong)} missed`), r.onClick ? act('practice these') : null], r.onClick);
    row.setAttribute('tabindex', '0');
    box.append(row);
  });
  return box;
}

/* ---------- a striped bar: one stripe per question, oldest first ---------- */

// results: [1|0, ...] in the order he met the questions; scale: the most questions any row in the list has. Wide enough
// and each question is its own stripe (green right, red missed) so a run of misses or a late clean streak shows; too
// dense for that and the stripes merge into two solid parts, right then missed. Square ends both sides.
export function stripeBar(results, scale, { label } = {}) {
  const box = h('span', { class: 'stripes', role: 'img', 'aria-label': label || `${results.filter(Boolean).length} of ${results.length} right on the first try` });
  const n0 = results.length;
  return responsive(box, (w) => {
    const per = w / Math.max(1, scale);
    const width = Math.max(2, per * n0);
    const svg = s('svg', { width: Math.ceil(width), height: 12, class: 'b-grow' });
    if (per >= 3) {
      const gap = per >= 6 ? 2 : 1;
      results.forEach((r, i) => svg.append(s('rect', { x: i * per, y: 0, width: Math.max(1, per - gap), height: 12, class: r ? 'stripe stripe--r' : 'stripe stripe--m' })));
    } else {
      const right = results.filter(Boolean).length;
      const rw = (right / Math.max(1, n0)) * width;
      if (right) svg.append(s('rect', { x: 0, y: 0, width: Math.max(1, rw - (right < n0 ? 1 : 0)), height: 12, class: 'stripe stripe--r' }));
      if (right < n0) svg.append(s('rect', { x: rw + 1, y: 0, width: Math.max(1, width - rw - 1), height: 12, class: 'stripe stripe--m' }));
    }
    box.replaceChildren(svg);
  });
}

/* ---------- value bars: one amount per row, longest first, the amount at the bar's end ---------- */

// rows: [{key, label, hint, value, display, color, detail, onClick}]; display is what the end says ("6.6 points").
export function valueBars(rows, { what = 'open it' } = {}) {
  const box = armBuild(h('div', { class: 'chart vb' }));
  const tip = tooltip(box);
  const max = Math.max(1e-9, ...rows.map((r) => r.value));
  rows.forEach((r, i) => {
    const row = h('div', { class: 'vb__row', tabindex: '0', 'aria-label': `${r.label}: ${r.full || r.display}` },
      h('span', { class: 'vb__name' }, r.label, r.hint ? h('span', { class: 'vb__hint' }, r.hint) : null),
      h('span', { class: 'vb__track' }, h('span', { class: 'vb__bar b-grow', style: `width:${Math.max(0.6, (r.value / max) * 100)}%;background:${r.color || ROLE.ink};${delay(i * 70)}` })),
      h('span', { class: 'vb__v' }, r.display));
    bindBox(row, box, tip, () => [h('strong', {}, r.label), h('div', {}, h('span', { class: 'v' }, r.full || r.display)), r.detail ? h('div', {}, r.detail) : null, r.onClick ? act(what) : null], r.onClick);
    row.setAttribute('tabindex', '0');
    box.append(row);
  });
  return box;
}

/* ---------- mini columns: a share per category, one column each ---------- */

// rows: [{label, right, of, onClick}]; height is the share right; the empty part of the track is the share missed.
export function shareColumns(rows, { height = 74 } = {}) {
  const box = armBuild(h('div', { class: 'chart sc' }));
  const tip = tooltip(box);
  const grid = h('div', { class: 'sc__grid', style: { gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))`, height: `${height}px` } });
  const labels = h('div', { class: 'sc__labels', style: { gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` } });
  rows.forEach((r, i) => {
    const share = r.of ? r.right / r.of : 0;
    // The green rises inside an empty column: the empty part is what he missed.
    const col = h('span', { class: 'sc__col', tabindex: '0', 'aria-label': `${r.label}: ${r.right} of ${r.of} right on the first try` },
      h('span', { class: 'sc__right b-rise', style: `height:${share * 100}%;${delay(i * 110)}` }));
    bindBox(col, box, tip, () => [h('strong', {}, r.label), h('div', {}, h('span', { class: 'v' }, `${pct(r.right, r.of)}%`), ` right on the first try · ${n(r.right)} of ${n(r.of)}`), r.onClick ? act('practice these') : null], r.onClick);
    grid.append(col);
    labels.append(h('span', {}, h('b', {}, `${pct(r.right, r.of)}%`), h('span', {}, r.label)));
  });
  box.append(grid, labels);
  return box;
}

/* ---------- a calendar of days, shaded by how much ---------- */

// days: {YYYY-MM-DD: count}; draws as many whole weeks as fit, ending this week.
export function calendar(days, { localDay, label = 'questions', steps = [8, 20, 40, 70] } = {}) {
  const content = h('div');
  const box = armBuild(h('div', { class: 'chart calbox' }, content));
  const tip = tooltip(box);
  return responsive(box, (wpx) => {
    const nWeeks = Math.max(8, Math.min(26, Math.floor((wpx + 3) / 17)));
    const now = new Date(); now.setHours(0, 0, 0, 0); now.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const start = new Date(now); start.setDate(now.getDate() - (nWeeks - 1) * 7);
    const grid = h('div', { class: 'cal', role: 'img', style: { gridTemplateColumns: `repeat(${nWeeks}, 14px)` } });
    let active = 0, streak = 0, counting = true;
    const todayKey = localDay(new Date());
    const cells = [];
    for (let i = 0; i < nWeeks * 7; i++) { const d = new Date(start); d.setDate(start.getDate() + i); cells.push(d); }
    cells.forEach((d, i) => {
      const k = localDay(d);
      const v = days[k] || 0;
      const future = k > todayKey;
      if (!future && v) active += 1;
      const lvl = v === 0 ? 0 : v < steps[0] ? 1 : v < steps[1] ? 2 : v < steps[2] ? 3 : v < steps[3] ? 4 : 5;
      const cell = h('i', { class: (future ? 'future ' : '') + 'b-fade', style: `${lvl ? `background:${seq(lvl)};` : ''}${delay(Math.floor(i / 7) * 40)}` });
      if (!future) bindBox(cell, box, tip, () => [h('strong', {}, d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })), h('span', {}, h('span', { class: 'v' }, n(v)), ` ${label}`)]);
      grid.append(cell);
    });
    for (let i = cells.length - 1; i >= 0 && counting; i--) {
      const k = localDay(cells[i]);
      if (k > todayKey) continue;
      if (days[k]) streak += 1; else if (k !== todayKey) counting = false;
    }
    grid.setAttribute('aria-label', `Practice on ${active} of the last ${nWeeks * 7} days`);
    content.replaceChildren(h('p', { class: 'chart-cap' }, `${active} ${active === 1 ? 'day' : 'days'} with practice in the last ${nWeeks} weeks${streak > 1 ? ` · ${streak} days in a row now` : ''}`), grid,
      rampKey('Fewer', `More ${label}`));
  });
}
