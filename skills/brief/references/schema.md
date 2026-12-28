# prep.json schema

One file. Every view in `prep.html`, plus `BRIEF.md` and `cards.md`, is rendered
from it. Write it once and run the renderer.

`render.mjs` exits 1 and names the problem if a required key is missing, if a
card has no citations, or (with `--verify <repoRoot>`) if a citation points at
a file or line that does not exist. A malformed pack fails at generation
instead of in an interview.

## Required top-level keys

`repo`, `report`, `mindmap`, `slides`, `cards`, `stats`, `gaps`. All seven must
be present. Use an empty array where a section genuinely has nothing.

## repo

```json
"repo": {
  "name": "sample-app",
  "stack": ["TypeScript", "Express", "Postgres"],
  "commits": 42,
  "authors": ["Test Author"],
  "firstCommit": "2026-01-04",
  "lastCommit": "2026-03-19",
  "loc": 3180
}
```

`name` is required. The rest comes from the git and manifest pass, and every
field is optional. Omit what you cannot determine rather than guessing. The
header shows a dash for a missing count.

Against a shallow clone, which is what URL mode analyzes, omit `commits` and
`firstCommit`. Both measure the clone's depth rather than the project, and a
wrong project age in front of an interviewer is worse than a blank. Running
`render.mjs --verify` against a shallow clone warns when a pack states either.

## report

An array of sections, rendered in order in the Report tab and `BRIEF.md`.

```json
{ "heading": "What the service does",
  "body": "Prose. Newlines are preserved.",
  "cites": ["src/routes/auth.ts:42"] }
```

Aim for five to eight sections. Suggested spine: what it does, the request
flow end to end, the data model, where state lives, how auth works, how it is
deployed, what the code does badly.

## mindmap

A single root node, recursive. The Mindmap tab expands two levels by default.

```json
{ "label": "sample-app", "note": "HTTP API", "cites": [], "children": [ ... ] }
```

`label` is required on every node. `note` is a short clause, not a sentence.
Depth three or four is the sweet spot: root, subsystems, units, detail.

Do not mirror the report. The report is narrative order; the mindmap is
structural shape. If they look the same, the mindmap is wasted.

## flow (optional)

A conceptual map of how the application works when someone uses it, drawn as
boxes joined by lines. This is the counterpart to `mindmap`: the mindmap is the
technical shape (files, modules, what contains what), the flow is what actually
happens. Omit the key entirely when a repo has no meaningful runtime flow, such
as a pure library of helpers.

```json
"flow": {
  "lanes": ["request", "work", "storage"],
  "nodes": [
    { "id": "post", "label": "POST /signup", "lane": "request",
      "note": "validates the body", "cites": ["src/routes/auth.ts:42"] }
  ],
  "edges": [ { "from": "post", "to": "hash", "label": "password" } ]
}
```

`lanes` is ordered top to bottom and every node names one. Nodes inside a lane
sit side by side in array order, so order them along the path the work takes.
Edges join node ids; an edge may stay inside a lane or skip one.

Keep it to about 8 nodes. A flow map with twenty boxes is a diagram nobody
reads. Write the labels as things that happen ("sign session cookie"), not as
file names, because this is the view for someone who has not read the code.

## slides

Eight to ten slides answering "present this project in five minutes".

```json
{ "title": "How a signup flows",
  "bullets": ["Three to five short lines"],
  "notes": "What to say, or what they will interrupt with." }
```

Not the report chopped up. A deck opens with the problem, not the stack.

## cards

The deck. Flashcards use all of them; the quiz uses those with distractors.

```json
{ "id": "arch-01",
  "type": "architecture",
  "q": "Walk me through what happens when a user posts to /signup.",
  "a": "The route validates the body, hashes with argon2, inserts a row...",
  "cites": ["src/routes/auth.ts:42", "src/db/users.ts:17"],
  "difficulty": "medium",
  "distractors": ["...", "...", "..."] }
```

`id`, `type`, `q`, `a` and a non-empty `cites` are all required. **A card with
no citation is rejected by the renderer.** That rule is the whole point: see
`taxonomy.md`.

`type` is one of the seven in `taxonomy.md`. `difficulty` is `easy`, `medium`
or `hard`.

`distractors` holds three wrong answers, or `[]` when good ones are impossible.
The renderer counts a card as quizzable at two or more. Never pad to three with
a throwaway: a card with two real distractors beats one with three where the
third is obvious filler.

## stats

Drives the Stats tab.

```json
"stats": {
  "deps":     [ { "name": "lodash", "why": "imported once for a deep clone", "risk": "warning" } ],
  "tests":    { "files": 2, "framework": "vitest", "covered": false },
  "hotspots": [ { "file": "src/routes/auth.ts", "loc": 420, "churn": 31 } ],
  "redFlags": [ { "what": "No tests cover the signup path",
                  "where": "src/routes/auth.ts:42", "severity": "serious" } ]
}
```

Every `deps` row is one package as the manifest names it. The Stats tile
counts the rows, so a row of prose is counted as a dependency: the renderer
rejects a name holding a space or a bracket for that reason. An observation
about the dependencies as a whole, such as having none at runtime, is a report
section or a card, not a row here.

`risk` and `severity` must be `good`, `warning`, `serious` or `critical`.
Anything else renders as `warning`. These are status colors paired with an icon
and a label, so the meaning never rides on color alone.

`hotspots` is churn from `git log`, highest first, capped at about ten rows.
`churn` drives the bar length.

## gaps

Questions no file can answer.

```json
{ "q": "Why Postgres rather than SQLite for this?",
  "whyCodeCantAnswer": "The code shows the choice, never the reasoning.",
  "hint": "Talk about concurrent writes and where you planned to deploy." }
```

`hint` is an angle to prepare, never an invented reason. You do not know why
they chose it. Do not write a `hint` that reads as if you do.
