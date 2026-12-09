# Boar on the Floor

A hard *Succession* trivia trainer for one player. Built after winning a head-to-head *Succession* trivia match on [The Pressure Cooker](https://www.instagram.com/p/Da3tiEbuFE1/) 10–1 (dressed as a hot dog), then rebuilt from scratch against all 39 episodes so the questions actually test the deep cuts.

Zero runtime dependencies: Python 3.9+ standard library on the server, plain ES modules in `web/`, and a single SQLite file for progress and notes.

![A Cold Read question answered: "What nickname does the bride's mother greet the gangly cousin with, explaining what he looked like at birth?" The typed answer, Greg the Egg, is marked right, with the other accepted spellings and the line as aired in S1 E9.](docs/screenshots/desktop-cold-read-answer.png)

## Quickstart

```bash
git clone https://github.com/riddlejack/boar-on-the-floor.git
cd boar-on-the-floor
python3 server/app.py
```

Open `http://127.0.0.1:8410`. Your progress is stored locally in `./data/boar.sqlite` (configurable with `BOAR_DATA`, `PORT`, and `BOAR_BIND`).

## Modes

**Practice**
- **Mixed** — weighted mix across all drill types, scheduled with Leitner spaced repetition.
- **Cold Read** — 1,350 typed-answer facts across 10 categories (names, places, insults, numbers, objects, food, culture, orgs, lines, deeds) in three phrasing registers: **Plain**, **Oblique**, and **Cryptic**, plus an optional *"and which episode?"* toggle.
- **Roll Call** — 169 Sporcle-style fill-in lists (episode-level and series-wide, ordered and unordered).
- **Sides** — 250 minor and recurring characters, three escalating clues each.
- **Who Said It** — 375 single-line dialogue attributions with fuzzy speaker matching.
- **Bad Coverage** — 97 episodes and characters explained poorly; one wrong guess unlocks a plainer hint.

**Puzzles & Gauntlet**
- **Continuity** — insert episode beats into chronological order on a live timeline.
- **Placement** — place an event into its exact episode on the 4-season grid.
- **Fours** — five 16-tile *Connections*-style walls, each engineered for a single valid solution.
- **Boar on the Floor** — three-misses gauntlet across the deck.
- **Series Bible & Record** — browse every episode's deck, track accuracy/streaks/mastery, and log card notes.

| Fours | Cold Read on a phone, Night shift (390 px) |
|---|---|
| ![Fours 16-tile puzzle board](docs/screenshots/desktop-fours.png) | <img src="docs/screenshots/mobile-cold-read.png" width="300" alt="A Cold Read question on a phone in Night shift: when the board makes the brothers co-CEOs, the cousin hails the king three times. What does he add? The answer is typed in, ready to submit."> |

## Quality Gate & Content Pipeline

Questions were extracted episode by episode (`content/episodes/sXXeYY.json`), audited, and graded (`content/grades.json`) on difficulty, answer leakage, and fairness. The build script (`tools/build.py`) enforces the gate automatically:

- **1,350 facts kept** (828 core + 522 bench deep cuts)
- **606 items cut** (basic plot questions, leaky phrasings, ambiguous speaker attributions — logged in `content/audit/cuts.json`)
- **Hand patches** live in `content/patches.json` so item IDs stay stable and saved progress never drifts.

### Rebuilding `web/data.json`

```bash
# Public build (no transcripts required)
python3 -I tools/build.py --no-transcripts
python3 -I tools/validate_series.py
```

### Optional local transcripts

No copyrighted HBO episode transcripts or caption files are included in this repository. If you have your own local folder of episode caption files (`s01e01.txt` .. `s04e10.txt`), point `BOAR_TRANSCRIPTS` at it to run full verbatim verification and enable the in-app episode transcript pop-up (`web/tx/`, gitignored):

```bash
export BOAR_TRANSCRIPTS=/path/to/aired_transcripts
python3 -I tools/validate.py all
python3 -I tools/build_coverage.py
python3 -I tools/build.py
```

## Layout

- `server/app.py` — zero-dependency Python HTTP server + SQLite JSON API (multi-device rev polling + offline queue sync).
- `web/` — plain ES-module web app, light & Night Shift themes, self-hosted Schibsted Grotesk font (`web/data.json` is generated; do not edit by hand).
- `content/` — per-episode structured trivia (`episodes/`), curated series decks (`series/`), quality grades (`grades.json`), hand fixes (`patches.json`), and audit records (`audit/`).
- `tools/` — validation, grading, and content build pipeline.
- `tests/` — Python server/data tests and Node pure-logic tests.
- `HOSTING.md` — optional macOS `launchd` + Tailscale self-hosting setup.

## Tests

```bash
python3 -m unittest discover -s tests
node --test tests/*.test.mjs
```

## Feedback Log

Notes left from the **Note** button on any answered card (or the Feedback page) are stored in SQLite and can be triaged from the CLI:

```bash
python3 scripts/notes.py                          # open notes (defaults to http://127.0.0.1:8410)
python3 scripts/notes.py done 3 5 -m "Fixed"      # mark done with a reply shown in the UI
```

## License

Code is released under the [MIT License](LICENSE). *Succession* and all related characters and marks belong to HBO / Warner Bros. Discovery; this is an unofficial fan-made trivia trainer.
