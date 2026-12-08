// The episode as aired, opened in place. A snippet under an answer is a few lines of web/tx/<ep>.json (the build
// writes those and gives every snippet its line range), so clicking it opens the whole episode in a dialog, scrolled to
// those lines and marked in yellow. Episodes are fetched as soon as one of their snippets is drawn, so the dialog has
// the text by the time it is asked for.
import { h, sheet } from './dom.js';
import { D, epShort } from './data.js';

const cache = new Map();     // ep -> Promise<string[]>
const ready = new Map();     // ep -> string[]

export function prefetch(ep) {
  if (!ep || !D.ep[ep] || cache.has(ep)) return cache.get(ep) || null;
  const p = fetch(`tx/${ep}.json`).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then((d) => { const lines = Array.isArray(d.lines) ? d.lines : []; ready.set(ep, lines); return lines; })
    .catch((e) => { cache.delete(ep); throw e; });
  cache.set(ep, p);
  p.catch(() => {});
  return p;
}

// A caption can hold two speakers, the second after a dash: one row each, as the snippets show them.
const rows = (line) => line.replace(/(^|\s)-(?!-)\s*(?=\S)/g, (m, lead, at) => (at === 0 ? '— ' : '\n— '));

// o: { from, to } the lines to mark (0-based, inclusive); { hitFrom, hitTo } the line in question within them.
export function openTranscript(ep, o = {}) {
  if (!D.ep[ep]) return;
  const e = D.ep[ep];
  const sh = sheet({ title: `${epShort(ep)}${e.title ? ` · ${e.title}` : ''}`, doneLabel: 'Close' });
  sh.el.classList.add('sheet--tx');
  sh.body.tabIndex = 0;
  sh.body.classList.add('tx');
  const paint = (lines) => {
    const has = Number.isInteger(o.from) && Number.isInteger(o.to);
    let first = null;
    const nodes = lines.map((line, i) => {
      const on = has && i >= o.from && i <= o.to;
      const hit = on && Number.isInteger(o.hitFrom) && i >= o.hitFrom && i <= o.hitTo;
      const p = h('p', { class: `tx__l${on ? ' tx__l--on' : ''}${hit ? ' tx__l--hit' : ''}` }, rows(line));
      if (on && !first) first = p;
      return p;
    });
    sh.body.replaceChildren(h('p', { class: 'tx__about' }, 'The episode as aired, from its captions. They name a speaker only now and then; a dash is a change of speaker.'), ...nodes);
    if (first) {
      // the marked lines a third of the way down, so what led up to them is in view
      const place = () => { sh.body.scrollTop = Math.max(0, first.offsetTop - sh.body.offsetTop - sh.body.clientHeight / 3); };
      place();
      requestAnimationFrame(place);
    }
    sh.body.focus({ preventScroll: true });
  };
  if (ready.has(ep)) { paint(ready.get(ep)); return; }
  sh.body.replaceChildren(h('p', { class: 'tx__about' }, 'Opening the episode.'));
  prefetch(ep).then((lines) => { if (sh.el.isConnected) paint(lines); })
    .catch((err) => {
      if (!sh.el.isConnected) return;
      const msg = /404/.test(err.message)
        ? 'Full episode transcripts are not bundled in the public build. Set BOAR_TRANSCRIPTS and run tools/build.py locally to enable the episode reader.'
        : `The episode could not be loaded (${err.message}).`;
      sh.body.replaceChildren(h('p', { class: 'tx__about' }, msg));
    });
}

// Make a snippet open its episode: click, Enter or Space. Returns el.
export function opens(el, ep, o) {
  if (!ep || !D.ep[ep] || !o || !Number.isInteger(o.from)) return el;
  prefetch(ep);
  el.classList.add('scriptq__go');
  el.setAttribute('role', 'button');
  el.tabIndex = 0;
  el.title = 'Open the episode at these lines';
  const go = (ev) => {
    // selecting text in the snippet is not a click on it
    if (ev.type === 'click' && String(window.getSelection && window.getSelection()).trim()) return;
    openTranscript(ep, o);
  };
  el.addEventListener('click', go);
  el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); go(ev); } });
  return el;
}
