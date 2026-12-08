// The game's pure logic (web/js/logic.js) and the content index (web/js/data.js). Run: node --test tests/
// The first half is version one's tests (tools/test_app_logic.mjs) against the ported module; the second covers what
// this version adds: tier filtering, register fallback, retire filtering, the in-session return rule, the review load,
// Continuity's insertion scoring, the offline send queue, and the Record page's counts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../web/js/logic.js';
import { D, indexData } from '../web/js/data.js';

const DAY = L.DAY, T = 1_000_000_000_000;

/* ---------- ported: matching ---------- */

test('norm basics', () => {
  assert.equal(L.norm('  The Labrador! '), 'labrador');
  assert.equal(L.norm('A Labrador'), 'labrador');
  assert.equal(L.norm('Logan’s boat'), 'logans boat');
  assert.equal(L.norm('Café Crème'), 'cafe creme');
  assert.equal(L.norm('Waystar & Royco'), 'waystar and royco');
  assert.equal(L.norm('$1,000,000'), '1000000');
  assert.equal(L.norm('U.S.'), 'us');
  assert.equal(L.norm('Living+'), 'living');
  assert.notEqual(L.norm('2.5'), L.norm('25'));
  assert.equal(L.norm('the'), 'the');
});

const cleave = { a: 'Phillip Cleave', alt: ['Philip Cleave', 'Cleave'] };
const steven = { a: 'Steven', alt: ['Stephen', 'Steve'] };
const theresa = { a: 'Theresa', alt: ['Teresa'] };
test('spec matching cases', () => {
  assert.ok(L.matchPart('phillip cleave', cleave, true));
  assert.ok(L.matchPart('Philip Cleave', cleave, true));
  assert.ok(L.matchPart('cleave', cleave, true));
  assert.ok(L.matchPart('steve', steven, true));
  assert.ok(!L.matchPart('there', theresa, true));
});
test('fuzzy rules', () => {
  assert.ok(L.matchPart('theresa', theresa, false));
  assert.ok(L.matchPart('therese', theresa, true));
  assert.ok(!L.matchPart('therese', theresa, false));
  assert.ok(!L.matchPart('thersea', { a: 'Max' }, true));
  assert.ok(L.matchPart('phillip cleeve', cleave, true));
  assert.ok(L.matchPart('philip cleve', cleave, true));
  assert.ok(!L.matchPart('maz', { a: 'Max', alt: [] }, true));
  assert.ok(!L.matchPart('stev', steven, true));
  assert.ok(!L.matchPart('$2 million', { a: '$1 million', alt: [] }, true));
  assert.ok(L.matchPart('1 million', { a: '$1 million', alt: [] }, true));
  assert.ok(!L.matchPart('phillip', cleave, true));
  assert.ok(!L.matchPart('', cleave, true));
  assert.ok(L.matchPart('labrador', { a: 'A Labrador', alt: [] }, true));
});
test('multi-part fill and strict order', () => {
  const parts = [steven, theresa];
  assert.equal(L.matchFirst('teresa', parts, [false, false], {}).i, 1);
  const dup = L.matchFirst('theresa', parts, [false, true], { fuzzy: true });
  assert.equal(dup.i, -1); assert.ok(dup.dup);
  assert.equal(L.matchFirst('stephen', parts, [false, true], {}).i, 0);
  const later = L.matchFirst('theresa', parts, [false, false], { strict: true });
  assert.equal(later.i, -1); assert.ok(later.later);
  assert.equal(L.matchFirst('steven', parts, [false, false], { strict: true }).i, 0);
  const sim = [{ a: 'Marcia', alt: [] }, { a: 'Marcio', alt: [] }];
  assert.equal(L.matchFirst('marcio', sim, [false, false], { fuzzy: true }).i, 1);
});
test('speaker', () => {
  assert.ok(L.matchSpeaker('logan', 'Logan'));
  assert.ok(L.matchSpeaker('Logan Roy', 'Logan'));
  assert.ok(!L.matchSpeaker('Logan', 'Logan Roy'));
  assert.ok(!L.matchSpeaker('Kendall', 'Logan'));
});

/* ---------- ported: scheduling ---------- */

test('leitner grading', () => {
  let r = L.grade(null, true, T);
  assert.deepEqual([r.b, r.n, r.r, r.d, r.t], [1, 1, 1, T + DAY, T]);
  r = L.grade(r, true, T); assert.equal(r.b, 2); assert.equal(r.d, T + 3 * DAY);
  r = L.grade(r, true, T); assert.equal(r.b, 3); assert.equal(r.d, T + 7 * DAY);
  r = L.grade(r, true, T); assert.equal(r.b, 4); assert.equal(r.d, T + 21 * DAY);
  r = L.grade(r, true, T); assert.equal(r.b, 4);
  r = L.grade(r, false, T); assert.equal(r.b, 0); assert.equal(r.d, T); assert.equal(r.n, 6); assert.equal(r.r, 5);
  const hd = L.grade({ b: 2, d: 0, n: 3, r: 2, t: 0 }, true, T, 'hard');
  assert.equal(hd.b, 2); assert.equal(hd.d, T + 3 * DAY); assert.equal(hd.r, 3);
  const h0 = L.grade(null, true, T, 'hard'); assert.equal(h0.b, 0); assert.equal(h0.d, T + DAY);
  const keep = L.grade({ b: 1, d: 0, n: 1, r: 1, t: 0, px: 2 }, true, T); assert.equal(keep.px, 2);
});
test('queue order: due spread among the new, then the rest by due date', () => {
  const recs = { a: { b: 2, d: T - 10, n: 3, r: 2 }, b: { b: 0, d: T - 5, n: 1, r: 0, t: T - 5 * 3600e3 }, c: { b: 3, d: T + 50, n: 3, r: 3 }, d: { b: 1, d: T + 10, n: 1, r: 1 } };
  const q = L.buildQueue(['a', 'b', 'c', 'd', 'u1', 'u2'], recs, T, () => 0.5);
  assert.deepEqual(new Set(q.slice(0, 4)), new Set(['a', 'b', 'u1', 'u2']));
  assert.deepEqual(q.slice(4), ['d', 'c']);
  assert.ok(q.indexOf('a') === 0 || q.indexOf('b') === 0, 'a due item opens the queue');
  assert.deepEqual(L.queueCounts(['a', 'b', 'c', 'd', 'u1'], recs, T), { total: 5, due: 2, unseen: 1, right: 3 });
  assert.deepEqual(L.buildQueue([], recs, T), []);
});

test('queue order: the due items do not come in the order he missed them', () => {
  const ids = [], recs = {};
  for (let i = 0; i < 12; i++) { ids.push(`m${i}`); recs[`m${i}`] = { b: 0, d: T - 9e6 + i, n: 1, r: 0, t: T - 9e6 + i }; }
  for (let i = 0; i < 40; i++) ids.push(`u${i}`);
  const orders = new Set();
  for (let run = 0; run < 6; run++) {
    const q = L.buildQueue(ids, recs, T, Math.random);
    assert.equal(q.length, 52);
    const due = q.filter((x) => x[0] === 'm');
    orders.add(due.join());
    // never two due items side by side while there are new ones to put between them
    for (let i = 1; i < q.length; i++) assert.ok(!(q[i][0] === 'm' && q[i - 1][0] === 'm'), `adjacent at ${i}`);
  }
  assert.ok(orders.size > 1, 'the order changes from one build to the next');
});

test('queue order: a miss made minutes ago is held back by the return setting', () => {
  const ids = ['x', 'y'], recs = { x: { b: 0, d: T - 60e3, n: 1, r: 0, t: T - 60e3 }, y: { b: 0, d: T - 50e3, n: 1, r: 0, t: T - 50e3 } };
  for (let i = 0; i < 120; i++) ids.push(`u${i}`);
  for (let run = 0; run < 20; run++) {
    const q = L.buildQueue(ids, recs, T, Math.random, 'later');   // 25 to 40, and one earlier if that keeps the two apart
    const ix = q.indexOf('x'), iy = q.indexOf('y');
    assert.ok(ix >= 24 && ix <= 47 && iy >= 24 && iy <= 47, `held back: ${ix}, ${iy}`);
    assert.ok(Math.abs(ix - iy) > 1, 'not side by side');
  }
  const q = L.buildQueue(ids, recs, T, Math.random, 'due');
  assert.deepEqual(new Set(q.slice(-2)), new Set(['x', 'y']));   // not until everything else has gone
});

/* ---------- ported: placement and ordering ---------- */

test('placement', () => {
  assert.equal(L.placeScore('s02e07', 's02e07'), 'exact');
  assert.equal(L.placeScore('s02e06', 's02e07'), 'near');
  assert.equal(L.placeScore('s03e07', 's02e07'), 'miss');
  assert.equal(L.placeScore(null, 's02e07'), 'miss');
});
test('order scoring and picking', () => {
  assert.deepEqual(L.scoreOrder(['a', 'b', 'c'], ['a', 'c', 'b']), { right: 1, marks: [true, false, false] });
  const one = [0, 1, 2, 3, 4].map((i) => ({ id: `e${i}`, ep: 's02e07', i, w: 2 }));
  assert.deepEqual(L.orderScopes(one), { episode: true, season: false, series: false });
  assert.equal(L.pickOrderSet(one, 'series', Math.random), null);
  assert.deepEqual(L.pickOrderSet(one, 'episode', Math.random).map((b) => b.i), [0, 1, 2, 3, 4]);
  const spread = ['s01e01', 's01e06', 's01e10', 's02e03', 's02e07', 's03e07', 's04e03'].map((ep, k) => ({ id: `x${k}`, ep, i: 0, w: 3 }));
  const ser = L.pickOrderSet(spread, 'series', Math.random);
  assert.equal(ser.length, 5);
  for (let i = 1; i < ser.length; i++) assert.ok(L.epNum(ser[i - 1].ep) < L.epNum(ser[i].ep));
  assert.deepEqual(L.orderScopes([]), { episode: false, season: false, series: false });
});
test('lists and time', () => {
  assert.ok(L.betterList(null, { f: 0, s: 10 }));
  assert.ok(L.betterList({ f: 3, s: 10 }, { f: 4, s: 50 }));
  assert.ok(L.betterList({ f: 4, s: 50 }, { f: 4, s: 40 }));
  assert.ok(!L.betterList({ f: 4, s: 40 }, { f: 4, s: 40 }));
  assert.ok(!L.betterList({ f: 5, s: 90 }, { f: 4, s: 10 }));
  assert.equal(L.fmtTime(0), '0:00'); assert.equal(L.fmtTime(65.7), '1:05'); assert.equal(L.fmtTime(600), '10:00');
});

/* ---------- new: what is in play ---------- */

test('tier filtering: the bench is out unless asked for', () => {
  const core = { id: 'a', tier: 'core' }, bench = { id: 'b', tier: 'bench' }, old = { id: 'c' };
  assert.deepEqual([core, bench, old].filter((f) => L.tierOk(f, false)).map((f) => f.id), ['a', 'c']);
  assert.deepEqual([core, bench, old].filter((f) => L.tierOk(f, true)).map((f) => f.id), ['a', 'b', 'c']);
});

test('register fallback when oblique or cryptic is missing', () => {
  const all = { plain: 'P', oblique: 'O', cryptic: 'C' };
  const noCryptic = { plain: 'P', oblique: 'O', cryptic: '' };
  const plainOnly = { plain: 'P', oblique: '', cryptic: '' };
  const noOblique = { plain: 'P', cryptic: 'C' };
  assert.equal(L.questionText(all, 'cryptic'), 'C');
  assert.equal(L.questionText(noCryptic, 'cryptic'), 'O');
  assert.equal(L.registerUsed(noCryptic, 'cryptic'), 'oblique');
  assert.equal(L.questionText(plainOnly, 'cryptic'), 'P');
  assert.equal(L.questionText(plainOnly, 'oblique'), 'P');
  assert.equal(L.registerUsed(plainOnly, 'oblique'), 'plain');
  assert.equal(L.questionText(noOblique, 'oblique'), 'P');
  assert.equal(L.questionText(noOblique, 'cryptic'), 'C');
  assert.equal(L.questionText(all, 'plain'), 'P');
});

test('the index keeps a fact without oblique or cryptic, with its tier and quote', () => {
  indexData([
    { k: 'ep', id: 's01e01', s: 1, e: 1, title: 'Celebration' },
    { k: 'fact', id: 's01e01-f01', ep: 's01e01', cat: 'name', niche: 2, tier: 'bench', plain: 'Who?', quote: 'LOGAN: Fuck off.', answers: [{ a: 'Logan', alt: [] }], grade: 'exact', note: 'n' },
    { k: 'fact', id: 's01e01-f02', ep: 's01e01', cat: 'name', plain: 'What?', oblique: 'Hm?', answers: [{ a: 'X' }] },
    { k: 'fact', id: 's09e01-f01', ep: 's09e01', plain: 'Gone', answers: [{ a: 'Y' }] },
  ]);
  const f = D.fact['s01e01-f01'];
  assert.equal(f.oblique, ''); assert.equal(f.cryptic, ''); assert.equal(f.tier, 'bench'); assert.equal(f.quote, 'LOGAN: Fuck off.');
  assert.equal(L.questionText(f, 'cryptic'), 'Who?');
  assert.equal(D.fact['s01e01-f02'].tier, 'core');
  assert.equal(D.facts.length, 2, 'a fact for an episode not in the series is dropped');
  assert.equal(D.eps.length, 39, 'the grid always has the whole series');
});

test('retire filtering', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual(L.notRetired(items, ['b']).map((x) => x.id), ['a', 'c']);
  assert.deepEqual(L.notRetired(items, new Set(['a', 'c'])).map((x) => x.id), ['b']);
  assert.deepEqual(L.notRetired(items, []).map((x) => x.id), ['a', 'b', 'c']);
  assert.deepEqual(L.notRetired(items, null).map((x) => x.id), ['a', 'b', 'c']);
});

/* ---------- new: how often misses return, and the review load ---------- */

test('in-session return rule: a random gap from the setting\'s range', () => {
  const q = Array.from({ length: 120 }, (_, i) => `i${i}`);
  // He just missed 'a' at position 0; pos is now 1.
  for (const [mode, lo, hi] of [['soon', 10, 18], ['later', 25, 40], ['far', 50, 80], ['nonsense', 25, 40]]) {
    const seen = new Set();
    for (let run = 0; run < 200; run++) {
      const at = L.insertReturn(q, 1, 'a', mode, Math.random).indexOf('a') - 1;
      assert.ok(at >= lo && at <= hi, `${mode}: ${at}`);
      seen.add(at);
    }
    assert.ok(seen.size > 4, `${mode} varies`);
  }
  assert.equal(L.insertReturn(q, 1, 'a', 'soon', () => 0).indexOf('a'), 11);       // the low end
  assert.equal(L.insertReturn(q, 1, 'a', 'soon', () => 0.999).indexOf('a'), 19);   // the high end
  assert.deepEqual(L.insertReturn(q, 1, 'a', 'due'), q);                           // not this session
  assert.equal(L.insertReturn(['a', 'b'], 1, 'a', 'soon').lastIndexOf('a'), 2);    // short queue: at the end
  assert.equal(L.insertReturn(q, 1, 'a', 7).indexOf('a'), 8);                      // a gap given as a number
  // Overturned to right: the return goes.
  const back = L.insertReturn(q, 1, 'a', 'soon');
  assert.deepEqual(L.cancelReturn(back, 1, 'a'), q);
  assert.deepEqual(L.cancelReturn(q, 1, 'zz'), q);
  // Pure: the input is untouched.
  assert.equal(q.length, 120);
});

test('in-session return rule: two misses in a row do not come back in a row', () => {
  for (let run = 0; run < 400; run++) {
    let q = Array.from({ length: 120 }, (_, i) => `i${i}`);
    const pending = new Set();
    // Missed i0 (pos is now 1), then i1 straight after (pos 2), then i2 (pos 3).
    for (let pos = 1; pos <= 3; pos++) { const id = `i${pos - 1}`; q = L.insertReturn(q, pos, id, 'later', Math.random, pending); pending.add(id); }
    const at = [0, 1, 2].map((k) => q.indexOf(`i${k}`, 3));
    assert.ok(at.every((x) => x >= 26), `far enough: ${at}`);
    const s = at.slice().sort((x, y) => x - y);
    assert.ok(s[1] - s[0] > 1 && s[2] - s[1] > 1, `apart: ${s}`);
  }
  // entries may be objects with an id (Mixed's plan)
  const plan = Array.from({ length: 60 }, (_, i) => ({ kind: 'fact', id: `i${i}` }));
  const out = L.insertReturn(plan, 1, { kind: 'fact', id: 'z' }, 30, Math.random, new Set(['i30', 'i31']));
  const z = out.findIndex((e) => e.id === 'z');
  assert.ok(out[z - 1].id !== 'i30' && out[z - 1].id !== 'i31' && out[z + 1].id !== 'i30' && out[z + 1].id !== 'i31');
});

test('review load scales the intervals', () => {
  const heavy = L.grade({ b: 1, d: 0, n: 1, r: 1, t: 0 }, true, T, undefined, L.loadScale('heavy'));
  assert.equal(heavy.d, T + 1.5 * DAY);
  const relaxed = L.grade({ b: 1, d: 0, n: 1, r: 1, t: 0 }, true, T, undefined, L.loadScale('relaxed'));
  assert.equal(relaxed.d, T + Math.round(3 * DAY * 1.75));
  const std = L.grade({ b: 1, d: 0, n: 1, r: 1, t: 0 }, true, T, undefined, L.loadScale('standard'));
  assert.equal(std.d, T + 3 * DAY);
  assert.equal(L.grade(null, false, T, undefined, 0.5).d, T, 'a miss is due now whatever the load');
  assert.equal(L.loadScale('unknown'), 1);
});

/* ---------- new: Continuity ---------- */

const beat = (ep, i) => ({ id: `${ep}-b${String(i).padStart(2, '0')}`, ep, i, t: `${ep} ${i}`, w: 2 });
const season = (sn, eps, per) => [].concat(...Array.from({ length: eps }, (_, e) => Array.from({ length: per }, (_, i) => beat(`s0${sn}e${String(e + 1).padStart(2, '0')}`, i + 1))));

test('insertion: the right gap is the number of beats before it', () => {
  const bs = season(1, 3, 4);
  const byId = Object.fromEntries(bs.map((b) => [b.id, b]));
  const line = [byId['s01e01-b02'], byId['s01e02-b01'], byId['s01e03-b04']];
  assert.equal(L.correctGap(line, byId['s01e01-b01']), 0);
  assert.equal(L.correctGap(line, byId['s01e01-b03']), 1);
  assert.equal(L.correctGap(line, byId['s01e02-b03']), 2);
  assert.equal(L.correctGap(line, byId['s01e03-b03']), 2);
  assert.equal(L.correctGap([], byId['s01e03-b03']), 0);
  // Episode order beats beat order: e10 comes after e9.
  assert.equal(L.correctGap([beat('s02e09', 12)], beat('s02e10', 1)), 1);
});

test('insertion run: right locks in, wrong goes where it belongs, the timeline stays in order', () => {
  const bs = season(2, 3, 4);
  const byId = Object.fromEntries(bs.map((b) => [b.id, b]));
  let run = L.newRun(bs, () => 0.3, { scope: 'season', key: '2' });
  assert.equal(run.line.length, 1); assert.equal(run.deck.length, bs.length - 1); assert.equal(run.n, bs.length);
  let rights = 0;
  // Alternate: place right, then deliberately wrong.
  for (let k = 0; run.deck.length; k++) {
    const next = byId[run.deck[0]];
    const truth = L.correctGap(run.line.map((x) => byId[x]), next);
    const g = k % 2 ? (truth === 0 ? run.line.length : 0) : truth;
    const { run: after, result } = L.placeNext(run, g, byId);
    assert.equal(result.right, g === truth);
    assert.equal(result.correct, truth);
    assert.equal(result.off, g - truth);
    assert.equal(after.marks[result.id], result.right ? 'right' : 'miss');
    if (result.right) rights++;
    const keys = after.line.map((x) => L.beatKey(byId[x]));
    assert.deepEqual(keys, keys.slice().sort((a, b) => a - b), 'the timeline is always in true order');
    assert.equal(run.deck.length, after.deck.length + 1, 'placeNext does not change the run it is given');
    run = after;
  }
  assert.equal(run.right, rights); assert.equal(run.right + run.wrong, bs.length - 1);
  assert.equal(L.placeNext(run, 0, byId).result, null);
});

test('scopes and dealing', () => {
  const bs = season(1, 10, 12).concat(season(2, 10, 12));
  assert.equal(L.scopeBeats(bs, 'episode', 's01e03').length, 12);
  assert.equal(L.scopeBeats(bs, 'season', '2').length, 120);
  assert.equal(L.scopeBeats(bs, 'series', '').length, 240);
  assert.equal(L.scopeBeats(bs, 'episode', 's04e01').length, 0);
  const anySeason = L.scopeBeats(bs, 'season', '', () => 0.99);
  assert.equal(anySeason.length, 120);
  const ten = L.dealBeats(L.scopeBeats(bs, 'season', '1'), 10, Math.random);
  assert.equal(ten.length, 10);
  assert.equal(new Set(ten.map((b) => b.ep)).size, 10, 'a season\'s ten come from ten episodes');
  const keys = ten.map(L.beatKey);
  assert.deepEqual(keys, keys.slice().sort((a, b) => a - b));
  assert.equal(L.dealBeats(L.scopeBeats(bs, 'episode', 's02e05'), 'all').length, 12);
  assert.equal(L.dealBeats(L.scopeBeats(bs, 'episode', 's02e05'), 5, Math.random).length, 5);
});

test('five, corrected in place: where he had each and how far off', () => {
  const c = L.arrangeCheck(['c', 'a', 'b', 'd', 'e'], ['a', 'b', 'c', 'd', 'e']);
  assert.equal(c.right, 2); assert.equal(c.n, 5);
  assert.deepEqual(c.rows.map((r) => r.id), ['a', 'b', 'c', 'd', 'e'], 'the rows are the right order');
  assert.deepEqual(c.rows.map((r) => r.had), [1, 2, 0, 3, 4]);
  assert.deepEqual(c.rows.map((r) => r.delta), [1, 1, -2, 0, 0]);
  assert.deepEqual(c.rows.map((r) => r.right), [false, false, false, true, true]);
});

/* ---------- new: attempts and the offline queue ---------- */

test('how: register and placement travel in the attempt', () => {
  const s = L.encodeHow({ reg: 'cryptic', place: 'near', hard: true, second: true, flip: true });
  assert.ok(s.length <= 40);
  assert.deepEqual(L.decodeHow(s), { reg: 'cryptic', place: 'near', hard: true, second: true, flip: true });
  assert.equal(L.encodeHow({}), '');
  assert.deepEqual(L.decodeHow(null), { reg: null, place: null, hard: false, second: false, flip: false });
  assert.equal(L.decodeHow('hard').hard, true);
});

test('offline queue: held until released, sent oldest first, removed when acknowledged', () => {
  let q = L.emptyQueue();
  q = L.qAdd(q, { cid: '1', item: 'a', right: false });
  q = L.qAdd(q, { cid: '2', item: 'b', right: true });
  assert.equal(L.qReady(q).length, 0, 'held attempts wait');
  assert.equal(L.qCount(q), 0);
  q = L.qUpdate(q, '1', { right: true });                   // "I was right" changes it in place
  q = L.qRelease(q, '1');
  assert.deepEqual(L.qReady(q).map((x) => [x.cid, x.right]), [['1', true]]);
  assert.ok(!('hold' in L.qReady(q)[0]), 'the hold flag is not sent');
  q = L.qRelease(q);
  assert.deepEqual(L.qReady(q).map((x) => x.cid), ['1', '2']);
  assert.deepEqual(L.qReady(q, 1).map((x) => x.cid), ['1']);
  const sent = L.qReady(q);
  q = L.qAck(q, sent.map((x) => x.cid));
  assert.equal(q.a.length, 0);
  // the same cid twice is stored once
  q = L.qAdd(q, { cid: '3', item: 'c' }, { hold: false });
  q = L.qAdd(q, { cid: '3', item: 'c', right: true }, { hold: false });
  assert.equal(q.a.length, 1); assert.equal(q.a[0].right, true);
});

test('offline queue: kv keeps the newest value per key; acks only clear what was sent', () => {
  let q = L.emptyQueue();
  q = L.qKv(q, 'settings', { reg: 'plain' }, 10);
  q = L.qKv(q, 'settings', { reg: 'cryptic' }, 12);
  q = L.qKv(q, 'settings', { reg: 'oblique' }, 11);         // older: ignored
  assert.deepEqual(q.kv.settings, { value: { reg: 'cryptic' }, t: 12 });
  assert.equal(L.qCount(q), 1);
  const q2 = L.qKv(q, 'settings', { reg: 'plain' }, 13);    // changed while sending
  assert.ok(L.qKvAck(q2, 'settings', 12).kv.settings, 'a newer value stays queued');
  assert.equal(L.qKvAck(q, 'settings', 12).kv.settings, undefined);
});

test('offline queue: over the cap the oldest released go, held ones never', () => {
  let q = L.emptyQueue();
  q = L.qAdd(q, { cid: 'held' }, { hold: true });
  for (let i = 0; i < L.QUEUE_MAX + 5; i++) q = L.qAdd(q, { cid: `r${i}` }, { hold: false });
  assert.equal(q.a.length, L.QUEUE_MAX);
  assert.ok(q.a.some((x) => x.cid === 'held'));
  assert.ok(!q.a.some((x) => x.cid === 'r0'));
});

test('states still in the queue win over an older server copy', () => {
  const server = { a: { b: 1, t: 5 }, b: { b: 2, t: 9 } };
  const merged = L.mergeItems(server, [{ item: 'a', state: { b: 3, t: 7 } }, { item: 'b', state: { b: 0, t: 8 } }, { item: 'c', state: { b: 1, t: 1 } }, { item: 'd' }]);
  assert.equal(merged.a.b, 3); assert.equal(merged.b.b, 2); assert.equal(merged.c.b, 1); assert.ok(!merged.d);
});

/* ---------- new: Mixed and Record ---------- */

test('Mixed picks a kind by weight among those available', () => {
  const w = { fact: 50, list: 5, quote: 10 };
  assert.equal(L.pickKind(w, { fact: true, list: true, quote: true }, () => 0), 'fact');
  assert.equal(L.pickKind(w, { fact: true, list: true, quote: true }, () => 0.999), 'quote');
  assert.equal(L.pickKind(w, { fact: false, list: true, quote: false }, () => 0.5), 'list');
  assert.equal(L.pickKind(w, {}, () => 0.5), null);
});

test('Record: streak, sessions and tallies', () => {
  assert.equal(L.streak(['2026-12-01', '2026-12-02', '2026-11-30'], '2026-12-02'), 3);
  assert.equal(L.streak(['2026-12-01', '2026-11-30'], '2026-12-02'), 2, 'today not played yet keeps yesterday\'s run');
  assert.equal(L.streak(['2026-11-29'], '2026-12-02'), 0);
  assert.equal(L.streak([], '2026-12-02'), 0);
  const M = 60000;
  const rows = [[T, 'a', 'fact', 'mixed', 1, 0, 'r:o', 0], [T + 5 * M, 'b', 'fact', 'mixed', 0, 1, 'e:n', 0], [T + 60 * M, 'c', 'quote', 'who-said-it', 0, 0, null, 0]];
  const ss = L.sessions(rows);
  assert.equal(ss.length, 2); assert.equal(ss[0].rows.length, 2); assert.equal(ss[1].start, T + 60 * M);
  const byMode = L.tally(rows, (r) => r[3]);
  assert.deepEqual(byMode.get('mixed'), { key: 'mixed', right: 1, near: 1, total: 2 });
  const byReg = L.tally(rows, (r) => L.decodeHow(r[6]).reg);
  assert.deepEqual([...byReg.keys()], ['oblique']);
});

test('suggest: names that start with what was typed, or have a word that does, in the order given', () => {
  const names = ['Kendall', 'Logan', 'Karl', 'Lukas Matsson', 'Kerry', 'Nan Pierce'];
  assert.deepEqual(L.suggest(names, 'k'), ['Kendall', 'Karl', 'Kerry']);
  assert.deepEqual(L.suggest(names, 'ma'), ['Lukas Matsson']);
  assert.deepEqual(L.suggest(names, '  '), []);
  assert.deepEqual(L.suggest(names, 'k', 2), ['Kendall', 'Karl']);
});

test('cycle: Tab goes first, next, round again; Shift+Tab goes back', () => {
  let at = -1;
  const seen = [];
  for (let i = 0; i < 5; i++) { at = L.cycle(at, 3, 1); seen.push(at); }
  assert.deepEqual(seen, [0, 1, 2, 0, 1]);
  assert.equal(L.cycle(-1, 3, -1), 2);
  assert.equal(L.cycle(0, 3, -1), 2);
  assert.equal(L.cycle(-1, 0, 1), -1);
});

/* ---------- other devices ---------- */

test('a queue after another device has answered some of it', () => {
  const ids = Array.from({ length: 60 }, (_, i) => `q${i}`);
  const recs = { q0: { n: 1, b: 0, d: T, t: T }, q5: { n: 1, b: 1, d: T + 1e9, t: T }, q7: { n: 1, b: 0, d: T, t: T }, q9: { n: 1, b: 1, d: T + 1e9, t: T } };
  const q = L.dropElsewhere(ids, 3, new Set(['q0', 'q5', 'q7', 'q40x']), recs, T, 'later', Math.random);
  assert.deepEqual(q.slice(0, 3), ['q0', 'q1', 'q2']);           // what has been played stays
  assert.ok(!q.includes('q5'), 'right there: not asked again');
  assert.equal(q.filter((x) => x === 'q7').length, 1);
  assert.ok(q.indexOf('q7') >= 3 + 25, 'missed there: back after the usual gap');
  assert.ok(q.includes('q9'), 'nobody says this one changed');
  assert.equal(L.dropElsewhere(ids, 0, new Set(['q1']), {}, T, 'later', Math.random).length, 60);   // progress reset there: still asked
  const e = L.dropElsewhere([{ kind: 'fact', id: 'q5' }, { kind: 'fact', id: 'q6' }], 0, new Set(['q5']), recs, T, 'due', Math.random);
  assert.deepEqual(e, [{ kind: 'fact', id: 'q6' }]);
});

test('when a card was last answered, what a state counts, and what a device is called', () => {
  const noon = new Date(2026, 11, 3, 12, 20).getTime();
  assert.match(L.seenNote({ n: 1, b: 0, d: noon, t: noon }, noon + 6e6), /^missed today at 12:20/);
  assert.equal(L.seenNote({ n: 1, b: 1, d: noon + 9e7, t: noon }, noon + 864e5), 'right yesterday');
  assert.equal(L.seenNote(null, noon), '');
  assert.deepEqual(L.baseOf({ b: 2, d: 5, n: 3, r: 2, t: 9, pe: 0 }), { t: 9, n: 3, r: 2 });
  assert.deepEqual(L.baseOf(null), { t: 0 });
  assert.equal(L.deviceName('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)', 5), 'iPhone');
  assert.equal(L.deviceName('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), 'iPad');
  assert.equal(L.deviceName('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0), 'Mac');
});

/* ---------- which cards, Roll Call's filters and orders, walls left half done ---------- */

test('which cards: due, new, missed', () => {
  const list = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  const recs = { b: { b: 0, d: T - 5, n: 2, r: 0, t: T - 5 }, c: { b: 2, d: T + DAY, n: 3, r: 3, t: T }, d: { b: 1, d: T - 1, n: 1, r: 1, t: T - DAY } };
  const ids = (w) => L.pickCards(list, w, recs, T).map((x) => x.id).join('');
  assert.equal(ids(''), 'abcd');
  assert.equal(ids('new'), 'a');
  assert.equal(ids('due'), 'bd');
  assert.equal(ids('missed'), 'b');
});

const ep = (s, e, title) => ({ id: `s0${s}e${String(e).padStart(2, '0')}`, s, e, title });
const list = (id, k, o = {}) => ({ id, title: o.title || id, prompt: o.prompt || 'Name them.', oblique: o.oblique || '', ordered: !!o.ordered, items: Array.from({ length: k }, (_, i) => ({ a: `x${i}` })) });
const lrows = () => [
  L.listRow(list('one', 4, { title: 'The dogs' }), null, null, T, ep(1, 1, 'Celebration')),
  L.listRow(list('two', 5, { title: 'Boats', ordered: true }), { f: 3, n: 5, s: 40 }, { b: 0, d: T - 2 * DAY, n: 1, r: 0, t: T - 2 * DAY }, T, ep(1, 10, 'Nobody')),
  L.listRow(list('three', 4, { title: 'Aunts' }), { f: 4, n: 4, s: 20 }, { b: 1, d: T + DAY, n: 1, r: 1, t: T - DAY }, T, ep(2, 3, 'Hunting')),
  L.listRow(list('four', 9, { title: 'Titles' }), { f: 9, n: 9, s: 12 }, { b: 1, d: T + DAY, n: 1, r: 1, t: T - 60000 }, T, null),
  L.listRow(list('five', 4, { title: 'Cars' }), { f: 1, n: 4, s: 9 }, { b: 0, d: T - 60000, n: 1, r: 0, t: T - 60000 }, T, ep(4, 1, 'Munsters')),
  L.listRow(list('six', 6, { title: 'Hats' }), null, null, T, ep(4, 2, 'Rehearsal')),
];
const idsOf = (rs) => rs.map((r) => r.id).join(' ');
test('a list as the index sees it', () => {
  const [one, two, three] = lrows();
  assert.deepEqual([one.state, one.f, one.due], ['new', 0, false]);
  assert.deepEqual([two.state, two.f, two.k, two.due], ['part', 3, 5, true]);
  assert.deepEqual([three.state, three.due, three.season], ['done', false, 2]);
});
test('Roll Call filters', () => {
  const f = (o) => idsOf(L.filterLists(lrows(), o));
  assert.equal(f({}), 'one two three four five six');
  assert.equal(f({ scope: '4' }), 'five six');
  assert.equal(f({ scope: 's01e10' }), 'two');
  assert.equal(f({ scope: 'series' }), 'four');
  assert.equal(f({ state: 'new' }), 'one six');
  assert.equal(f({ state: 'part' }), 'two five');
  assert.equal(f({ state: 'done' }), 'three four');
  assert.equal(f({ state: 'due' }), 'two five');
  assert.equal(f({ size: '4' }), 'one three five');
  assert.equal(f({ size: '8' }), 'four');
  assert.equal(f({ order: 'in' }), 'two');
  assert.equal(f({ q: 's1e1' }), 'one');            // not S1 E10
  assert.equal(f({ q: 'hunt' }), 'three');
  assert.equal(f({ q: 'DOGS' }), 'one');
  assert.equal(f({ q: 'x0' }), '');                 // the answers are not searched
  assert.equal(f({ scope: '1', state: 'done' }), '');
});
test('Roll Call orders', () => {
  const s = (k) => idsOf(L.sortLists(lrows(), k, 7, T));
  assert.equal(s('ep'), 'one two three five six four');
  assert.equal(s('az'), 'three two five one six four');
  assert.equal(s('recent').split(' ').slice(0, 2).sort().join(' '), 'five four');
  assert.equal(s('old').split(' ')[0], 'two');
  assert.equal(s('fast').split(' ').slice(0, 2).join(' '), 'four three');
  assert.equal(s('close').split(' ').slice(0, 2).join(' '), 'two five');
  assert.equal(s('long').split(' ')[0], 'four');
  // Suggested: the one to go back to, then new ones; what was missed a minute ago after those; the complete ones last.
  const next = s('next').split(' ');
  assert.equal(next[0], 'two');
  assert.deepEqual(next.slice(1, 3).sort(), ['one', 'six']);
  assert.deepEqual(next.slice(3), ['five', 'three', 'four']);
  // A shuffle holds still for a seed, loses nothing, and changes with it.
  assert.equal(s('mix'), s('mix'));
  assert.equal(s('mix').split(' ').sort().join(), idsOf(lrows()).split(' ').sort().join());
  const ids = Array.from({ length: 40 }, (_, i) => L.listRow(list(`l${i}`, 4), null, null, T, null));
  assert.notEqual(idsOf(L.sortLists(ids, 'mix', 1)), idsOf(L.sortLists(ids, 'mix', 2)));
});
test('Suggested spreads what to go back to among new ones', () => {
  const rows = [];
  for (let i = 0; i < 4; i++) rows.push(L.listRow(list(`b${i}`, 4), { f: 1, n: 4, s: 9 }, { b: 0, d: T - DAY, n: 1, r: 0, t: T - DAY - i }, T, null));
  for (let i = 0; i < 12; i++) rows.push(L.listRow(list(`n${i}`, 4), null, null, T, null));
  const out = L.sortLists(rows, 'next', 3, T).map((r) => r.id[0]).join('');
  assert.equal(out, 'bnnbnnbnnbnnnnnn');
});
test('the queue of lists', () => {
  const q = { ids: ['a', 'b', 'c'] };
  assert.deepEqual(L.queueAt(q, 'b'), { i: 1, n: 3, prev: 'a', next: 'c' });
  assert.deepEqual(L.queueAt(q, 'c'), { i: 2, n: 3, prev: 'b', next: null });
  assert.equal(L.queueAt(q, 'z').next, null);
  assert.equal(L.queueAt(null, 'z').n, 0);
});
test('a wall left half done', () => {
  const w = { groups: ['ABCD', 'EFGH', 'IJKL', 'MNOP'].map((x) => ({ items: x.split('') })) };
  const o = 'PONMLKJIHGFEDCBA'.split('');
  const run = { o, s: [2], m: 1, t: [[2, 2, 2, 2], [0, 0, 0, 1]], k: ['x'] };
  assert.deepEqual(L.wallRun(run, w), run);
  assert.equal(L.wallRun(null, w), null);
  assert.equal(L.wallRun({ ...run, t: [] }, w), null);                       // nothing tried yet
  assert.equal(L.wallRun({ ...run, m: 4 }, w), null);
  assert.equal(L.wallRun({ ...run, o: o.slice(1).concat('Z') }, w), null);   // the wall has changed
  assert.deepEqual(L.wallRun({ ...run, k: undefined }, w).k, []);
});
