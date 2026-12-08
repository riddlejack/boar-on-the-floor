# Grading the question bank

You are grading trivia questions for a very hard *Succession* (HBO) site built for one superfan who knows
the show cold. He has started playing and found the bank padded. He would rather have 100 great questions
than 1,900 mediocre ones. Be a harsh, honest grader: when in doubt, grade down.

Each record has up to three phrasings of the same question (`plain`, `oblique`, `cryptic`), the answer(s)
with accepted variants, and a note shown after answering.

## His own verdicts, to calibrate you

BAD: "When Shiv lets herself into the marital apartment late at night, what is the name of the dog Tom says
no longer recognises her scent?" (Mondale). His words: "I don't care how this question is phrased. All it's
asking me is: what is Tom and Shiv's dog's name. They only had one dog. That's super basic… a description
of a basic question that's trying too hard."

GOOD: which division Joy Palmer will be "kicked up to" (International). Connor proposing to pivot the family
foundation away from sick kids and contemporary dance towards tax reform. Which retired Laker Bill compares
himself to (Magic Johnson). The giant portrait of a couple on Tom and Shiv's wall.

He accepts roughly one mediocre question in five. He does not accept basic ones dressed up, the same fact
asked twice, or questions answerable without having seen the show.

## What an independent audit of 156 questions found (the patterns to catch)

1. **The wording gives the answer away** (31% of the sample). The oblique or cryptic phrasing defines a
   famous thing, so anyone could answer it cold: "a scary story about a puppet that comes to life"
   (Pinocchio), "defunct video brand" (Blockbuster), "mountaineering title" (Sherpa), "anti-Semitic
   breakfast" (bagel), "which dictator", "Russian-sounding version of their sister's name" (Shivsky's),
   "velvet" (Czechoslovakia). Test each phrasing separately: could someone who has never seen the show get
   it from the wording alone, or narrow it to one obvious guess?
2. **A basic fact dressed up** (12%). The core fact is a recurring name or a headline moment any fan knows,
   wrapped in an obscure scene: Mondale, ATN, the Raisin, Brightstar, an answer that is just "Ewan", Roman
   and the phone app, "Bitey".
3. **Throwaway or caption-only trivia** (9%). Names in a passing list, unseen relatives, who speaks a line
   known only from a caption label, filler numbers ("ten minutes late", "like three questions"), incidental
   staging (accepts water, British Columbia, Advil, Maine). Nobody with total recall of the *show* would
   retain it, and getting it wrong would feel arbitrary.
4. Culture-reference questions tended to collapse into general knowledge; company and character-name
   questions tended to ask for recurring entities. Numbers and exact-wording questions held up best.

## For each question output

- `core`: a short phrase for the fact REALLY being tested once the scene-setting is stripped away.
- `basic`: true if that core fact is something an ordinary fan who watched once would know.
- `leak`: the list of phrasings that give the answer away, from `["plain","oblique","cryptic"]`
  (empty list if none). Judge each phrasing on its own.
- `unfair`: true for pattern 3, or if more than one answer is reasonable, or the expected wording is arbitrary.
- `grade`: `A` he would be pleased to get this · `B` fine, keeps the game honest · `C` mediocre, he would
  shrug · `D` cut it. Grade the best non-leaking phrasing; if every phrasing leaks, that is a D.
- `why`: one short sentence.

Expect the full range. In the audit 9% were A, 37% B, 31% C and 23% D; do not drift generous.
