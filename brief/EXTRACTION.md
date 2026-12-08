# Succession trivia: per-episode extraction brief

You are building the content for a personal, very hard *Succession* trivia site. The owner knows the show
extremely well (he once kept a memory palace of it). He reads the caption transcripts and wants **every
layer of information a scene introduces** pulled out and turned into questions whose *phrasing* is as
carefully made as the facts are niche. Plot-level questions are worthless to him.

For each episode you are assigned, read the whole transcript, then write one JSON file.

## Sources

- Transcript: `$BOAR_TRANSCRIPTS/sXXeYY.txt`
  (read-only). It is derived from broadcast captions. Things to know:
  - Most episodes open with a **"previously on" recap** of older episodes, and many end with a **"next
    on" preview** and an **"Inside the Episode" featurette** (cast and writers talking, lines repeated).
    Find the first and last line of the episode proper and record them in the output as
    `"body": {"start": N, "end": M}` (1-based line numbers of the transcript file). Nothing outside the
    body may become a fact, quote, beat or evidence; the checker only searches the body. You may use a
    speaker label from the featurette to confirm who says a line that also appears in the body.
  - Speaker labels are partial. Attribute a line only when the label or the context makes it certain.
    When you cannot tell who speaks, phrase the question around it ("someone at the table says…") or
    drop it. Caption stage directions, e.g. "(CAMERA CLICKING)", count as evidence.
  - Seasons 3-4 break lines every few words; read across line breaks.
  - Captions sometimes misspell names. For canonical spellings of credited characters, check the
    episode's section in your local `SIDE_CHARACTERS_BY_EPISODE.md` cast-credits reference.
    **The credit spelling wins** for the displayed answer (`a`, `name`); the caption spelling goes in `alt`.
    A surname you know from the credits or another episode may go in `alt` even if this transcript
    never says it.
- A finished file that passed review: `content/episodes/s02e07.json` in the project root. Skim its first
  couple of hundred lines to see the standard. Do not imitate its sentence patterns; vary yours.
- Only what is in the aired transcript counts. Your memory of the show helps you understand scenes
  (who is speaking, where they are, what the stakes are) but every answer must be supported by words in
  the transcript. If you "remember" a detail and cannot find it, leave it out.
- Do not copy long passages. Evidence snippets and quotes are short (limits below).

## Episode list (for anchors and cross-references)

S1: 1 Celebration · 2 Shit Show at the Fuck Factory · 3 Lifeboats · 4 Sad Sack Wasp Trap · 5 I Went to Market ·
6 Which Side Are You On? · 7 Austerlitz · 8 Prague · 9 Pre-Nuptial · 10 Nobody Is Ever Missing
S2: 1 The Summer Palace · 2 Vaulter · 3 Hunting · 4 Safe Room · 5 Tern Haven · 6 Argestes · 7 Return ·
8 Dundee · 9 DC · 10 This Is Not for Tears
S3: 1 Secession · 2 Mass in Time of War · 3 The Disruption · 4 Lion in the Meadow · 5 Retired Janitors of Idaho ·
6 What It Takes · 7 Too Much Birthday · 8 Chiantishire · 9 All the Bells Say
S4: 1 The Munsters · 2 Rehearsal · 3 Connor's Wedding · 4 Honeymoon States · 5 Kill List · 6 Living+ ·
7 Tailgate Party · 8 America Decides · 9 Church and State · 10 With Open Eyes

## How to mine a scene: the layers

Go scene by scene. For each scene ask what it *introduces*, layer by layer:

- who is present, who arrives with whom, **who introduces themselves or is introduced to whom**
- every **name** spoken: minor characters, staff, relatives, people only mentioned, real people referenced
- where it is (country, town, building, room that matters) and **how they got there**
- what is **offered, eaten, drunk, given, worn, driven, read, watched, sung**
- every **number**: money, percentages, ages, dates, counts, times, floor numbers, vote tallies
- **what someone is called**: nicknames, insults, comparisons, job titles, terms of abuse
- unusual word choices, coinages, foreign words, phrases someone repeats
- companies, brands, publications, products, shows, books, films, songs, historical figures
- deal mechanics: offers, demands, prices, conditions
- who is sent where, who is told to do what, who refuses

Worked example, the Dodds house scene in S2E7 "Return". The transcript gives: Max greets them; Colin
introduces himself to Max; Max says mother, father and the boy's uncle are there; the photographer is
Phillip Cleave; Logan tells Kendall not to sit in the car "like a Labrador"; the uncle is Paul; "Steven and
Theresa are in the lounge"; Theresa offers "a tea or a coffee"; Logan declines. That one short scene
yields at least: the parents' names, the uncle's name, the photographer's name, the handler's name, who
Colin introduces himself to, the Labrador line, what was offered, Logan's reply, who came on the visit,
and how they travelled. **That density is the target.**

What is *not* a fact worth asking: incidental staging with nothing nameable in it. "Which room are Steven
and Theresa in?" (the lounge) is a bad question. A good niche fact is a proper noun, a number, a chosen
word, a specific object, or a deliberate choice by a character.

## Question phrasing: three registers

Every fact gets up to three phrasings of the *same* question with the *same* answer.

1. `plain`: a natural, complete question. May use character names and context freely.
2. `oblique`: the giveaway proper nouns are replaced by descriptions you can only decode if you know the
   show. "Andrew Dodds" becomes "the waiter who drowned on the night of Shiv's wedding". Main-character
   names may stay.
3. `cryptic` (required on at least 20 facts per episode; omit it only where it would be forced): **no
   names of any recurring character** (the Roys, Tom, Greg, or any of the regulars listed under
   `people` below) and no episode title of this episode. Anchor it by relation instead:
   position relative to another episode ("in the episode before 'Dundee'", "two episodes after the vote of
   no confidence"), roles ("the patriarch", "the eldest son", "three of the regulars", "the family's
   security man"), or what happened just before or after. It must still have exactly one right answer for
   someone with total recall.

Calibration, same scene:

| Fact | plain | oblique | cryptic |
|---|---|---|---|
| Steven + Theresa | What are the first names of Andrew Dodds' parents? | What are the first names of the parents of the waiter who drowned on the night of Shiv's wedding? | In the episode before "Dundee", three of the regulars are driven to a family home in England. Name the couple who live there. |
| Philip Cleave | Who is the photographer Max introduces outside the Dodds house? | When Logan pays his respects to the dead waiter's family, a photographer is on hand. What is his name? | A condolence call in season two doubles as a photo opportunity. Name the man holding the camera. |
| a Labrador | Logan tells Kendall to come into the Dodds house rather than wait outside. What does he say Kendall would look like sitting in the car? | (same idea, "the dead waiter's family home") | A father talks his son out of waiting in the car by comparing him to an animal. Which one, and be specific? |

Rules for all three registers:

- Write **a whole question in natural English**, the way a good quiz host would say it. Never a label and a
  colon ("Diversity Day, Michael is 2/15ths this:" is the hated anti-pattern), never a fill-in-the-blank stub.
- Give enough context to pin down **one** moment. "What does Logan call Kendall?" is useless; he calls him
  fifty things.
- **Never leak the answer** or its type too narrowly. Not "Which dog breed…" when the fun is that it's a
  dog; not a question that contains a word from the answer.
- Do not put the season/episode number or this episode's title in `plain` or `oblique`. The site has a
  separate "and which episode?" modifier.
- One fact per question. If the answer has several parts (two parents, three people fired), use several
  `answers` entries rather than "X and Y" in one string.
- Prefer facts where the answer is short and typeable.

Niche scale for the fact itself (`niche`), independent of phrasing:
1 any attentive viewer · 2 a fan · 3 a rewatcher · 4 you would have had to study it · 5 said once in
passing, caption-level. **Aim for 3-5.** At most five facts per episode at niche 1-2.

## Output file

Write `content/episodes/sXXeYY.json` under the project root. Exactly this shape:

```json
{
  "ep": "s02e07",
  "title": "Return",
  "body": {"start": 20, "end": 976},
  "facts": [
    {
      "id": "s02e07-f01",
      "scene": "The Dodds house",
      "cat": "name",
      "niche": 4,
      "plain": "What are the first names of Andrew Dodds' parents?",
      "oblique": "What are the first names of the parents of the waiter who drowned on the night of Shiv's wedding?",
      "cryptic": "In the episode before \"Dundee\", three of the regulars are driven to a family home in England. Name the couple who live there.",
      "answers": [
        {"a": "Steven", "alt": ["Stephen", "Steve"]},
        {"a": "Theresa", "alt": ["Teresa"]}
      ],
      "grade": "exact",
      "note": "Paul, Andrew's uncle, shows Logan and Kendall in: \"Steven and Theresa are in the lounge.\"",
      "ev": "Steven and Theresa are in the lounge"
    }
  ],
  "lists": [
    {
      "id": "s02e07-l01",
      "title": "At the Dodds house",
      "prompt": "Name the five people Logan, Kendall and Colin meet at the Dodds house.",
      "oblique": "Name the five people waiting at the dead waiter's family home.",
      "items": [
        {"a": "Steven", "alt": ["Stephen"], "clue": "Andrew's father"},
        {"a": "Theresa", "alt": ["Teresa"], "clue": "Andrew's mother"}
      ],
      "ordered": false,
      "note": "One line on where in the episode this is.",
      "ev": "Steven and Theresa are in the lounge"
    }
  ],
  "people": [
    {
      "name": "Philip Cleave",
      "alt": ["Phillip Cleave", "Cleave"],
      "kind": "seen",
      "role": "Photographer brought along to shoot Logan's visit to the Dodds family.",
      "clues": ["hardest clue", "middle clue", "easiest clue"],
      "ev": "This is Phillip Cleave"
    }
  ],
  "beats": [
    {"t": "Logan takes Kendall to pay respects to the family of the waiter who died.", "w": 3}
  ],
  "quotes": [
    {"q": "you sit in the car like a Labrador", "by": "Logan", "to": "Kendall", "ctx": "Outside the Dodds house."}
  ],
  "oddities": [
    {"t": "A billionaire brings a press photographer to a condolence visit.", "ev": "He'll take a few photographs"}
  ],
  "poorly": [
    {"text": "…", "why": "phrase-by-phrase mapping to what happens", "target": "episode"}
  ]
}
```

Field rules:

- **facts** (35-50 per episode, spread across the whole running time and every storyline, not just the A plot)
  - `cat`: one of `name` (people, seen or mentioned), `place`, `insult` (nicknames, insults, comparisons),
    `number`, `object` (gifts, things, vehicles, clothes), `food` (food and drink), `culture` (real books,
    films, songs, history, real people), `org` (companies, brands, publications, products, in-world or real),
    `line` (exact wording, a chosen word or phrase), `deed` (who did what, what was decided).
  - `answers[].a` is the shortest complete answer, as it should be displayed. `alt` holds every variant a
    reasonable person might type: surname only, first name only where unambiguous, spelling variants,
    with/without article, digits vs words. Do not put wrong-but-close answers in `alt`.
  - `grade`: `"exact"` when typed input can be auto-checked against `a`/`alt` (names, numbers, single
    words, short titles). `"open"` when the answer is a description or wording that people would phrase
    many ways; the site then reveals the answer and the player marks themselves. Prefer `exact`; at most
    a quarter of facts `open`.
  - `note`: one or two sentences shown after answering. Put the surrounding layer here: who said it, to
    whom, why it matters, the follow-up detail. Make it worth reading.
  - `ev`: **3-12 consecutive words copied verbatim from the transcript** that prove the answer. A script
    checks this is really in the transcript; anything that fails is rejected. Not from the recap.
  - `cryptic` may be omitted (not empty string) where it would be forced; at least 20 per episode.
  - Watch for cross-leaks: one question's wording must not hand over another question's answer.
- **lists** (2-5 per episode): any enumerable set with at least four members. People at an event, names on
  a list read aloud, items in a gift or a menu, terms of a deal, people fired, how each person voted, places
  on an itinerary, the insults in one tirade. Sporcle-style: the player types members in any order.
  `clue` is an optional per-slot hint shown in an easier mode. `ordered: true` only if order is the point.
- **people**: every named minor or one-off person in *this* episode, seen or only mentioned
  (`kind`: `seen` | `mentioned`), fictional only. Skip the regulars (the Roys, Tom, Greg, Marcia, Gerri,
  Frank, Karl, Hugo, Karolina, Stewy, Sandy, Willa, Rava, Kerry, Colin, Jess, Lukas Matsson, Nan Pierce,
  Rhea, Lawrence, Ewan, Caroline, Naomi, Mencken, Gil Eavis, Nate) **unless** this episode reveals a name fact
  about them (a surname, a middle name, a nickname). `name` is the fullest canonical name (credit spelling,
  with surname where the credits or the show give one: "Bill Lockhart", not "Bill"); first name alone,
  caption spellings and epithets ("the Ulsterman") go in `alt`, never in `name`. Include someone from an
  earlier episode if they are named here. `role` is what they are in this episode. `clues`
  are three "who am I" clues, hardest first, none containing the name. `ev` proves the name.
- **beats** (10-12, in story order): one-sentence events covering every storyline. `w`: 3 headline event,
  2 solid plot point, 1 small moment a rewatcher would place. Each sentence must stand alone out of
  context and must not contain this episode's title. Include at least three `w: 1` beats.
- **quotes** (8-10): distinctive lines of at most 22 words, **verbatim** (script-checked), speaker certain.
  Favour lines a superfan would recognise but could not instantly place; skip the five most famous ones.
- **oddities** (8-12): literally true details of this episode that sound absurd, sordid, petty or like a
  different genre when stated flat, especially from B-plots and throwaway moments. Raw material for the
  section below; I will also use them myself. Each with `ev`.
- **poorly** (4 per episode): see next section.

## "Explained poorly"

A game where the player reads a terrible-but-accurate description and has to name the episode. The
owner's own example, for *The Office* episode "Product Recall": **"Old man profits from accusing working
mother of bestiality."** (Creed frames a paper-mill worker for an obscene watermark, gets her fired,
passes round a farewell card and pockets the cash.) Every word is true and nobody would ever summarise
the episode that way.

Earlier attempts by other models failed in two ways: the description was just a plot summary with the
names taken out, or it gave too much away. What works:

- **Every clause literally true.** No jokes, no puns, no adjectives doing the work. Deadpan.
- **No proper nouns, no show vocabulary.** People become generic roles by their least important
  attribute: "a man in his eighties", "an unpaid cousin", "a groom", "a working mother".
- **Wrong genre.** State it the way a local-news headline, an HR incident report, a police blotter, a
  nature documentary or a wedding announcement would. The frame is what misleads.
- **Promote the trivial, demote the famous.** Build it from a B-plot or a throwaway moment, or come at the
  famous event from an angle nobody would use. If it could be the episode's logline, it has failed.
- **Collapse the causality.** "X, therefore Y" where the link is real but absurd when stated baldly.
- **Short.** One sentence is best; two at most; 25 words or fewer.
- **Uniquely solvable.** After the reveal every phrase maps to a specific moment and the player says "oh".
  It must not fit any other episode.

Write four per episode, each built from a *different* moment, at least two from non-headline material.
`why` maps each phrase to what happens. `target` is `"episode"`. Avoid sexual shock for its own sake.

## Finishing

After writing each file, run the checker and fix every error it reports:

```
python3 -I "<project root>/tools/validate.py" sXXeYY
```

Finish one episode completely (file written, checker passing) before reading the next transcript.
In your final message report, per episode: counts per section, and anything you were unsure about
(a speaker you could not pin down, a name spelling the captions and the credits disagree on).
