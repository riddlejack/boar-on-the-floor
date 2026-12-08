// Settings: how questions are put, what is in play, how often misses come back (change 6), the bench (change 5), and
// reset with an in-page confirmation (POST /api/reset). Laid out as Study Hub's disclosure rows: a name and what it
// does on the left, the control on the right.
import { h, segmented, dropdown, chip } from '../dom.js';
import * as store from '../store.js';
import * as L from '../logic.js';
import { D, CATS, CAT_KEYS } from '../data.js';
import { isNight, setNight } from '../night.js';

function row(title, desc, ...controls) {
  return h('div', { class: 'setrow' }, h('div', { class: 'setrow__text' }, h('h3', { class: 'setrow__t' }, title), desc ? h('p', { class: 'setrow__d' }, desc) : null),
    h('div', { class: 'setrow__ctl' }, ...controls));
}

// "iPhone, 34 answers, last today at 12:40 PM" for each device heard from.
function devices() {
  const list = store.devices();
  if (!list.length) return `This is ${store.DEVICE}. None heard from yet.`;
  const when = (at) => { const t = new Date(at), day = L.dayKey(at);
    return day === L.dayKey(Date.now()) ? `today at ${t.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : t.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
  return list.map((d) => h('span', { class: 'setrow__dev' }, `${d.dev}: last answer ${when(d.at)}`));
}

export function settings({ show, render }) {
  const st = store.S();
  const set = (patch) => { store.setS(patch); render(); };
  const resetBox = h('div', { class: 'setreset' });
  const ask = () => {
    const all = h('button', { type: 'button', class: 'btn', id: 'reset-ask' }, 'Reset progress');
    all.addEventListener('click', confirm);
    resetBox.replaceChildren(all);
  };
  const confirm = () => {
    const yes = h('button', { type: 'button', class: 'btn danger', id: 'reset-confirm' }, 'Reset everything');
    const no = h('button', { type: 'button', class: 'btn ghost', id: 'reset-cancel' }, 'Keep it');
    const msg = h('p', { class: 'q__hint', 'aria-live': 'polite' });
    resetBox.replaceChildren(h('div', { class: 'confirm' },
      h('p', {}, 'This clears every answer, the attempt log, list times, walls, best runs and the retired list, on the server. Settings stay. It cannot be undone.'),
      h('div', { class: 'run__actions' }, yes, no), msg));
    no.addEventListener('click', ask);
    yes.addEventListener('click', async () => {
      yes.disabled = true;
      msg.textContent = 'Resetting.';
      try { await store.reset('all'); msg.textContent = 'Done.'; setTimeout(() => render(), 400); } catch (e) { msg.textContent = `The server did not answer (${e.message}). Nothing was reset.`; yes.disabled = false; }
    });
    no.focus();
  };
  ask();
  const benchN = D.facts.filter((f) => f.tier === 'bench').length;
  show(h('div', { class: 'pg pg--one' },
    h('header', { class: 'phead' }, h('div', { class: 'phead__row' }, h('div', { class: 'phead__text' }, h('h1', { class: 'phead__title' }, 'Settings'),
      h('p', { class: 'phead__sub' }, 'These apply everywhere. Cold Read, Mixed and Boar on the Floor also show the question settings above their questions.')))),
    h('section', { class: 'card' }, h('div', { class: 'card__header' }, h('h2', { class: 'card__title' }, 'Questions')),
      row('Register', 'How a fact is put. Cryptic falls back to oblique, and oblique to plain, where a fact has no such form.',
        segmented([['plain', 'Plain'], ['oblique', 'Oblique'], ['cryptic', 'Cryptic']], st.reg, (v) => set({ reg: v }), 'Register')),
      row('Name the episode', 'After a fact or a line, place it on the episode grid too. Right only if both are.',
        segmented([['off', 'Off'], ['on', 'On']], st.nameEp ? 'on' : 'off', (v) => set({ nameEp: v === 'on' }), 'Name the episode')),
      row('Include the bench', `Bench questions are the weaker ones and stay out by default. ${benchN ? `${benchN} in the data now.` : 'None in the data now.'}`,
        segmented([['off', 'Off'], ['on', 'On']], st.bench ? 'on' : 'off', (v) => set({ bench: v === 'on' }), 'Include the bench')),
      row('Seasons', 'Which seasons facts, lines and events come from.',
        dropdown({ label: 'Seasons', multi: true, value: st.seasons.length === 4 ? [] : st.seasons.map(String), allLabel: 'All',
          options: [1, 2, 3, 4].map((k) => ({ key: String(k), label: `Season ${k}`, swatch: `var(--s${k})` })),
          onChange: (keys) => set({ seasons: keys.length ? keys.map(Number).sort() : [1, 2, 3, 4] }) })),
      row('Minimum depth', '1 is well known. 5 is a freeze-frame detail.',
        segmented([1, 2, 3, 4, 5].map((k) => [String(k), String(k)]), String(st.depth), (v) => set({ depth: +v }), 'Minimum depth')),
      row('Categories', 'Which kinds of fact. None chosen means all.',
        dropdown({ label: 'Categories', multi: true, value: st.cats, allLabel: 'All',
          options: CAT_KEYS.filter((k) => D.facts.some((f) => f.cat === k)).map((k) => ({ key: k, label: CATS[k] })),
          onChange: (keys) => set({ cats: keys.length === CAT_KEYS.length ? [] : keys }) }))),
    h('section', { class: 'card' }, h('div', { class: 'card__header' }, h('h2', { class: 'card__title' }, 'Review')),
      row('How soon misses return', 'A missed item comes back in the same session after this many other items. The exact number is drawn at random each time, so misses do not return in the order you made them.',
        segmented([['soon', '10 to 18'], ['later', '25 to 40'], ['far', '50 to 80'], ['due', 'Not this session']], L.RETURNS[st.returns] !== undefined ? st.returns : L.RETURN_DEFAULT, (v) => set({ returns: v }), 'How soon misses return')),
      row('Review load', 'How soon items you got right come back. Relaxed stretches every interval by 1.75, heavy halves them. Applies from the next answer.',
        segmented([['relaxed', 'Relaxed'], ['standard', 'Standard'], ['heavy', 'Heavy']], st.load, (v) => set({ load: v }), 'Review load'))),
    h('section', { class: 'card' }, h('div', { class: 'card__header' }, h('h2', { class: 'card__title' }, 'Display')),
      row('Night shift', 'A warm dark screen. Kept on this device only.',
        segmented([['off', 'Off'], ['on', 'On']], isNight() ? 'on' : 'off', (v) => { setNight(v === 'on'); render(); }, 'Night shift'))),
    h('section', { class: 'card' }, h('div', { class: 'card__header' }, h('h2', { class: 'card__title' }, 'Progress')),
      row('Saving', 'Every answer goes to the server. If it cannot be reached, answers wait on this device and go when it answers again.', h('span', { class: 'setrow__v' }, store.status().text)),
      row('Your devices', 'Every device shares one record, and picks up the others’ answers within seconds of being on screen. If one was off the tailnet, open the site on it once and its answers go.',
        h('span', { class: 'setrow__v' }, devices())),
      row('Retired items', `${store.retiredSet().size} retired. Record lists them, with a way to bring each one back.`, h('a', { class: 'btn', href: '#/record?show=retired' }, 'See the list')),
      row('Reset', null, resetBox))));
}
