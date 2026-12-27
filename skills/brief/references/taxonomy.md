# What to ask, and what makes a question worth asking

## The grounding rule

**A card without a real `file:line` citation does not get written.**

Open the file, find the line, cite it. If the answer cannot be pinned to code
that exists, it is not a card. It is either a gap (the repo cannot answer it) or
it is filler.

The renderer enforces this and exits 1 on an uncited card, so a sloppy deck
fails at generation rather than in an interview.

Why it matters: an ungrounded generator produces "What does UserService do? It
manages users." That is worse than nothing. It feels like preparation and
teaches you one more thing you cannot defend. A citation forces the question to
be about something that is actually there.

## What a good question looks like

- The answer is a **flow or a reason**, never a definition.
- You could get it wrong. A question whose answer is in the function name is
  not a question.
- An interviewer who has skimmed the repo for ten minutes could plausibly ask
  it.
- It survives the follow-up "why?" at least once.

Bad: "What does `getUserById` return?"
Good: "`getUserById` is called in three places and only one of them handles
null. Which, and what happens in the others?"

## The seven card types

Cover all seven where the repo allows. Weight toward architecture and decision:
those are what get asked.

**architecture** - trace a real user action end to end, through every layer it
touches. The single most common opening question.

**decision** - why this library, this database, this pattern. Where the repo
shows a choice but you can reconstruct the reasoning from the code (a retry
wrapper implies an unreliable upstream). Where you cannot reconstruct it, that
is a gap, not a card.

**tradeoff** - what breaks at 100x traffic, what this design gave up, what the
alternative would have cost. Point at the specific line that constrains it.

**debugging** - "this endpoint got slow, where do you look first". The answer is
a path through the code, and it proves you can navigate your own repo.

**weakness** - the worst code in here and why. Naming your own bad code is the
single strongest move in an interview, and it only works if you know which code
it is.

**inconsistency** - one pattern here, a different one two directories over.
Different error handling in two sibling routes, two date libraries, a mix of
callbacks and promises. **This is the type that exposes generated code fastest**,
because an interviewer reading the diff sees it immediately and it is the
hardest thing to explain on the spot. Hunt for these deliberately.

**dependency** - what this package does, why it is here, what you would use
instead. Pull straight from the manifest. Anything imported once is a question
waiting to happen.

## Writing distractors

Three wrong answers per card, or none. A quiz with obvious wrong answers trains
nothing.

A good distractor is **a thing that could be true of this repo but is not**:

- Name a real file that exists, doing a job it does not do.
- Describe a pattern genuinely used elsewhere in the codebase, in the wrong
  place.
- State the right mechanism at the wrong layer (the cache is in the route, not
  the client).
- Give the plausible default this project did not pick (JWT where it uses a
  signed cookie).

A bad distractor names something absent from the repo entirely, is a different
length from the real answer, or is absurd. Length is the giveaway people game:
keep all four options within a line of each other.

If you cannot write three that are genuinely tempting, write `[]`. The card
still works as a flashcard.

## Gaps

A gap is a question an interviewer will ask that **no file can answer**:

- Why this stack, this database, this framework.
- What you tried first and abandoned.
- The hardest bug and how you found it.
- What you would do differently now.
- How long it took and what you underestimated.

These are where a vibe-coded project collapses, because the honest answer is "I
do not remember deciding that". Listing them is the most useful thing this
skill produces, because they are the only part the code cannot prepare for you.

Write the question and an **angle**, never an invented reason. You do not know
why they chose Postgres. Write "talk about concurrent writes and where you
planned to deploy", not "you chose it for concurrent writes".

## Red flags

What a reviewer opens with. Find these deliberately:

- Secrets or credentials in committed files, including `.env.example` defaults
  that look real. Severity `critical`.
- No tests, or tests that do not cover the main path. Usually `serious`.
- A dependency imported once for something the standard library does.
- Dead code, commented-out blocks, `TODO` left in a shipped path.
- Copy-pasted blocks that drifted apart.
- A config value hardcoded where it should be injected.
- Error paths that swallow the error.

Every one needs a `where`. "No tests" without a path is not actionable.

## Sizing the deck

25 to 40 cards for a normal project. Below 15 the repo was barely read; past 60
it will not get reviewed. Cover every subsystem that appears in the mindmap: a
subsystem with no card is a hole you will fall into.
