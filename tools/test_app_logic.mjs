// Pure-logic tests for site/index.html. Run: node tools/test_app_logic.mjs
// Extracts the block between "// LOGIC-BEGIN" and "// LOGIC-END" and exercises it.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'site', 'index.html'), 'utf8');
const m = /\/\/ LOGIC-BEGIN\n([\s\S]*?)\/\/ LOGIC-END/.exec(html);
if (!m) throw new Error('logic markers not found');
const L = new Function(m[1] + '\nreturn Logic;')();

let n = 0;
const t = (name, fn) => { fn(); n++; };

/* normalising */
t('norm basics', () => {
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

/* matching: the cases the spec names */
const cleave = { a: 'Phillip Cleave', alt: ['Philip Cleave', 'Cleave'] };
const steven = { a: 'Steven', alt: ['Stephen', 'Steve'] };
const theresa = { a: 'Theresa', alt: ['Teresa'] };
t('spec matching cases', () => {
  assert.ok(L.matchPart('phillip cleave', cleave, true));
  assert.ok(L.matchPart('Philip Cleave', cleave, true));
  assert.ok(L.matchPart('cleave', cleave, true));
  assert.ok(L.matchPart('steve', steven, true));
  assert.ok(!L.matchPart('there', theresa, true));
});
t('fuzzy rules', () => {
  assert.ok(L.matchPart('theresa', theresa, false));
  assert.ok(L.matchPart('therese', theresa, true));        // 1 typo, length 7
  assert.ok(!L.matchPart('therese', theresa, false));      // live matching is exact only
  assert.ok(!L.matchPart('thersea', { a: 'Max' }, true));
  assert.ok(L.matchPart('phillip cleeve', cleave, true));  // length 14 allows 2
  assert.ok(L.matchPart('philip cleve', cleave, true));
  assert.ok(!L.matchPart('maz', { a: 'Max', alt: [] }, true));    // short: no fuzz
  assert.ok(!L.matchPart('stev', steven, true));                  // under 5: no fuzz
  assert.ok(!L.matchPart('$2 million', { a: '$1 million', alt: [] }, true)); // numbers: no fuzz
  assert.ok(L.matchPart('1 million', { a: '$1 million', alt: [] }, true));
  assert.ok(!L.matchPart('phillip', cleave, true));        // partial name not in alt
  assert.ok(!L.matchPart('', cleave, true));
  assert.ok(L.matchPart('labrador', { a: 'A Labrador', alt: [] }, true));
});
t('multi-part fill', () => {
  const parts = [steven, theresa];
  let filled = [false, false];
  assert.equal(L.matchFirst('teresa', parts, filled, {}).i, 1);
  filled = [false, true];
  const dup = L.matchFirst('theresa', parts, filled, { fuzzy: true });
  assert.equal(dup.i, -1); assert.ok(dup.dup);
  assert.equal(L.matchFirst('stephen', parts, filled, {}).i, 0);
  // strict order
  const later = L.matchFirst('theresa', parts, [false, false], { strict: true });
  assert.equal(later.i, -1); assert.ok(later.later);
  assert.equal(L.matchFirst('steven', parts, [false, false], { strict: true }).i, 0);
  // exact wins over fuzzy elsewhere
  const sim = [{ a: 'Marcia', alt: [] }, { a: 'Marcio', alt: [] }];
  assert.equal(L.matchFirst('marcio', sim, [false, false], { fuzzy: true }).i, 1);
});
t('speaker', () => {
  assert.ok(L.matchSpeaker('logan', 'Logan'));
  assert.ok(L.matchSpeaker('Logan Roy', 'Logan'));
  assert.ok(!L.matchSpeaker('Logan', 'Logan Roy'));
  assert.ok(!L.matchSpeaker('Kendall', 'Logan'));
});

/* spaced repetition */
const DAY = L.DAY, T = 1_000_000_000_000;
t('leitner grading', () => {
  let r = L.grade(null, true, T);
  assert.deepEqual([r.b, r.n, r.r, r.d, r.t], [1, 1, 1, T + DAY, T]);
  r = L.grade(r, true, T);  assert.equal(r.b, 2); assert.equal(r.d, T + 3 * DAY);
  r = L.grade(r, true, T);  assert.equal(r.b, 3); assert.equal(r.d, T + 7 * DAY);
  r = L.grade(r, true, T);  assert.equal(r.b, 4); assert.equal(r.d, T + 21 * DAY);
  r = L.grade(r, true, T);  assert.equal(r.b, 4);
  r = L.grade(r, false, T); assert.equal(r.b, 0); assert.equal(r.d, T); assert.equal(r.n, 6); assert.equal(r.r, 5);
  const h = L.grade({ b: 2, d: 0, n: 3, r: 2, t: 0 }, true, T, 'hard');
  assert.equal(h.b, 2); assert.equal(h.d, T + 3 * DAY); assert.equal(h.r, 3);
  const h0 = L.grade(null, true, T, 'hard'); assert.equal(h0.b, 0); assert.equal(h0.d, T + DAY);
  const keep = L.grade({ b: 1, d: 0, n: 1, r: 1, t: 0, px: 2 }, true, T); assert.equal(keep.px, 2);
});
t('queue order: due, unseen, rest', () => {
  const recs = {
    a: { b: 2, d: T - 10, n: 3, r: 2 },   // due
    b: { b: 0, d: T - 5, n: 1, r: 0 },    // due, lower box: first
    c: { b: 3, d: T + 50, n: 3, r: 3 },   // later
    d: { b: 1, d: T + 10, n: 1, r: 1 },   // sooner
  };
  const q = L.buildQueue(['a', 'b', 'c', 'd', 'u1', 'u2'], recs, T, () => 0.5);
  assert.deepEqual(q.slice(0, 2), ['b', 'a']);
  assert.deepEqual(new Set(q.slice(2, 4)), new Set(['u1', 'u2']));
  assert.deepEqual(q.slice(4), ['d', 'c']);
  assert.deepEqual(L.queueCounts(['a', 'b', 'c', 'd', 'u1'], recs, T), { total: 5, due: 2, unseen: 1, right: 3 });
  assert.deepEqual(L.buildQueue([], recs, T), []);
});

/* placement and continuity */
t('placement', () => {
  assert.equal(L.placeScore('s02e07', 's02e07'), 'exact');
  assert.equal(L.placeScore('s02e06', 's02e07'), 'near');
  assert.equal(L.placeScore('s03e07', 's02e07'), 'miss');
  assert.equal(L.placeScore(null, 's02e07'), 'miss');
});
t('continuity scoring and picking', () => {
  assert.deepEqual(L.scoreOrder(['a', 'b', 'c'], ['a', 'c', 'b']), { right: 1, marks: [true, false, false] });
  const one = [0, 1, 2, 3, 4].map(i => ({ id: 'e' + i, ep: 's02e07', i, w: 2 }));
  assert.deepEqual(L.orderScopes(one), { episode: true, season: false, series: false });
  assert.equal(L.pickOrderSet(one, 'series', Math.random), null);
  const set = L.pickOrderSet(one, 'episode', Math.random);
  assert.deepEqual(set.map(b => b.i), [0, 1, 2, 3, 4]);
  const spread = ['s01e01', 's01e06', 's01e10', 's02e03', 's02e07', 's03e07', 's04e03'].map((ep, k) => ({ id: 'x' + k, ep, i: 0, w: 3 }));
  assert.deepEqual(L.orderScopes(spread), { episode: false, season: false, series: true });
  const ser = L.pickOrderSet(spread, 'series', Math.random);
  assert.equal(ser.length, 5);
  for (let i = 1; i < ser.length; i++) assert.ok(L.epNum(ser[i - 1].ep) < L.epNum(ser[i].ep));
  assert.deepEqual(L.orderScopes([]), { episode: false, season: false, series: false });
});

/* sync merging */
t('shards', () => {
  assert.equal(L.shardOf('s02e07-f01'), 's2');
  assert.equal(L.shardOf('s04e10-b03'), 's4');
  assert.equal(L.shardOf('p-paul'), 'x');
  assert.equal(L.shardOf('L:s02e07-l01'), 'meta');
  assert.equal(L.shardOf('set'), 'meta');
  assert.equal(L.shardOf('run'), 'meta');
});
t('merge newest wins, reset drops older', () => {
  const local = { z: 0, r: { a: { t: 5, b: 1 }, b: { t: 9, b: 2 }, c: { t: 3 } } };
  const remote = { z: 0, r: { a: { t: 7, b: 3 }, b: { t: 8, b: 0 }, d: { t: 4 } } };
  const m = L.mergeShard(local, remote);
  assert.equal(m.r.a.b, 3); assert.equal(m.r.b.b, 2); assert.ok(m.r.c && m.r.d);
  assert.ok(m.localChanged); assert.ok(m.remoteBehind);
  const same = L.mergeShard({ z: 0, r: { a: { t: 5 } } }, { z: 0, r: { a: { t: 5 } } });
  assert.ok(!same.localChanged && !same.remoteBehind);
  const none = L.mergeShard({ z: 0, r: {} }, null);
  assert.ok(!none.remoteBehind && !none.localChanged);
  const fresh = L.mergeShard({ z: 0, r: { a: { t: 1 } } }, null);
  assert.ok(fresh.remoteBehind);
  // the other device reset at 10: our older records go, our newer one stays
  const reset = L.mergeShard({ z: 0, r: { a: { t: 5 }, e: { t: 12 } } }, { z: 10, r: {} });
  assert.deepEqual(Object.keys(reset.r), ['e']); assert.equal(reset.z, 10);
  assert.ok(reset.localChanged); assert.ok(reset.remoteBehind);
  // we reset: remote's stale records are dropped and remote must be rewritten
  const ours = L.mergeShard({ z: 10, r: {} }, { z: 0, r: { a: { t: 5 } } });
  assert.deepEqual(ours.r, {}); assert.ok(ours.remoteBehind); assert.ok(!ours.localChanged);
});
t('lists and time', () => {
  assert.ok(L.betterList(null, { f: 0, s: 10 }));
  assert.ok(L.betterList({ f: 3, s: 10 }, { f: 4, s: 50 }));
  assert.ok(L.betterList({ f: 4, s: 50 }, { f: 4, s: 40 }));
  assert.ok(!L.betterList({ f: 4, s: 40 }, { f: 4, s: 40 }));
  assert.ok(!L.betterList({ f: 5, s: 90 }, { f: 4, s: 10 }));
  assert.equal(L.fmtTime(0), '0:00'); assert.equal(L.fmtTime(65.7), '1:05'); assert.equal(L.fmtTime(600), '10:00');
});

console.log(`ok: ${n} test groups passed`);
