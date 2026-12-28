---
name: brief
description: >
  Read a repository and build an interview study pack from it: a grounded
  brief, a mindmap, a slide deck, flashcards, a scored quiz and a stats page,
  every claim cited to a real file and line. Use when the user says they have
  an interview about a project, asks to be prepped or quizzed on a repo, says
  they do not understand or do not remember their own code, says a project was
  vibe coded or AI generated and they need to defend it, asks what an
  interviewer will ask about this codebase, or invokes /interview-prep:brief.
  Also use to get oriented fast in an unfamiliar repo.
argument-hint: "[github-url or owner/repo]"
---

Build a study pack for a repository so the user can answer questions about code
they did not write by hand.

Read `references/taxonomy.md` before writing any card, and
`references/schema.md` before writing `prep.json`. The taxonomy is the part
that makes this useful rather than generic.

## 1. Pick the target


> Claude Code substitutes `$ARGUMENTS` with what the user typed after the
> command. If the literal text `$ARGUMENTS` is still present here unexpanded
> (Codex documents no argument syntax for skills), read the arguments from the
> user's own message instead, and treat no arguments as the empty case.

Parse the arguments:

- **Empty**: analyze the current working directory. Output goes to
  `interview-prep/` at the repo root.
- **A GitHub URL or `owner/repo`**: shallow-clone it, analyze the clone, but
  write the output into `./interview-prep-<reponame>/` **in the directory the
  user invoked from**. The clone is temporary and gets removed; never write the
  pack inside it.

```bash
git clone --depth 50 <url> "$TMPDIR/ip-<reponame>"
```

Depth 50 rather than 1, because churn is computed from history and a depth-1
clone has none. Remove the clone when the pack is written.

If the target is not a git repository, carry on: skip the git pass and leave
`commits`, `authors`, `firstCommit`, `lastCommit` and `hotspots` out. Say so in
the final message.

## 2. Cheap pass first

Run these before reading a single source file. They are fast, they cost almost
no context, and they produce interview material on their own.

```bash
git log --oneline | wc -l                          # commit count
git log --format='%an' | sort -u                   # authors
git log --reverse --format='%ad' --date=short | head -1   # first commit
git log -1 --format='%ad' --date=short             # last commit
git log --format= --name-only | sort | uniq -c | sort -rn | head -12   # churn
git rev-parse --is-shallow-repository              # true in URL mode
```

When that last command prints `true` you are reading a clone cut off at depth
50, so leave `commits` and `firstCommit` out of `repo` entirely: counting the
commits in a shallow clone measures the clone. Say so in the final message.
`lastCommit` is still correct, and the author list and churn counts describe
recent history rather than the whole project, which is worth a sentence in the
report rather than silence. The renderer warns if a pack claims either field
while `--verify` points at a shallow clone.

Then read, whichever exist: `package.json`, `requirements.txt`,
`pyproject.toml`, `go.mod`, `Cargo.toml`, `Gemfile`, `pom.xml`, plus `README`,
`docker-compose.yml`, `Dockerfile`, CI config, and any `.env.example`.

A sandbox or permission rule may refuse to read a `.env`-style file. Do not
work around it with another tool. Skip that file, carry on, and list it in the
final message as unchecked, because a committed credential is exactly what it
would have found.

What this gives you for free:

- **Stack and dependency list** for `stats.deps` and every dependency card.
- **Churn** for `stats.hotspots`, highest first. The busiest files are the ones
  an interviewer opens, so they are where cards should concentrate.
- **Project span and author list**. "You built this in three weekends?" and
  "who else committed?" are real questions.
- **Red flags already visible**: a real-looking credential in `.env.example`,
  no test directory, a dependency you can see is used once.

Find the entry points and the shape:

```bash
git ls-files | head -200
git ls-files | grep -iE '(route|controller|handler|schema|migration|model)' | head -40
git ls-files | grep -iE '(test|spec)' | head -20
```

## 3. Targeted reads

Read the top churn files, the entry point, the route or handler definitions,
and the schema or migrations. **Do not dump the repo.** The cheap pass told you
which 10 to 20 files carry the project; read those properly and grep for the
rest.

While reading, hunt specifically for inconsistencies: two error-handling
styles, two date libraries, a mix of callbacks and promises, one route
validating input and its sibling not. Those become the strongest cards, per the
taxonomy.

## 4. Write prep.json

Follow `references/schema.md` exactly. Write it to the output directory.

Order of work, because later parts depend on earlier ones:

1. `repo` from the cheap pass.
2. `report`, five to eight sections. This is where you work out what the system
   actually does; the rest gets easier once it is written.
3. `mindmap`, structural shape, not the report's narrative order.
4. `flow`, what happens when someone uses the thing, in lanes. Different from
   the mindmap on purpose: boxes are events and steps, not files. Skip it if
   the repo has no runtime path worth drawing.
5. `cards`, 25 to 40, every one cited, all seven types where the repo allows.
6. `distractors` for every card that can carry three real ones.
7. `stats` from the cheap pass plus what you found reading.
8. `gaps`, the questions no file answers.
9. `slides`, eight to ten, written last because by now you know the project.

Cite as you read, not from memory. The renderer checks every citation in step
5 and refuses to build if one does not resolve, so a guessed line number costs
you a second pass.

## 5. Render

Find the renderer. Claude Code substitutes the first path; if the literal text
`${CLAUDE_PLUGIN_ROOT}` is still there unexpanded, use the second, which is
relative to this skill file:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/render.mjs" <outdir>/prep.json <outdir> --verify <repoRoot>
# otherwise, from this skill's directory:
node ../../scripts/render.mjs <outdir>/prep.json <outdir> --verify <repoRoot>
```

It writes `BRIEF.md`, `cards.md` and `prep.html`, and prints the counts.

**Always pass `--verify`**, pointing at the repository you analyzed (the repo
root, or the clone in URL mode). It opens every file you cited and checks the
line exists. A citation that is off by forty lines is worse than none, because
the user will look it up in front of someone.

If it exits non-zero it names the problem: a missing key, a card with no
citations, or a citation that does not resolve. Fix `prep.json` and run it
again. Do not hand-write the outputs, and do not edit them afterwards; they are
regenerated from `prep.json` every run.

## 6. Keep it out of the user's commits

Append the output directory to the `.gitignore` of whichever repository now
contains it. Create the file if it is absent. Skip if the entry is already
there. Do not touch anything else in it.

- Current-directory mode: append `interview-prep/` to the repo you analyzed.
- URL mode: the pack sits outside the analyzed repo, but it has landed in the
  directory you were invoked from, and that is often a repository of the
  user's own. Append `interview-prep-<reponame>/` to its `.gitignore`.

```bash
git rev-parse --show-toplevel   # the repo the pack landed in, or an error
```

If that errors, the pack is not inside a repository and there is nothing to do.
Skipping this leaves four generated files staged by the next `git add -A`.

## 7. Report back

Tell the user:

- the full path to `prep.html` and that opening it in a browser gives all
  seven views
- counts: cards, how many are quizzable, gaps, red flags
- the two or three red flags that matter most, in one line each
- that `/interview-prep:drill` runs a spoken mock interview from the same pack
- anything you could not check: a file a permission rule refused, a field left
  out because the clone was shallow, a subsystem you ran out of room for

Then say the single most likely opening question from the deck. It makes the
pack feel real, and it is usually the architecture card for the highest-churn
file.
