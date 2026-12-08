# Boar on the Floor, rebuilt on the Study Hub shell

## Why this rebuild

Jack played the first version (a single-file page, `site/index.html`, published as an artifact) and
rejected its look outright: "insanely vibe-coded… the black background and the fill, the fonts,
everything… just kind of a basic list." He told me what to do instead: **model it on Study Hub**, the app
he built for a friend (Study Hub). "We can rip off blatantly the UI that I used
for that project… I like the way that everything is organized over there": a left sidebar that organises
everything, and a section that analyses performance (he called it "career" or "archive"; in Study Hub it
is the Analytics page, whose charts are themselves copied from his BryceCast career page).

The mechanics of the first version were liked ("some of the other features are pretty clever", "the sides
thing is looking cool", "some of these lists are deep cuts"). So: **keep the game logic, replace the
skin and the structure, add the changes below.**

It will run on his Mac mini, reachable only on his tailnet, as its own small app. One player, no sign-in.

## What exists (read before writing anything)

In this repo:

- `site/index.html`: the first version, 2,400 lines, vanilla JS. Its game logic is sound and tested: the
  pure block between `LOGIC-BEGIN` and `LOGIC-END` (answer matching, Leitner scheduling, queue building,
  ordering and placement scoring), the runners for each kind of item, and the modes. **Port this logic
  into modules; do not rewrite the rules.** `tools/test_app_logic.mjs` tests the pure block.
- `brief/APP.md`: the original spec. Its sections on modes, the episode grid, answer matching and the
  "name the episode" modifier still hold. Its "Art direction" and "Artifact page contract" sections are
  **void** (no script-page look, no Courier, no dark theme, no artifact rules).
- `server/app.py`: the server, finished and tested (`tests/test_server.py`). Do not change its API
  without need; if you must, update the tests. It serves `web/` and this API (all JSON; every POST must
  send the header `X-Boar: 1`):
  - `GET /api/state` → `{now, version, items: {id: state}, kv: {key: {value, t}}}`
  - `POST /api/attempt` one attempt `{cid, at, item, kind, mode, right, near?, how?, ms?, detail?, state?}`
    (`cid` is a client-made unique id so a retry is stored once; `state` is the item's new scheduling
    state, kept if its `t` is the newest; `log:false` saves state without logging an attempt)
  - `POST /api/attempts` `{attempts:[…]}` the same, batched (for flushing an offline queue)
  - `POST /api/kv` `{key, value, t}` newest `t` wins. Use for `settings`, `retired` (list of ids),
    `best:<mode>` and anything else that is one small JSON value.
  - `GET /api/attempts?since=<ms>` → `{now, rows: [[at, item, kind, mode, right, near, how, ms], …]}`
  - `POST /api/reset` `{confirm:"reset", scope:"all"|"items"}`
  - `GET /healthz`, `GET /api/version`
  The server sends a CSP of `default-src 'self'`: **no inline scripts, no CDNs, no remote fonts.**
  It must keep running on **Python 3.9**.
- `web/data.json`: the content, one JSON array, one record per line, kind in `k`. Same shapes as
  `brief/APP.md` describes, with these changes:
  - `fact` now has `tier` (`"core"` or `"bench"`; bench questions are weaker and off by default) and
    `quote` (the script excerpt the answer comes from). `plain` is always present; **`oblique` and
    `cryptic` may each be missing** (fall back: cryptic → oblique → plain).
  - `poorly` has `hint` (plainer wording, shown after a wrong guess) and may be about an episode (`ep`)
    or a character (`who: {a, alt}`).
  - `wall` has `level` (a short difficulty label).
  The file is rebuilt while you work (questions are being cut); never hard-code against its contents
  and never edit it.

In Study Hub (**read-only: do not change, run, or deploy anything
there**; his friend sits an exam on it this week):

- Shell: `web/index.html`, `web/app.js` (`TABS`, `drawShell`, router), `web/app.css` (sidebar, page
  frame, phone tab bar, `.screen-head`, `.disc` rows).
- Tokens and type: `web/css/tokens.css`, `web/css/responsive.css`, `web/fonts/` (Schibsted Grotesk, OFL).
- Controls: `web/js/dom.js` (`h`, `api`, `icon`, `segmented`, `dropdown`, `sheet`, `filterBar`).
- Performance page: `web/js/analytics.js`, `web/js/charts.js`, `web/css/charts.css`, `web/css/analytics.css`,
  `web/js/v2cards.js`.
- Practice flow for how a question, its answer and the next step are laid out: `web/js/practice/*`.

Copy what you need from Study Hub into this repo's `web/` (it is his own code) and strip everything about
the GRE: countdown, GregMat, tutor chat, voice, sign-in, admin, onboarding, session replay.

## Build

`web/index.html`, `web/app.js`, `web/css/*`, `web/js/*` as plain ES modules. No build step, no framework,
no npm dependencies at runtime. Light theme only, as Study Hub is.

### Shell

Study Hub's shell, as closely as you can: the same sidebar, page frame, type, spacing, controls, and the
same phone layout (top bar plus bottom tab bar under 900 px). Sidebar groups:

- **Today**: what is due, one button to start a mixed session, and the episode map (the 4-season grid
  shaded by mastery, each cell linking to that episode's Bible page).
- **Practice**: Mixed · Cold Read · Roll Call · Sides · Who Said It · Bad Coverage
- **Puzzles**: Continuity · Placement · Fours
- **Boar on the Floor** (the three-misses gauntlet)
- **Series Bible** (episodes, search)
- **Record** (performance; see below)
- Settings can live at the foot of the sidebar or inside Record.

Seasons keep a fixed colour each, everywhere a season appears (grid rows, episode tags, charts), taken
from Study Hub's categorical tokens rather than new hex values.

### Changes he asked for

1. **Script quote under the answer.** After a fact is answered show the `quote` as the line from the
   script, then the `note`. He wants "the exact quote or the exact script in text"; the note stays
   ("it makes me smile").
2. **Retire.** Every item, once revealed, has a quiet "Retire" control: he never sees it again in any
   mode. Record has a Retired list with restore. Stored under `kv` key `retired`.
3. **Esc gives up from anywhere** on the page while a question is open, not only inside the input.
4. **Mixed** (new mode, and the big button on Today): an endless shuffle of facts, lists, quotes, people
   cards, bad coverage and placement, each kind switchable, no lives. The gauntlet stays as the version
   with three lives.
5. **Bench.** A setting "Include the bench" (off by default) adds `tier:"bench"` facts everywhere.
6. **How often misses return.** A setting for when a missed item comes back within a session (after
   about 4 items, after about 10, or not until its due date), and for review load (relaxed, standard,
   heavy: scale the Leitner intervals). He liked that a missed one came back; he wants to tune it.
7. **Continuity, reworked.** His complaints: five beats is too few for a season; and the check "just
   crosses out the ones I got wrong and then lists all of them below… I have to remember which beat I
   put in which order." What to build:
   - Scope (one episode / one season / the series) and size (**5, 10, or All**: every beat in scope,
     which is 12 for an episode, around 120 for a season and around 470 for the series).
   - For 10 and All, ordering by drag is hopeless. Use **insertion**: beats are dealt one at a time and
     he taps the gap in his growing timeline where it belongs. Feedback is immediate: placed right, it
     locks in and shows its episode tag; placed wrong, it slides to where it belonged, marked as a miss.
     The timeline is therefore always correct and always shows what he has learned. A long run can be
     left and resumed (keep the in-progress run in `kv`).
   - For 5, keep arrange-then-check, but show the correction **in place**: after Check, the list itself
     becomes the correct order, each row tagged with its episode and with where he had put it ("you had
     this 4th", an arrow for direction and distance), right ones marked as right. No second list.
8. **Record** (the "career/archive" page). Model the layout and charts on Study Hub's Analytics page.
   Read `/api/attempts` and join to `data.json` in the browser. Show at least: totals and current streak
   of days played; a calendar or columns of attempts per day with accuracy; the 39-episode grid by
   accuracy; accuracy by category, by mode and by phrasing register; "name the episode" accuracy (exact,
   right season, wrong); the items missed most; recent sessions; retired items. Sensible empty states,
   since he starts from zero.
9. **Bad Coverage** shows only the oblique line first. After the first wrong guess show the `hint`
   ("Put plainly: …") and, for an episode, the season; then the reveal with `why`.

### Progress

The server is the store. On load `GET /api/state`. After each answer compute the item's new state in the
browser (the existing Leitner logic), then `POST /api/attempt` with the attempt and the state. Keep a
small queue in `localStorage` for sends that fail (he may open it off the tailnet's reach mid-session)
and flush it with `/api/attempts` when the server answers again; show a quiet "saving" or "not saved yet"
state, never a blocking error. Settings, retired ids, best runs, list and wall results go through
`/api/kv`. A reset control with an in-page confirmation step calls `/api/reset`.

### Keep from version one

Three registers with fallback; the "name the episode" modifier and the shared episode grid (numbers
only); typed answers with the same fair matching; multi-part answers filling slots; "I was right" /
"I was wrong"; Roll Call with clues and strict order; Sides with people and fact decks; Who Said It;
Placement; Fours with its level label; the gauntlet; the Series Bible with search; the settings strip
(register, seasons, depth, categories) shared by Cold Read, Mixed and the gauntlet; keyboard flow (Enter
answers and advances).

### Copy

Plain, dry, short, like Study Hub's. Controls say what they do. No exclamation marks, no praise.

## Out of scope for you

Deploying, the Mac mini, launchd, Tailscale, git remotes. Do not run ssh. Do not touch `content/`,
`tools/build*.py`, `tools/validate*.py`, `tools/quotes.py`, `brief/`, or `site/`.

## Verification before you report

- `python3 -m unittest discover -s tests` passes. Add `tests/logic.test.mjs` (run with
  `node --test tests/`) covering the ported pure logic plus the new pieces: tier filtering, register
  fallback when `oblique`/`cryptic` are missing, retire filtering, insertion scoring for Continuity,
  the in-session return rule, the offline queue.
- `node --check` every file under `web/`.
- Run the server on a free port with a temporary data folder
  (`PORT=8421 BOAR_DATA=$(mktemp -d) python3 server/app.py`), fetch `/`, `/app.js`, `/data.json`,
  `/api/state`; stop it when done. Never leave a server running.
- Look at it with headless Playwright. Drive every sidebar destination at 1440 px and 390 px, play at least one
  item in each mode including a 10-beat insertion run and a retire, and confirm no console errors and no
  horizontal scroll. Do not use the in-app Browser pane tools (`mcp__Claude_Browser__*`); another process
  is using that pane.
- Compare screenshots against Study Hub's own look (render Study Hub's static `web/` files if useful,
  but do not start its server against real data). If a screen does not look like it belongs to the same
  family as Study Hub, fix it before reporting.

Report: what is built and what is not, anything you changed in the server, how each numbered change
above is met, anything fragile, how to run it, and where the main pieces live.
