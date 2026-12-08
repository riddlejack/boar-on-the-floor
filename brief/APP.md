# Boar on the Floor: app spec

A personal, very hard *Succession* trivia trainer for one superfan (Jack). He will use it on his phone
as much as his laptop. It is published as a Claude Artifact (a single HTML page plus a data file), so it
must obey the page contract at the bottom of this file.

Deliverable: `site/index.html` (all CSS and JS inline) reading `site/data.json` by relative `fetch`.
No build step, no framework required (vanilla JS is preferred; keep it one readable file with clear
sections). Do not edit `site/data.json`, `tools/`, `content/` or `brief/`.

## Who it is for and what he asked for

- He wants niche facts drilled, with **difficulty controlled by how the question is phrased**, plus an
  "and which episode was that?" modifier (he once kept a memory palace of the show).
- Sporcle-style fill-in lists, flashcards for proper nouns, a "movies explained poorly" game for
  episodes, some logic/ordering play.
- He hates lazy quiz UI and typical AI-generated design. He said: look at his two sites to understand
  how he keeps things clean, but give this its own identity. Read (do not modify) enough of these to
  absorb the restraint, spacing, type discipline and copy tone:
  - Personal Website (start at `src/styles.css`, `src/App.tsx`, `docs/START-HERE.md`)
  - BryceCast (start at `src/app`, `src/screens`, `index.html`)
  Do not search outside those two folders and this project.

## Data

`site/data.json` is one JSON array, one record per line, each with a kind field `k`:

- `ep`: `{id:"s02e07", s:2, e:7, title:"Return"}` (always all 39)
- `fact`: `{id, ep, scene, cat, niche(1-5), plain, oblique, cryptic?, answers:[{a, alt:[]}], grade:"exact"|"open", note}`
  - `cat` is one of name, place, insult, number, object, food, culture, org, line, deed
  - `plain` / `oblique` / `cryptic` are three phrasings of the same question, easiest to hardest.
    `cryptic` exists on roughly a third of facts.
  - several `answers` entries means every part is required (e.g. both parents' names)
- `list`: `{id, ep|null, title, prompt, oblique?, items:[{a, alt:[], clue?}], ordered, note?}`
- `person`: `{id, name, alt:[], kind:"seen"|"mentioned", eps:[...], role, clues:[hardest, middle, easiest]}`
- `beat`: `{id, ep, i (order within episode), t, w (3 headline, 2 plot point, 1 small moment)}`
- `quote`: `{id, ep, q, by, to?, ctx?}`
- `poorly`: `{id, ep, text, why, level?(1-3)}` (an episode "explained poorly")
- `wall`: `{id, groups:[{label, items:[4 strings]}], note?}` (may be absent; hide that mode when there are none)

The file currently holds one finished episode (s02e07) as a sample; the full set (about 1,700 facts)
arrives later in the same shape. **Every mode must behave sensibly with one episode and with 39**, and
with any kind missing entirely.

## Modes

Names come from script and TV-production vocabulary; each has a plain subtitle so nobody has to guess.

1. **Cold Read** (one question at a time). The core drill.
   - A settings strip, persisted, shared with Boar on the Floor:
     - Register: Plain / Oblique / Cryptic. If a fact has no `cryptic`, fall back to `oblique`.
     - "Name the episode" toggle: after answering, the player must also place the fact on the episode
       grid (see below).
     - Seasons 1-4 (multi-select), minimum depth (`niche`), categories (multi-select).
   - Typed answers. Single-answer `exact` facts: type, Enter, verdict. Multi-part facts: one input, each
     correct entry fills its slot as soon as it matches (no Enter needed), a "Give up" control ends it.
     `open` facts: "Show answer", then the player marks Got it / Missed.
   - After the verdict show the answer, the `note`, the scene, and the episode (season/episode/title).
     Always offer **"I was right"** to overturn a miss (typos, variants) and "I was wrong" for the reverse.
   - A queue driven by spaced repetition (below): due items first, then unseen, then the rest.
   - Keyboard: Enter submits / advances, Esc or a visible control for "don't know".
2. **Roll Call** (name everything on the list; Sporcle-style).
   - Pick a list (grouped by season then episode; series-wide lists with `ep:null` first).
   - Count-up timer that starts on first keystroke. Entries are accepted the moment they match, input
     clears. Slots are redaction bars; a "clues" toggle shows each slot's `clue`. `ordered` lists must be
     filled in order when a "strict order" toggle is on, otherwise any order.
   - Give up reveals the rest, distinguishing found from missed. Save best score and time per list.
3. **Sides** (flashcards). Decks: People (role on the front, name on the back; reversible; an optional
   clue mode that reveals `clues` one at a time, hardest first), and Facts filtered by category/season.
   Flip, then Again / Hard / Good. Swipe on touch, arrow keys/space on desktop.
4. **Bad Coverage** (episodes explained poorly). Show the `text` large. The player places it on the
   episode grid. One wrong guess allowed: after it, reveal the season. Then show the episode and `why`.
5. **Who Said It**. A quote typeset as screenplay dialogue with the character cue redacted. The player
   types the speaker (autocomplete from all `by` values in the data). With "Name the episode" on, also
   place it.
6. **Continuity** (put events in order). Five beats; reorder by drag on desktop and by tap-to-pick-then-
   tap-to-place or up/down controls on touch. Three scopes: within one episode (hardest), within one
   season (one beat per episode), across the series. Hide scopes the data cannot support yet. Score by
   how many are in the right position; show the correct order with episode labels after.
7. **Placement** (which episode?). A beat is shown; place it on the episode grid. Depth control picks
   `w` 3 / 2 / 1.
8. **Fours** (find four groups of four). 16 tiles, select four, submit; four mistakes allowed. Only when
   `wall` records exist.
9. **Boar on the Floor** (the gauntlet). Mixed items from every mode using the settings strip; three
   misses and the run ends. Track best run. Keep the copy dry; one deadpan line at the end is enough.
10. **Series Bible** (browse and search). Episode pages: beats in order, people, lists, and every fact with
    answers hidden until tapped (plus a "show all answers" study toggle). A search box over everything.

### The episode grid

One shared control: four rows (seasons), up to ten cells each, numbers only (no titles, they would give
the answer away). Used to *answer* "which episode" everywhere, and on the home screen to *show* mastery
(cell shading by share of that episode's facts answered correctly at least once; tap to open its Bible
page). Scoring when used as an answer: exact episode = right; right season = "near" (shown, counts as a
miss for streaks/SRS but is reported separately in stats). Cells need touch targets of at least 40px.

### Home

Not a dashboard of cards. A typographic contents page: the name, the episode grid as the map of what he
knows, then the modes as a list with their one-line descriptions and a small live stat each (e.g. "214
due", "3 of 41 lists perfected", "best run 17"). Works in one column on a phone.

## Answer matching (must feel fair)

- Normalise both sides: lowercase, strip diacritics, `&` to `and`, drop punctuation, collapse spaces,
  drop a leading a/an/the.
- A typed entry matches a part if it equals `a` or any `alt` after normalising, or is within edit
  distance 1 (lengths 5-8) or 2 (length 9+) of one of them. No fuzziness for numbers or strings under 5.
- Never auto-accept a partial name unless it is in `alt`.
- Put this in small pure functions and unit-test them with `node` (see Verification).

## Spaced repetition and progress

- Per item (facts, people cards, poorly, quotes, beats): `{b: box 0-4, d: due timestamp, n: seen,
  r: right, t: last update}`. Leitner: right moves up a box (intervals 0, 1, 3, 7, 21 days), miss goes to
  box 0. Per list: best found count and best time. Global: settings, best gauntlet run.
- Storage is **local-first**: `localStorage` (wrapped in try/catch; the app must work with storage
  unavailable). Additionally, when the Artifact runtime is present, sync to the viewer's private
  per-user area so his phone and laptop share progress:
  `capabilities: {db: {}, user: {}}`, `const db = await claude.use("db")`, `const user = await
  claude.use("user")`, documents under `data/users/<await user.id()>/…`. Read the type definitions before
  writing any of this, they are authoritative:
  `/private/tmp/claude-501/bundled-skills/2.1.331/cf8514668c01db4694fd6b722f05f984/artifact-capabilities/0.2.100/claude.d.ts`,
  `…/db.d.ts`, `…/user.d.ts`.
  - `window.claude` may be absent (local testing) and `use()` may resolve `null`: then stay local only.
    Never block first paint on it; it resolves later.
  - Shard progress into a few documents (for example one per season plus one for lists/settings) so no
    document grows large; write debounced (one write at a time per doc, only on change); merge remote
    and local per item by newest `t`; handle `quota_exceeded`/errors by staying local and showing a
    small unobtrusive "not synced" state.
- A small "Progress" area (in the Bible or a settings sheet): totals, per-season accuracy, and a reset
  with an in-page confirmation step (`confirm()` does nothing in the viewer).

## Art direction

The page is a **screenplay page**. That is the one idea; everything follows from it and nothing else
gets decorated.

- Type: `Courier Prime` for anything that is script (question text, slug lines, dialogue, redactions),
  `Libre Franklin` for interface chrome and headings (newsroom gothic; the show is about a news empire).
  Both from Google Fonts with real fallbacks. A strict small type scale.
- Each question is typeset like script: a slug line for the scene in caps (the fact's `scene`), the
  question as action text, the episode in the top-right corner where a script's page number sits.
  Quotes are dialogue blocks with a centred character cue.
- **Revision colours carry the season.** Production script revisions are issued on coloured paper in a
  fixed order: white, blue, pink, yellow. Season 1 pages are white, season 2 blue, season 3 pink,
  season 4 yellow (pale tints, with considered dark-theme equivalents). When the player has to name the
  episode, the page stays white until the reveal, then takes its season's colour. Use the same four
  colours for the grid rows and anywhere a season is shown, so the colour becomes a memory cue.
- **Blanks are redaction bars** that clear when answered.
- **Right and wrong are pencil marks**: a correct answer is underlined, a wrong one is struck through
  (Logan's pencil line under, or through, Kendall's name). No green ticks, no red crosses, no confetti.
- Neutral, slightly cool paper and ink; no warm cream, no terracotta, no near-black-with-acid-accent, no
  gradients, no glassmorphism, no emoji, no icon-in-a-rounded-square cards, no drop shadows on
  everything, no pill buttons everywhere. Borders and radius used sparingly and by role. Left-aligned,
  not centred.
- Motion: almost none. The revision-colour reveal and the redaction clearing are the two moments.
  Respect `prefers-reduced-motion`.
- Copy: plain, dry, short. Controls say what they do. No exclamation marks, no "Great job".
- Phone first: one hand, thumb-reachable primary control, input not hidden by the keyboard, no hover-only
  affordances.

## Artifact page contract (hard rules)

- Write page content directly: **no** `<!DOCTYPE>`, `<html>`, `<head>` or `<body>` tags. Start the file
  with `<title>Boar on the Floor</title>`, then `<meta name="claude:viewport-fit-sides" content="cover">`,
  the Google Fonts `<link>`, then `<style>`. The host adds charset, viewport (`viewport-fit=cover`) and a
  small reset (`:root` padded top/bottom by safe-area insets: keep it; `[hidden]{display:none!important}`:
  toggle with `el.hidden`).
- Side gutter on one outer wrapper: `padding-left: max(16px, env(safe-area-inset-left, 0px))` and the same
  on the right; vertical padding via `padding-block`. Anything fixed to an edge adds that edge's
  `env(safe-area-inset-*)`. A sticky header uses `top: env(safe-area-inset-top, 0px)`. Use `height: 100%`
  on html/body rather than `100vh` if you need full height. The body never scrolls sideways at 375px.
- CSP: external scripts only from cdnjs/jsdelivr/unpkg (pinned versions); stylesheets only from
  `fonts.googleapis.com`. No other network requests except `fetch("data.json")`. No images from other hosts.
- Themes: every colour is a token defined on bare `:root` (light), redefined in
  `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { …; color-scheme: dark } }` and
  again in `:root[data-theme="dark"] { …; color-scheme: dark }`. `body` sets an explicit background from
  a token. No literal colours in component rules.
- `alert`/`confirm`/`prompt` do nothing; downloads and `window.print` do not work; no service workers.
- Routing: only a plain `#name` (ASCII letters, digits, hyphens) survives, never `#/path` or
  `#a=b`. Route with names like `#cold-read`, `#roll-call`, `#bible-s02e07`; render on load and on
  `hashchange`. Do not use `settings`, `sidebar`, `customize`, `upgrade`, `downloads` or `comment-*`.
- Give every form control a stable `id`. Visible keyboard focus states.
- Values from the data file are text: set with `textContent` or escape before building HTML.
- Optional: register `window.claude?.hot?.snapshot(...)` so an in-progress round survives a republish.

## Verification you must do before reporting

- Extract the pure logic (normalise/match, SRS scheduling, queue selection, continuity scoring) so it can
  be exercised from `node`, and run a short test script from the scratch area of this project
  (`tools/test_app_logic.mjs` is fine). Include matching cases: "phillip cleave" / "Philip Cleave" /
  "cleave" (alt) accepted, "steve" accepted via alt, "there" not accepted for "Theresa".
- `node --check` the page script (extract it to a temp file).
- Serve `site/` locally (`python3 -m http.server` on a free port, stop it when done) and fetch the page
  and data to confirm both load. If you have a browser tool available, load every mode once at 390px and
  1280px, light and dark, and fix what you see. If you do not, say so plainly.

Report: what is built, what is not, anything you were unsure about, and how to run it locally.
