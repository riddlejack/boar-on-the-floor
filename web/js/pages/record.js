// Record (change 8): the performance page, laid out as Study Hub's Analytics page (web/js/analytics.js there): a
// size container for the column, big figures over each section, a sentence above each chart, stripe rows for what is
// missed most, a fold for how it is counted. It reads the attempt log (GET /api/attempts) and joins it to data.json
// here in the browser.
import { h, icon, segmented, filterBar, n as fmtN, pct, plural, localDay } from '../dom.js';
import * as L from '../logic.js';
import * as store from '../store.js';
import { D, CATS, KIND_NAMES, itemLabel, seasonOf, epLong } from '../data.js';
import { columns, calendar, shareBars, partsBar, stripeBar, odometer, rollOnView, cardFold, rightColor, ROLE, tooltip, markCard, rampKey } from '../charts.js';
import { epTag, sdot, evidence, linesToggle } from '../play.js';

const MODES = { mixed: 'Mixed', 'cold-read': 'Cold Read', 'roll-call': 'Roll Call', sides: 'Sides', 'who-said-it': 'Who Said It',
  'bad-coverage': 'Bad Coverage', continuity: 'Continuity', placement: 'Placement', fours: 'Fours', floor: 'Boar on the Floor' };
const PERIODS = [['all', 'All time'], ['30', '30 days'], ['7', '7 days']];
const DAY = 86400000;

const fig = (value, label) => h('div', { class: 'an-fig' }, h('span', { class: 'an-fig__v' }, odometer(value)), h('span', { class: 'an-fig__l' }, label));
const card = (title, aside, ...kids) => h('section', { class: 'card' }, h('div', { class: 'card__header' }, h('h2', { class: 'card__title' }, title), aside ? h('span', { class: 'card__aside' }, aside) : null), ...kids);
const sub = (t) => h('h3', { class: 'an-sub' }, t);

export async function record(params, { show, stale, go }) {
  const head = h('header', { class: 'screen-head' }, h('div', {},
    h('h1', { class: 'screen-head__title' }, 'Record'),
    h('p', { class: 'screen-head__sub' }, 'Everything you have answered, day by day, by episode and by kind.')));
  show(h('div', { class: 'stack an' }, head, h('div', { class: 'skeleton', style: { height: '520px' } })));
  let all;
  let offline = false;
  try { all = await store.attempts(0); } catch { all = []; offline = true; }
  if (stale()) return;
  let period = PERIODS.some((p) => p[0] === params.get('period')) ? params.get('period') : 'all';
  const page = h('div', { class: 'stack an', style: { gap: '22px' } });
  const bar = filterBar({ label: 'Period', sticky: page, fold: false });
  const body = h('div', { class: 'stack an-body' });
  page.append(head, bar.el, body);
  show(page);
  const draw = () => {
    bar.set({ groups: [{ label: 'Period', controls: [segmented(PERIODS, period, (v) => { period = v; history.replaceState(null, '', v === 'all' ? '#/record' : `#/record?period=${v}`); draw(); }, 'Period')] }],
      note: offline ? 'The server did not answer: only answers not yet sent are counted.' : null });
    const since = period === 'all' ? 0 : Date.now() - Number(period) * DAY;
    body.replaceChildren(...sections(all.filter((r) => r[0] > since), all, period));
  };
  draw();
  if (params.get('show') === 'retired') setTimeout(() => document.getElementById('retired')?.scrollIntoView({ block: 'start' }), 50);

  function sections(rows, everything) {
    const out = [];
    const today = localDay(new Date());
    const days = new Set(everything.map((r) => localDay(r[0])));
    const right = rows.filter((r) => r[4]).length;
    const items = new Set(rows.map((r) => r[1]));
    const streakN = L.streak(days, today);

    /* ----- totals ----- */
    if (!rows.length) {
      out.push(card('Nothing here yet', null, h('p', { class: 'lede an-lede' }, everything.length
        ? 'No answers in this period. Pick a longer one.'
        : 'Nothing answered yet. Play anything and it shows here: totals, days played, the episodes you know, and what you miss most.'),
      h('div', { class: 'run__actions' }, h('a', { class: 'btn primary', href: '#/mixed' }, 'Start a mixed session'))));
    } else {
      const playedIn = new Set(rows.map((r) => localDay(r[0]))).size;
      out.push(rollOnView(card('Totals', period === 'all' ? 'All time' : `Last ${period} days`,
        h('div', { class: 'an-figs' }, fig(fmtN(rows.length), 'answers'), fig(`${pct(right, rows.length)}%`, 'right'), fig(fmtN(playedIn), playedIn === 1 ? 'day played' : 'days played'),
          fig(fmtN(streakN), streakN === 1 ? 'day in a row, now' : 'days in a row, now'), fig(fmtN(items.size), 'different items')),
        h('p', { class: 'lede an-lede' }, `${fmtN(right)} of ${fmtN(rows.length)} answers right over ${plural(playedIn, 'day')}. `,
          streakN ? `You have played ${plural(streakN, 'day')} running.` : 'No answers today or yesterday, so the run of days is at zero.'))));

      /* ----- day by day ----- */
      const byDay = new Map();
      for (const r of rows) { const k = localDay(r[0]); const t = byDay.get(k) || { r: 0, m: 0 }; if (r[4]) t.r++; else t.m++; byDay.set(k, t); }
      const nDays = period === 'all' ? Math.min(60, Math.max(14, Math.ceil((Date.now() - Math.min(...rows.map((r) => r[0]))) / DAY) + 1)) : Number(period);
      const bars = [];
      for (let i = nDays - 1; i >= 0; i--) {
        const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i);
        const k = localDay(d), t = byDay.get(k) || { r: 0, m: 0 };
        bars.push({ key: k, label: d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }), short: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
          parts: [{ key: 'r', value: t.r, color: ROLE.right, name: 'right' }, { key: 'm', value: t.m, color: ROLE.missed, name: 'missed' }],
          detail: t.r + t.m ? `${pct(t.r, t.r + t.m)}% right` : 'No answers' });
      }
      const calDays = {};
      for (const r of everything) { const k = localDay(r[0]); calDays[k] = (calDays[k] || 0) + 1; }
      out.push(card('Day by day', `${nDays} days`,
        h('p', { class: 'lede an-lede' }, 'Answers each day, right in green and missed in red.'),
        columns(bars, { height: 170, yLabel: 'Answers per day' }),
        h('div', { class: 'an-cal' }, calendar(calDays, { localDay, label: 'answers', steps: [10, 30, 60, 120] }))));

      /* ----- the series by accuracy ----- */
      out.push(seriesCard(rows));

      /* ----- accuracy by kind ----- */
      const tallyRows = (map, labelOf) => [...map.values()].sort((a, b) => b.total - a.total).map((t) => ({ label: labelOf(t.key), right: t.right, of: t.total }));
      const byCat = L.tally(rows, (r) => { const a = D.any[r[1]]; return a && a.kind === 'fact' ? a.x.cat : null; });
      const byMode = L.tally(rows, (r) => r[3]);
      const byReg = L.tally(rows, (r) => L.decodeHow(r[6]).reg);
      const REGN = { plain: 'Plain', oblique: 'Oblique', cryptic: 'Cryptic' };
      out.push(card('Where you are right', null,
        h('p', { class: 'lede an-lede' }, 'The share right by kind of fact, by mode, and by how the question was put.'),
        h('div', { class: 'an-trio' },
          h('div', {}, sub('By category'), byCat.size ? shareBars(tallyRows(byCat, (k) => CATS[k] || k), { what: 'right' }) : h('p', { class: 'empty' }, 'No facts answered in this period.')),
          h('div', {}, sub('By mode'), shareBars(tallyRows(byMode, (k) => MODES[k] || k), { what: 'right' })),
          h('div', {}, sub('By register'), byReg.size ? shareBars(['plain', 'oblique', 'cryptic'].filter((k) => byReg.has(k)).map((k) => ({ label: REGN[k], right: byReg.get(k).right, of: byReg.get(k).total })), { what: 'right' })
            : h('p', { class: 'empty' }, 'No facts answered in this period.'))),
        cardFold('How the register is counted', ['The register is the one the question was shown in: where a fact has no cryptic form it is asked oblique, and counted as oblique.']).el));

      /* ----- name the episode ----- */
      const placed = rows.map((r) => L.decodeHow(r[6]).place).filter(Boolean);
      const ex = placed.filter((x) => x === 'exact').length, nr = placed.filter((x) => x === 'near').length, ms = placed.filter((x) => x === 'miss').length;
      out.push(rollOnView(card('Naming the episode', placed.length ? `${fmtN(placed.length)} placed` : null,
        placed.length ? [
          h('div', { class: 'an-figs' }, fig(`${pct(ex, placed.length)}%`, 'the exact episode'), fig(`${pct(ex + nr, placed.length)}%`, 'at least the right season')),
          partsBar([{ name: 'exact episode', value: ex, color: ROLE.right }, { name: 'right season', value: nr, color: ROLE.near }, { name: 'wrong season', value: ms, color: ROLE.missed }]),
          cardFold('What counts', ['Every time you placed something on the episode grid: Placement, Bad Coverage, and facts and lines with Name the episode on. The first guess counts.']).el,
        ] : h('p', { class: 'empty' }, 'Nothing placed on the episode grid in this period. Placement, Bad Coverage, and Name the episode in the settings all use it.'))));

      /* ----- missed most ----- */
      const per = new Map();
      for (const r of rows.slice().sort((a, b) => a[0] - b[0])) {
        if (!D.any[r[1]]) continue;
        const t = per.get(r[1]) || { id: r[1], results: [], wrong: 0 };
        t.results.push(r[4] ? 1 : 0);
        if (!r[4]) t.wrong++;
        per.set(r[1], t);
      }
      const worst = [...per.values()].filter((t) => t.wrong).sort((a, b) => b.wrong - a.wrong || a.results.length - b.results.length).slice(0, 12);
      const scale = Math.max(1, ...worst.map((t) => t.results.length));
      out.push(card('Missed most', worst.length ? `${worst.length} items` : null,
        worst.length ? [h('p', { class: 'lede an-lede' }, 'One stripe per answer, oldest first.'),
          h('div', { class: 'nr-list', role: 'list' }, worst.map((t) => {
            const lab = itemLabel(t.id);
            const head2 = h('button', { type: 'button', class: 'nr__head', 'aria-label': `${lab.t}: ${t.results.length - t.wrong} of ${t.results.length} right` },
              h('span', { class: 'nr__kind' }, lab.ep && D.ep[lab.ep] ? epTag(lab.ep) : KIND_NAMES[lab.kind]),
              h('span', { class: 'nr__name' }, h('span', { class: 'nr__label' }, lab.t), h('span', { class: 'nr__hint' }, [KIND_NAMES[lab.kind], lab.a].filter(Boolean).join(' · '))),
              stripeBar(t.results, scale),
              h('span', { class: 'nr__v' }, h('b', {}, fmtN(t.wrong)), ' missed', h('span', { class: 'nr__acc' }, `${pct(t.results.length - t.wrong, t.results.length)}%`)),
              h('span', { class: 'nr__chev', 'aria-hidden': 'true' }, icon('chev', 15)));
            // the row opens on what the answer rests on, with the way to its episode
            const box = h('div', { class: 'lbox nr__box', hidden: true });
            head2.setAttribute('aria-expanded', 'false');
            head2.addEventListener('click', () => {
              if (!box.childNodes.length) {
                box.append(...evidence(t.id, { answer: true }));
                if (lab.ep && D.ep[lab.ep]) box.append(h('p', {}, h('a', { class: 'link', href: `#/bible/${lab.ep}` }, `${epLong(lab.ep)} in the Series Bible`)));
              }
              box.hidden = !box.hidden;
              head2.setAttribute('aria-expanded', String(!box.hidden));
            });
            return h('div', { class: 'nr', role: 'listitem' }, head2, box);
          }))]
          : h('p', { class: 'empty' }, 'Nothing missed in this period.')));

      /* ----- recent sessions ----- */
      const sess = L.sessions(rows).reverse().slice(0, 8);
      out.push(card('Recent sessions', `A break of 30 minutes starts a new one`,
        h('div', { class: 'rows' }, sess.map((s) => {
          const ok = s.rows.filter((r) => r[4]).length;
          const modes = [...new Set(s.rows.map((r) => MODES[r[3]] || r[3]))];
          const mins = Math.max(1, Math.round((s.end - s.start) / 60000));
          return h('div', { class: 'row sess' },
            h('div', { class: 'sess__when' }, new Date(s.start).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }), h('div', { class: 'row__d' }, `${new Date(s.start).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}, ${mins} min`)),
            h('div', { class: 'sess__what' }, modes.join(', '), h('div', { class: 'sess__dots', 'aria-hidden': 'true' }, s.rows.slice(0, 120).map((r) => h('i', { class: r[4] ? '' : r[5] ? 'n' : 'm' })))),
            h('span', { class: 'row__end' }, `${ok} of ${s.rows.length} right`));
        }))));
    }

    /* ----- bests ----- */
    out.push(bestsCard());

    /* ----- retired ----- */
    out.push(retiredCard());
    return out;
  }
}

function seriesCard(rows) {
  const byEp = L.tally(rows, (r) => { const a = D.any[r[1]]; if (!a) return null; const ep = a.kind === 'person' ? null : a.x.ep; return ep && D.ep[ep] ? ep : null; });
  const box = h('div', { class: 'chart' });
  const tip = tooltip(box);
  const grid = h('div', { class: 'epgrid epgrid--map' });
  for (let sn = 1; sn <= 4; sn++) {
    const cells = h('div', { class: 'epgrid__cells' });
    for (const ep of D.seasons[sn - 1]) {
      const t = byEp.get(ep.id);
      const few = !t || t.total < 3;
      const col = t && !few ? rightColor(t.right / t.total) : null;
      const cell = h('a', { class: `groups__cell epmap${!t ? ' epmap--none' : few ? ' epmap--few' : ''}`, href: `#/bible/${ep.id}`,
        style: col ? { background: col.bg, color: col.fg } : null,
        'aria-label': `${epLong(ep.id)}: ${t ? `${t.right} of ${t.total} right` : 'no answers'}` },
      String(ep.e), t ? h('small', {}, `${pct(t.right, t.total)}%`) : null);
      markCard(cell, box, tip, () => [h('strong', {}, epLong(ep.id)), h('div', {}, t ? [h('span', { class: 'v' }, `${t.right} of ${t.total}`), ' right', few ? ' (too few to shade)' : ''] : 'No answers yet')], () => { location.hash = `#/bible/${ep.id}`; });
      cells.append(cell);
    }
    grid.append(h('div', { class: 'epgrid__row', 'data-s': sn }, h('span', { class: 'epgrid__l' }, sdot(sn), `Season ${sn}`), cells));
  }
  box.prepend(grid);
  const seasons = [1, 2, 3, 4].map((sn) => { let r = 0, t = 0; for (const [k, v] of byEp) if (seasonOf(k) === sn) { r += v.right; t += v.total; } return { label: `Season ${sn}`, right: r, of: t }; }).filter((x) => x.of);
  return card('The series by episode', `${byEp.size} of ${D.eps.length} episodes answered`,
    h('p', { class: 'lede an-lede' }, 'The share right for everything tied to an episode: facts, lines, events, lists and bad coverage. Open one for its page.'),
    box, h('div', { class: 'an-key' }, rampKey('Fewer right', 'More right')),
    seasons.length ? h('div', { style: { marginTop: '28px', maxWidth: '640px' } }, sub('By season'), shareBars(seasons, { what: 'right' })) : null,
    cardFold('How the shading works', ['An episode needs three answers before it is shaded; under that it stays grey with its share written in.']).el);
}

function bestsCard() {
  const run = (store.getKv('best:run', null) || {}).best || 0;
  const lists = D.lists.map((l) => ({ l, r: store.getKv(`best:list:${l.id}`, null) })).filter((x) => x.r);
  const perfect = lists.filter((x) => x.r.f >= x.l.items.length);
  const walls = D.walls.filter((w) => (store.getKv(`best:wall:${w.id}`, null) || {}).ok).length;
  const cont = store.getKv('best:cont', {}) || {};
  const runs = (cont.runs || []).slice(0, 5);
  return rollOnView(card('Bests', null,
    h('div', { class: 'an-figs' }, fig(fmtN(run), 'best run on the floor'), fig(`${perfect.length} of ${D.lists.length}`, 'lists complete'),
      fig(`${walls} of ${D.walls.length}`, 'walls solved'), fig(`${cont.p || 0} of ${cont.n || 0}`, 'fives put in order')),
    perfect.length ? [sub('Fastest perfect lists'), h('div', { class: 'rows' }, perfect.sort((a, b) => a.r.s - b.r.s).slice(0, 6).map(({ l, r }) =>
      h('a', { class: 'row', href: `#/roll-call/${l.route}` }, h('div', { class: 'row__body' }, h('div', { class: 'row__t' }, l.title), h('div', { class: 'row__d' }, `All ${l.items.length}`)), h('span', { class: 'row__end' }, L.fmtTime(r.s)))))] : null,
    runs.length ? [sub('Continuity runs placed one at a time'), h('div', { class: 'rows' }, runs.map((x) =>
      h('div', { class: 'row' }, h('div', { class: 'row__body' }, h('div', { class: 'row__t' }, x.label || 'Continuity'), h('div', { class: 'row__d' }, new Date(x.at).toLocaleDateString())), h('span', { class: 'row__end' }, `${x.right} of ${x.n} right`))))] : null));
}

function retiredCard() {
  const ids = store.getKv('retired', []) || [];
  const box = h('div', { class: 'rows' });
  const paint = () => {
    const now = store.getKv('retired', []) || [];
    box.replaceChildren(...(now.length ? now.slice().reverse().map((id) => {
      const lab = itemLabel(id);
      const b = h('button', { type: 'button', class: 'btn small', 'data-restore': id }, 'Restore');
      b.addEventListener('click', () => { store.restore(id); paint(); });
      const lt = lab ? linesToggle(() => evidence(id)) : null;
      return h('div', { class: 'lrow' }, h('div', { class: 'row' }, h('div', { class: 'row__body' },
        h('div', { class: 'retired__t' }, lab ? lab.t : id),
        h('div', { class: 'retired__k' }, lab ? [KIND_NAMES[lab.kind], lab.a, lab.ep && D.ep[lab.ep] ? epLong(lab.ep) : null].filter(Boolean).join(' · ') : 'No longer in the data')), lt ? lt.btn : null, b), lt ? lt.box : null);
    }) : [h('p', { class: 'empty' }, 'Nothing retired. Once an item is answered, Retire takes it out of every mode; it shows here to bring back.')]));
  };
  paint();
  const el = card('Retired', ids.length ? plural(ids.length, 'item') : null, box);
  el.id = 'retired';
  return el;
}
