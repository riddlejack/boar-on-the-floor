// Night shift: the warm dark palette (tokens.css, :root[data-night]). Kept on this device, not with the other settings,
// so the phone in bed and the laptop can differ. Switching only changes colours: nothing is redrawn, so a wall or a
// question in progress stays where it is. The same key is read by web/night.js before the first paint.
import { h, icon } from './dom.js';

const KEY = 'boar.night.v1';
const root = document.documentElement;
export const isNight = () => root.hasAttribute('data-night');

function apply(on) {
  // Everything changes at once: controls that fade their colours would otherwise lag the page behind them.
  root.toggleAttribute('data-night-switch', true);
  root.toggleAttribute('data-night', on);
  void root.offsetHeight;
  requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute('data-night-switch')));
  document.querySelector('meta[name="theme-color"]').content = on ? '#15120F' : '#F3F4F0';
  document.querySelector('meta[name="color-scheme"]').content = on ? 'dark' : 'light';
  for (const b of document.querySelectorAll('[data-night-toggle]')) paint(b);
}
export function setNight(on) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* blocked: it lasts until the page closes */ }
  apply(on);
}
function paint(b) {
  b.setAttribute('aria-pressed', String(isNight()));
  const end = b.querySelector('.navlink__end');
  if (end) end.textContent = isNight() ? 'On' : 'Off';
}
// The toggle: a row in the sidebar (full) or an icon in the phone's top bar.
export function nightToggle(full) {
  const b = full
    ? h('button', { type: 'button', class: 'navlink', 'data-night-toggle': '' }, icon('moon'), h('span', { class: 'navlink__t' }, 'Night shift'), h('span', { class: 'navlink__end', 'aria-hidden': 'true' }))
    : h('button', { type: 'button', class: 'topbar__icon', 'data-night-toggle': '', 'aria-label': 'Night shift' }, icon('moon', 22));
  b.addEventListener('click', () => setNight(!isNight()));
  paint(b);
  return b;
}
addEventListener('storage', (e) => { if (e.key === KEY) apply(e.newValue === 'on'); });
