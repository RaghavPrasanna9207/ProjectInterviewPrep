# interview-prep

A Claude Code and Codex plugin that reads a repository and builds the study
pack you need to defend it in a technical interview.

The problem it solves: you have an interview, they will ask about your
projects, and one of those projects was largely generated. You cannot explain
why the queue is there or what half the dependencies do. Pasting the repo into
a chatbot produces questions like "What does UserService do?", which teach
nothing.

This reads the actual files and cites them. Every card points at a real
`file:line`, and the renderer refuses to build a deck containing a card that
does not. With `--verify` it opens every cited file and checks the line exists,
so a citation cannot be off by forty lines when you look it up in front of
someone.

![The report view: citations run down the gutter, the hardest question sits at the top.](assets/report-view.png)

## Two commands

**`/interview-prep:brief`** analyzes the repo you are in and writes
`interview-prep/`:

| File | What it is |
|------|------------|
| `prep.json` | The source of truth. Everything else is generated from it. |
| `prep.html` | Seven tabs: Report, Mindmap, Flow, Slides, Cards, Quiz, Stats. |
| `BRIEF.md` | The report as prose, for reading in a terminal. |
| `cards.md` | The deck, greppable. |

Pass a GitHub URL to analyze a repo you are not sitting in:
`/interview-prep:brief owner/repo`. The output lands in
`interview-prep-<name>/` beside you, and the clone is discarded.

**`/interview-prep:drill`** runs a mock interview from that pack. It asks one
question, waits, grades your answer against the cited code, presses once when
you waffle, and logs what you missed to `interview-prep/log.md`. Strict
interviewer by default; `/interview-prep:drill teach` explains instead of
moving on. Add a card type to narrow it: `/interview-prep:drill architecture`.

## The two things that make it worth running

**Gaps.** Some questions no file can answer. Why you chose Postgres, what you
tried first, what the hardest bug was. The pack lists them separately so you
prepare a real story instead of being caught flat. This is where a generated
project collapses, and it is the only part the code cannot prepare for you.

**Red flags.** Committed credentials, untested main paths, a dependency
imported once, two error-handling styles in sibling files. What a reviewer
opens the conversation with, found before they find it.

## Install

### Claude Code

```bash
claude plugin marketplace add RaghavPrasanna9207/ProjectInterviewPrep
claude plugin install interview-prep@interview-prep
```

If an update does not arrive, `claude plugin update` compares the version in
the manifest and nothing else. A plugin republished without a version bump
reports that you are already current and keeps the copy you have. To force the
published code:

```bash
claude plugin uninstall interview-prep
claude plugin install interview-prep@interview-prep
```

To try it without installing:

```bash
claude --plugin-dir /path/to/ProjectInterviewPrep
```

### Codex

```bash
codex plugin marketplace add RaghavPrasanna9207/ProjectInterviewPrep
codex plugin add interview-prep@interview-prep
```

Codex accepts `.claude-plugin/marketplace.json` as a marketplace manifest and
`.codex-plugin/plugin.json` as the plugin manifest, so one repo installs into
both agents. The install copies the whole repo into
`$CODEX_HOME/plugins/cache/interview-prep/interview-prep/<version>/`, which
keeps `scripts` and `assets` two levels above each skill, where the renderer
fallback looks for them.

The skills then appear to the model as `interview-prep:brief` and
`interview-prep:drill`. Codex documents no syntax for passing arguments to a
skill, so say what you want in the message: "brief this repo" or "drill me,
teaching mode". Both skills read the arguments from your message when
`$ARGUMENTS` arrives unexpanded.

Verified on codex-cli 0.180.0-alpha.5.1, installing from GitHub into a clean
`CODEX_HOME`, through to running the renderer from the installed cache.

To pick up a new version, refresh the snapshot first:

```bash
codex plugin marketplace upgrade interview-prep
codex plugin add interview-prep@interview-prep
```

To remove it:

```bash
codex plugin remove interview-prep@interview-prep
codex plugin marketplace remove interview-prep
```

#### Without the plugin system

Older Codex builds discover skills in `.agents/skills` and have no `codex
plugin` command. Copy all four directories there, not just the two skills:

```bash
mkdir -p ~/.agents/skills
cp -r /path/to/ProjectInterviewPrep/skills/brief ~/.agents/skills/
cp -r /path/to/ProjectInterviewPrep/skills/drill ~/.agents/skills/
cp -r /path/to/ProjectInterviewPrep/scripts /path/to/ProjectInterviewPrep/assets ~/.agents/
```

Codex does not substitute `${CLAUDE_PLUGIN_ROOT}`, so the skills fall back to
`../../scripts/render.mjs`, which is `~/.agents/scripts/render.mjs` once the
skills are installed. Without it the analysis finishes and then the render step
fails with a missing module.

Per repository, commit all four to `.agents/` in that repo instead: the two
skills under `.agents/skills/`, and `scripts` and `assets` beside them. Codex
scans `.agents/skills` from the working directory up to the repo root, plus
`~/.agents/skills` and `$CODEX_HOME/skills`.

## How the page is built

The design follows one idea: every claim in the pack is anchored to a line of
real code, so the citation gutter is the page's structure rather than a
footnote. Content hangs off it the way source hangs off line numbers.

Colour carries exactly one meaning and never decorates. Green is defensible,
you can back this up. Amber is unanswerable, the repository records the
decision but never the reasoning, so bring your own story. Red is what a
reviewer will attack first. Severity always ships with a word beside the
colour, so it survives colourblindness and printing.

Type is IBM Plex Mono for structure and IBM Plex Sans for prose, inlined as
base64 ([SIL OFL 1.1](assets/fonts/OFL.txt), bundled under `assets/fonts`).

## Requirements

Node 18 or newer, for the renderer. No dependencies, nothing to install, no
build step. The only version-sensitive thing in it is the `node:` import
prefix, which needs 14.18 at the oldest; 18 is the floor worth stating because
nothing older is still supported upstream.
`prep.html` is a single self-contained file: fonts inlined, no CDN, no network
at all, so it works on a train.

## Development

```bash
node scripts/test_render.mjs                                 # the self-check
node scripts/render.mjs fixtures/prep.sample.json /tmp/out    # render the fixture
node scripts/render.mjs prep.json out --verify /path/to/repo  # also check citations
```

The fixture deliberately contains `</script>`, `<script>alert("x")</script>`,
`&` and `$&` to catch escaping and string-replacement bugs. The check asserts
the embedded payload round-trips byte for byte.

Everything in `prep.html` is rendered from `prep.json` at page load with
`textContent`, so repository text can never execute. Edit `prep.json` and
re-run the renderer; never edit the generated files.

## Layout

```
.claude-plugin/plugin.json      Claude Code manifest
.claude-plugin/marketplace.json the repo is its own marketplace
.codex-plugin/plugin.json       Codex manifest
skills/brief/SKILL.md           analyze a repo, author prep.json
skills/brief/references/        the question taxonomy and the schema
skills/drill/SKILL.md           mock interview from the pack
scripts/render.mjs              prep.json -> BRIEF.md, cards.md, prep.html
scripts/template.html           the seven-view page
assets/fonts/                   IBM Plex, inlined into every pack
.claude-plugin/icon.png         listing icon
```

One `skills/` tree serves both agents.

## License

MIT
