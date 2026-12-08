// Progress. The server is the store (server/app.py): GET /api/state on load, one POST per answer with the item's new
// scheduling state. Sends that fail wait in a small queue in localStorage (logic.js: qAdd, qReady, qAck) and go with
// /api/attempts when the server answers again; the last state read is kept too, so the app opens off the tailnet.
// Nothing here blocks: the sidebar's dot says "Saved", "Saving" or "Not saved yet".
//
// Other devices: pull() asks the server every few seconds while the page is on screen, and at once when it comes back
// to it, whether anything has changed (a token, so "no" is one line), and takes the new state if so. Pages hear of it
// through onSync. Each answer carries the state it was graded from, so the server can count two devices' answers to
// one item.
//
// An answer is recorded the moment it is given, but held: "I was right" can still change it (regrade), and it is sent
// when he moves on (release), so an overturn never logs two attempts.
import * as L from './logic.js';

const QKEY = 'boar.queue.v1';
const SKEY = 'boar.state.v1';
export const DEVICE = L.deviceName(navigator.userAgent, navigator.maxTouchPoints || 0);
const HDR = { 'Content-Type': 'application/json', 'X-Boar': '1', 'X-Boar-Dev': DEVICE };
const PULL_MS = 8000;
const WAIT_MS = 15000;   // a request a phone lost while asleep never ends by itself

let items = {};          // id -> {b, d, n, r, t, pe?, px?, pn?}
let kv = {};             // key -> {value, t}
let queue = L.emptyQueue();
let rev = '', nrev = ''; // the server's tokens for the state and the notes held here
let log = [];            // today's attempts on every device: [at, item, kind, mode, right, near, how, ms, cid, dev]
let devs = [];           // [device, answers, last at]
let version = '', newer = false;   // the server's version when the page loaded; whether it has changed since
let gen = 0;             // counts what is done here, so a state read meanwhile is not laid over it
let pulling = false, pullAgain = 0;
let online = true;       // the last request reached the server
let busy = false;
let retry = 0;
const listeners = new Set();

const now = () => Date.now();
const read = (k) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or blocked: play on */ } };
const saveQueue = () => write(QKEY, queue);
let snapTimer = 0;
const saveSnap = () => { clearTimeout(snapTimer); snapTimer = setTimeout(() => write(SKEY, { items, kv, log, at: now() }), 400); };
const midnight = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
// A fetch that gives up, so nothing waits on it for ever.
async function ask(path, opts = {}) {
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(), WAIT_MS);
  try {
    const res = await fetch(path, Object.assign({ cache: 'no-store', headers: { 'X-Boar-Dev': DEVICE }, signal: c.signal }, opts));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally { clearTimeout(timer); }
}

/* ---------- boot ---------- */

export async function boot() {
  const q = read(QKEY);
  if (q && Array.isArray(q.a)) queue = { a: q.a, kv: q.kv || {} };
  // Anything still held from a page that closed mid-answer goes now.
  queue = L.qRelease(queue);
  let state = null;
  try {
    state = await ask(`api/state?rev=&since=${midnight()}`);
    online = true;
    version = state.version || '';
  } catch {
    online = false;
    state = read(SKEY);
  }
  take(state);
  saveSnap();
  emit();
  flush();
  addEventListener('online', wake);
  addEventListener('focus', wake);
  addEventListener('pageshow', (e) => { if (e.persisted) wake(); });
  addEventListener('hashchange', () => pull());
  addEventListener('pagehide', beacon);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') beacon(); else wake(); });
  setInterval(() => { if (L.qCount(queue)) flush(); if (pendingNotes.length) flushNotes(); }, 30000);
  setInterval(() => { if (document.visibilityState === 'visible') pull(); }, PULL_MS);
  addEventListener('hashchange', (e) => { try { prevHash = new URL(e.oldURL).hash; } catch { /* keep the last one */ } });
  bootNotes();
}

// The state as the server has it, with what waits here laid over it.
function take(state) {
  items = L.mergeItems(state && state.items, queue.a);
  kv = Object.assign({}, state && state.kv);
  for (const [k, v] of Object.entries(queue.kv)) if (!kv[k] || v.t >= kv[k].t) kv[k] = v;
  if (state && state.rev) rev = state.rev;
  if (state && state.nrev) nrev = state.nrev;
  if (state && Array.isArray(state.log)) log = state.log;
  if (state && Array.isArray(state.devs)) devs = state.devs;
}

/* ---------- the other devices ---------- */

const syncListeners = new Set();
// fn({ items: the ids that changed, kv: the keys that did }), after another device's answers have come in.
export function onSync(fn) { syncListeners.add(fn); return () => syncListeners.delete(fn); }
export const outdated = () => newer;

// The page is on screen again, or the network is: send what waited, then ask what is new.
let woke = 0;
function wake() {
  if (now() - woke < 800) return;
  woke = now();
  retry = 0;
  flushNotes();
  flush().finally(() => pull());
}

export async function pull() {
  if (pulling) return;
  pulling = true;
  const g = gen, was = online;
  try {
    const st = await ask(`api/state?rev=${encodeURIComponent(rev)}&since=${midnight()}`);
    online = true;
    if (version && st.version && st.version !== version) newer = true;
    if (!version) version = st.version || '';
    if (st.nrev && st.nrev !== nrev) { nrev = st.nrev; loadNotes(); }
    if (!st.same) {
      if (g !== gen) { clearTimeout(pullAgain); pullAgain = setTimeout(pull, 600); return; }   // something was answered here meanwhile
      const bi = items, bk = kv, bl = log.length;
      take(st);
      const ids = new Set(), keys = new Set();
      for (const id of new Set(Object.keys(bi).concat(Object.keys(items)))) if (((bi[id] || {}).t || 0) !== ((items[id] || {}).t || 0)) ids.add(id);
      for (const k of new Set(Object.keys(bk).concat(Object.keys(kv)))) if (((bk[k] || {}).t || 0) !== ((kv[k] || {}).t || 0)) keys.add(k);
      saveSnap();
      if (ids.size || keys.size || log.length !== bl) for (const fn of [...syncListeners]) { try { fn({ items: ids, kv: keys }); } catch (e) { console.error(e); } }
    }
    if (!was) flush();
  } catch { online = false; } finally {
    pulling = false;
    emit();
  }
}

// Today's answers in a mode, on every device, oldest first: [{ cid, right, near, own (given on this page) }].
export function todayRows(mode) {
  const from = midnight(), have = new Set(log.map((r) => r[8]));
  const rows = log.filter((r) => r[0] >= from && r[3] === mode).map((r) => ({ at: r[0], cid: r[8], right: !!r[4], near: !!r[5] }))
    .concat(queue.a.filter((a) => a.log !== false && a.mode === mode && a.at >= from && !have.has(a.cid)).map((a) => ({ at: a.at, cid: a.cid, right: a.right, near: a.near })));
  return rows.sort((a, b) => a.at - b.at).map((r) => Object.assign(r, { own: String(r.cid || '').indexOf(`-${PAGE}-`) >= 0 }));
}
// [{ dev, n, at }], the one heard from last first.
export const devices = () => devs.map(([dev, n, at]) => ({ dev, n, at }));

/* ---------- reading ---------- */

export const item = (id) => items[id] || null;
export const allItems = () => items;
export function getKv(key, dflt) { const v = kv[key]; return v && v.value != null ? v.value : dflt; }

/* ---------- settings ---------- */

export const DEFAULTS = { reg: 'oblique', nameEp: false, seasons: [1, 2, 3, 4], depth: 1, cats: [], bench: false,
  returns: 'later', load: 'standard', rcClues: false, rcStrict: true, sidesDeck: 'people', sidesFront: 'role',
  sidesClues: false, sidesSeasons: [1, 2, 3, 4], sidesCat: '', placeW: 3, bcScope: 'both',
  contScope: 'episode', contKey: '', contSize: 5, mixKinds: ['fact', 'list', 'quote', 'person', 'poorly', 'beat'] };

export function S() {
  const st = Object.assign({}, DEFAULTS, getKv('settings', {}));
  if (!Array.isArray(st.seasons) || !st.seasons.length) st.seasons = [1, 2, 3, 4];
  if (!Array.isArray(st.sidesSeasons) || !st.sidesSeasons.length) st.sidesSeasons = [1, 2, 3, 4];
  if (!Array.isArray(st.cats)) st.cats = [];
  if (!Array.isArray(st.mixKinds) || !st.mixKinds.length) st.mixKinds = DEFAULTS.mixKinds.slice();
  return st;
}
export function setS(patch) { setKv('settings', Object.assign({}, getKv('settings', {}), patch)); }

/* ---------- how a page was left on this device (its filters, its order); never sent anywhere ---------- */

const PREF = 'boar.view.v1';
let prefs = null;
export function pref(key, dflt) {
  if (!prefs) prefs = read(PREF) || {};
  return Object.assign({}, dflt, prefs[key]);
}
export function setPref(key, patch) {
  if (!prefs) prefs = read(PREF) || {};
  prefs[key] = Object.assign({}, prefs[key], patch);
  write(PREF, prefs);
}

/* ---------- retired ---------- */

export const retiredSet = () => new Set(getKv('retired', []));
export const isRetired = (id) => retiredSet().has(id);
export function retire(id) { const r = getKv('retired', []); if (r.indexOf(id) < 0) setKv('retired', r.concat(id)); }
export function restore(id) { setKv('retired', getKv('retired', []).filter((x) => x !== id)); }

/* ---------- writing ---------- */

let lastT = 0;
const stamp = () => { lastT = Math.max(now(), lastT + 1); return lastT; };

export function setKv(key, value) {
  const t = Math.max(stamp(), ((kv[key] && kv[key].t) || 0) + 1);
  kv[key] = { value, t };
  gen++;
  queue = L.qKv(queue, key, value, t);
  saveQueue(); saveSnap(); emit();
  flush();
}

let seq = 0;
const PAGE = Math.random().toString(36).slice(2, 10).padEnd(8, '0');     // this page load
const cid = () => `${now().toString(36)}-${PAGE}-${(++seq).toString(36)}`;

// Grade an item and log the attempt (held until release). Returns a token for regrade().
// o: { kind, mode, how ('hard' or null), place ('exact'|'near'|'miss'|undefined), reg, second, ms, near, log }
// grade: false logs the attempt and leaves the item's schedule alone (Continuity's placements, a whole order).
export function record(id, right, o = {}) {
  gen++;
  if (o.grade === false) {
    const t = stamp();
    const a = { cid: cid(), at: t, item: id, kind: o.kind || 'fact', mode: o.mode || 'practice', right: !!right, near: !!o.near,
      how: L.encodeHow({ reg: o.reg, place: o.place, hard: o.how === 'hard', second: o.second }) || undefined };
    queue = L.qAdd(queue, a, { hold: !!o.hold });
    saveQueue(); emit();
    if (!o.hold) flush();
    return { cid: a.cid, id, prev: null, o };
  }
  const prev = items[id] ? Object.assign({}, items[id]) : null;
  const st = S();
  const t = stamp();
  const r = L.grade(prev, right, t, o.how || undefined, L.loadScale(st.load));
  if (o.place) {
    r.pe = (r.pe || 0) + 1;
    if (o.place === 'exact') r.px = (r.px || 0) + 1;
    else if (o.place === 'near') r.pn = (r.pn || 0) + 1;
  }
  if (prev && (prev.t || 0) >= r.t) r.t = prev.t + 1;
  items[id] = r;
  const a = { cid: cid(), at: t, item: id, kind: o.kind || 'fact', mode: o.mode || 'practice', right: !!right, near: !!o.near,
    how: L.encodeHow({ reg: o.reg, place: o.place, hard: o.how === 'hard', second: o.second }) || undefined,
    ms: o.ms != null ? Math.round(o.ms) : undefined, state: r, base: L.baseOf(prev) };
  if (o.log === false) a.log = false;
  queue = L.qAdd(queue, a, { hold: true });
  saveQueue(); saveSnap(); emit();
  return { cid: a.cid, id, prev, o };
}

// "I was right" / "I was wrong": put the item back as it was and grade it again; the held attempt changes in place.
export function regrade(token, right, near) {
  gen++;
  const last = items[token.id];
  if (token.prev) items[token.id] = Object.assign({}, token.prev); else delete items[token.id];
  const st = S();
  const t = stamp();
  const r = L.grade(token.prev, right, t, token.o.how || undefined, L.loadScale(st.load));
  if (token.o.place) {
    r.pe = (r.pe || 0) + 1;
    if (token.o.place === 'exact') r.px = (r.px || 0) + 1;
    else if (token.o.place === 'near') r.pn = (r.pn || 0) + 1;
  }
  items[token.id] = r;
  const how = L.encodeHow({ reg: token.o.reg, place: token.o.place, hard: token.o.how === 'hard', second: token.o.second, flip: true });
  queue = L.qUpdate(queue, token.cid, { right: !!right, near: !!near, how, state: r });
  // Released already (he moved on and came back to it): it goes again, the server keeps the first by cid, so a second
  // row with its own cid records the flip.
  if (!queue.a.some((x) => x.cid === token.cid)) {
    queue = L.qAdd(queue, { cid: cid(), at: t, item: token.id, kind: token.o.kind || 'fact', mode: token.o.mode || 'practice', right: !!right, near: !!near, how, state: r, base: L.baseOf(last), log: false }, { hold: false });
  }
  saveQueue(); saveSnap(); emit();
  return token;
}

// He moved on: everything held may go.
export function release() {
  if (!queue.a.some((x) => x.hold)) return;
  queue = L.qRelease(queue);
  saveQueue();
  flush();
}

/* ---------- sending ---------- */

async function post(path, body, keepalive) {
  const out = await ask(path, { method: 'POST', headers: HDR, body: JSON.stringify(body), keepalive: !!keepalive });
  if (out.prev && out.prev === rev) rev = out.rev;      // only this device has written since: nothing to fetch
  return out;
}
// The server has these attempts: off the queue, and into today's log.
function sent(batch) {
  gen++;
  const have = new Set(log.map((r) => r[8]));
  for (const a of batch) if (a.log !== false && !have.has(a.cid)) log.push([a.at, a.item, a.kind, a.mode, a.right ? 1 : 0, a.near ? 1 : 0, a.how || null, a.ms ?? null, a.cid, DEVICE]);
  queue = L.qAck(queue, batch.map((x) => x.cid));
  saveQueue();
}

let retryTimer = 0;
let again = false;      // a flush was asked for while one was running: run once more when it ends
export async function flush() {
  if (busy) { again = true; return; }
  busy = true;
  emit();
  try {
    for (;;) {
      const batch = L.qReady(queue, 200);
      if (!batch.length) break;
      await post('api/attempts', { attempts: batch });
      sent(batch);
    }
    for (const [key, v] of Object.entries(queue.kv)) {
      await post('api/kv', { key, value: v.value, t: v.t });
      gen++;
      queue = L.qKvAck(queue, key, v.t);
      saveQueue();
    }
    online = true;
    retry = 0;
  } catch {
    online = false;
    retry = Math.min(retry + 1, 6);
    clearTimeout(retryTimer);
    retryTimer = setTimeout(flush, 2000 * 2 ** retry);
  } finally {
    busy = false;
    emit();
    // Something was queued mid-flush (an answer released while a setting was being saved): it used to wait for
    // the 30-second tick, with "Not saved yet" showing meanwhile.
    if (again) { again = false; if (online && L.qReady(queue, 1).length + Object.keys(queue.kv).length) flush(); }
  }
}

// The page is closing: release what is held and send it with keepalive (a fetch that outlives the page).
function beacon() {
  queue = L.qRelease(queue);
  saveQueue();
  const batch = L.qReady(queue, 200);
  if (batch.length) post('api/attempts', { attempts: batch }, true).then(() => sent(batch)).catch(() => {});
  for (const [key, v] of Object.entries(queue.kv)) post('api/kv', { key, value: v.value, t: v.t }, true).then(() => { gen++; queue = L.qKvAck(queue, key, v.t); saveQueue(); }).catch(() => {});
}

/* ---------- notes: on one card, or general feedback (the Feedback page; scripts/notes.py reads them) ---------- */

const NKEY = 'boar.notes.v1';
let notes = [];           // what the server holds, oldest first
let pendingNotes = [];    // written here, not on the server yet
let prevHash = '';
const noteListeners = new Set();
const noteEmit = () => { for (const fn of noteListeners) { try { fn(); } catch { /* its page is gone */ } } };
export function onNotes(fn) { noteListeners.add(fn); return () => noteListeners.delete(fn); }
export const allNotes = () => notes.concat(pendingNotes.filter((p) => !notes.some((n) => n.cid === p.cid)));
export const notesFor = (id) => allNotes().filter((n) => n.item === id);
export const lastPage = () => prevHash;

async function bootNotes() {
  const p = read(NKEY);
  if (Array.isArray(p)) pendingNotes = p;
  await flushNotes();
  await loadNotes();
}
export async function loadNotes() {
  try {
    const res = await fetch('api/notes', { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    notes = (await res.json()).rows || [];
    noteEmit();
  } catch { /* off the tailnet: the pending ones still show */ }
  return allNotes();
}
// o: { item (a card's id, or nothing for general feedback), text, snap ({kind, ep, label}), route }
export function addNote(o) {
  const text = String(o.text || '').trim();
  if (!text) return null;
  const note = { cid: cid(), at: now(), item: o.item || null, route: o.route || location.hash || '#/', text, snap: o.snap || null, status: 'open' };
  pendingNotes.push(note);
  write(NKEY, pendingNotes);
  noteEmit(); emit();
  flushNotes();
  return note;
}
let noteBusy = false;
async function flushNotes() {
  if (noteBusy || !pendingNotes.length) return;
  noteBusy = true;
  try {
    for (const note of pendingNotes.slice()) {
      const out = await post('api/note', note);
      pendingNotes = pendingNotes.filter((x) => x.cid !== note.cid);
      write(NKEY, pendingNotes);
      if (!notes.some((x) => x.cid === note.cid)) notes.push(Object.assign({}, note, { n: out.n }));
    }
  } catch { /* kept here; the next flush tries again */ } finally {
    noteBusy = false;
    noteEmit(); emit();
  }
}
// patch: { status: 'open' | 'done' } or { delete: true }
export async function updateNote(note, patch) {
  if (pendingNotes.some((x) => x.cid === note.cid)) {
    if (patch.delete) { pendingNotes = pendingNotes.filter((x) => x.cid !== note.cid); write(NKEY, pendingNotes); noteEmit(); emit(); }
    return;
  }
  await post('api/note/update', Object.assign({ cid: note.cid }, note.cid ? {} : { n: note.n }, patch));
  if (patch.delete) notes = notes.filter((x) => x !== note && (note.cid ? x.cid !== note.cid : x.n !== note.n));
  else if (patch.status) { note.status = patch.status; note.done_at = patch.status === 'done' ? now() : null; }
  noteEmit();
}

/* ---------- status (the dot at the foot of the sidebar) ---------- */

export function status() {
  const k = L.qCount(queue) + pendingNotes.length;
  if (busy && k) return { state: 'saving', text: 'Saving', n: k };
  if (k) return { state: 'waiting', text: `Not saved yet · ${k} waiting`, n: k };
  if (!online) return { state: 'offline', text: 'Server not reached', n: 0 };
  return { state: 'saved', text: 'Saved', n: 0 };
}
export function onStatus(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit() { const st = status(); for (const fn of listeners) { try { fn(st); } catch { /* a listener's page is gone */ } } }

/* ---------- the attempt log and reset ---------- */

export async function attempts(since = 0) {
  const res = await fetch(`api/attempts?since=${since}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const d = await res.json();
  // Attempts not yet sent count too.
  const pending = queue.a.filter((a) => a.log !== false).map((a) => [a.at, a.item, a.kind, a.mode, a.right ? 1 : 0, a.near ? 1 : 0, a.how || null, a.ms ?? null]);
  const seen = new Set(d.rows.map((r) => `${r[0]}|${r[1]}`));
  return d.rows.concat(pending.filter((r) => !seen.has(`${r[0]}|${r[1]}`)));
}

// scope 'all': every answer, the log, bests and retired; settings stay. 'items': scheduling only.
export async function reset(scope = 'all') {
  await flush();
  await post('api/reset', { confirm: 'reset', scope });
  gen++;
  items = {};
  if (scope === 'all') log = [];
  queue = L.emptyQueue();
  if (scope === 'all') {
    for (const k of Object.keys(kv)) if (k.startsWith('best:') || k.startsWith('run:') || k === 'retired') delete kv[k];
    setKv('cont:run', null);
  }
  saveQueue(); saveSnap(); emit();
}
