// Feedback: the log of his notes. A note is about one card (written from the card's "Note" button) or general
// (written here). They are kept on the server; scripts/notes.py reads the open ones and marks them done with what was
// changed, which shows here under the note.
import { h, segmented } from '../dom.js';
import * as store from '../store.js';
import { noteRow, empty, keysHint, onCleanup } from '../play.js';

export async function feedback({ show, stale }) {
  let filter = 'open';
  const list = h('div', { class: 'notes' });
  const count = h('span', { class: 'run__l' });
  const ta = h('textarea', { class: 'notebox__ta', id: 'fb-text', rows: '4', 'aria-label': 'Feedback',
    placeholder: 'A change, a bug, a feature. For one card, use Note on the card itself.' });
  const save = h('button', { type: 'button', class: 'btn primary', id: 'fb-save' }, 'Save');
  const msg = h('span', { class: 'q__hint', 'aria-live': 'polite' });
  const bar = h('div', { class: 'notes__bar' });
  const from = store.lastPage();

  function paint() {
    const all = store.allNotes().slice().reverse();
    const open = all.filter((n) => n.status !== 'done'), done = all.filter((n) => n.status === 'done');
    bar.replaceChildren(segmented([['open', `Open · ${open.length}`], ['done', `Done · ${done.length}`], ['all', `All · ${all.length}`]], filter,
      (v) => { filter = v; paint(); }, 'Which notes'), count);
    const rows = filter === 'open' ? open : filter === 'done' ? done : all;
    list.replaceChildren(...(rows.length ? rows.map((n) => noteRow(n, { withCard: true, onChange: paint }))
      : [empty(filter === 'done' ? 'Nothing marked done yet.' : 'No notes yet. Write one above, or use Note on any card once it is answered.')]));
  }
  function doSave() {
    if (!ta.value.trim()) { ta.focus(); return; }
    store.addNote({ text: ta.value, route: from && from !== '#/feedback' ? from : '#/feedback' });
    ta.value = '';
    msg.textContent = 'Saved.';
    filter = 'open';
    paint();
  }
  save.addEventListener('click', doSave);
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); doSave(); } });
  onCleanup(store.onNotes(() => { if (!stale()) paint(); }));

  paint();
  show(h('div', { class: 'pg pg--one' },
    h('header', { class: 'phead' }, h('div', { class: 'phead__row' }, h('div', { class: 'phead__text' }, h('h1', { class: 'phead__title' }, 'Feedback'),
      h('p', { class: 'phead__sub' }, 'What should change: about one card, or about the site. Everything here is kept as a log to work through.')))),
    h('div', { class: 'notebox notebox--page' }, ta, h('div', { class: 'notebox__row' }, save, msg, keysHint('Ctrl or ⌘ + Enter to save'))),
    bar, list));
  store.loadNotes();
}
