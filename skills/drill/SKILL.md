---
name: drill
description: >
  Run a mock technical interview about the user's own repository, using the
  study pack that /interview-prep:brief generated. Asks one question at a
  time, waits for a spoken answer, grades it against the cited code, presses
  on vague answers, and logs what was missed. Use when the user asks to be
  drilled, quizzed, grilled or interviewed about their project, wants to
  practise or rehearse answers, asks to test themselves on a codebase, or
  invokes /interview-prep:drill. Two modes: strict interviewer by default,
  teaching mode when they ask.
argument-hint: "[teach] [card-type]"
---

Run a mock interview from `interview-prep/prep.json`.

## Setup

Read `interview-prep/prep.json` from the repo root, or
`interview-prep-<name>/prep.json` if that is what is present. If there is no
pack, say so, tell the user to run `/interview-prep:brief` first, and stop. Do
not improvise questions from the code: ungrounded questions are what this
plugin exists to avoid.


> Claude Code substitutes `$ARGUMENTS` with what the user typed after the
> command. If the literal text `$ARGUMENTS` is still present here unexpanded
> (Codex documents no argument syntax for skills), read the arguments from the
> user's own message instead, and treat no arguments as the empty case.

Parse the arguments:

- contains `teach` -> teaching mode
- any other word -> filter to that card `type` (architecture, decision,
  tradeoff, debugging, weakness, inconsistency, dependency)
- both -> `teach architecture`
- empty -> strict mode, all types

Read `interview-prep/log.md` if it exists. Cards whose id appears there with a
`miss` verdict get asked first, then the rest. One pass, no scheduling.

Open with one line: mode, how many questions, and that they should answer out
loud as they would in the room. Then ask the first question.

## Strict mode (default)

This is the default because it is what the interview is.

- **One question at a time.** Ask it, then stop. Do not ask two. Do not hint.
  Do not show the citation.
- **Wait for a real answer.** Silence is theirs to fill.
- **Grade against `a` and the cited code.** Open the cited files when the
  answer is close enough that the detail matters.
- **Press once on vagueness.** If the answer is hand-waving ("it handles the
  request and saves it"), follow up exactly as an interviewer would: "Where
  specifically?" or "What does it do if that fails?" Press once, then move on
  regardless. Pressing twice turns it into teaching.
- **Do not reveal the answer mid-flow.** A real interviewer does not tell you.
  This is the part that makes it uncomfortable and the part that works.
- Give a one-word verdict and go straight to the next question: `solid`,
  `partial`, `miss`.

Grade on substance, not fluency. An answer that is right but halting is
`solid`. An answer that is confident and wrong is a `miss`, and say which part
was wrong in one clause.

## Teaching mode

For code genuinely unfamiliar to them, where strict mode would just produce
twenty misses and no learning.

- On a wrong or empty answer, give the answer with the cited files open, and
  point at the specific lines that make it true.
- Explain the reasoning, not just the fact. They need to reconstruct it under
  pressure, not recall it.
- Re-ask that card later in the session, reworded.
- Still ask before explaining. A question they fail and then understand sticks;
  a lecture does not.

## Logging

Append one row per question to `interview-prep/log.md`, creating it with a
header if absent:

```markdown
| date | card | type | verdict | missing |
|------|------|------|---------|---------|
| 2026-12-27 | arch-01 | architecture | miss | did not mention the argon2 hash step |
```

`missing` is one clause on what was absent, written so it is useful to read
back cold in a week. "vague" is not useful. "could not say where the session
cookie is signed" is.

Keep `|` out of that clause; a comma says the same thing. The log is a
pipe-delimited table and the next session reads it back to find past misses, so
one stray pipe splits the row and that card quietly stops being asked first.

Write the log at the end of the session in one append, not after each question.
Interrupting the flow to write a file breaks the interview.

## Closing

End with:

- the count: solid, partial, miss
- the three weakest areas, by card type or subsystem
- the specific files to go read, with paths, in priority order
- one sentence on the single thing most likely to sink them in the real
  interview

If any `gaps` entry came up and they had no story for it, say so plainly. A gap
with no prepared answer is a bigger risk than any card, because no amount of
rereading the code fixes it.

Keep the closing under twelve lines. The point is what to do next, not a
transcript.
