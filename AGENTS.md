# interview-prep

A plugin for Claude Code and Codex. It reads a repository and generates an
interview study pack, then runs a mock interview from it.

## Structure

One `skills/` tree serves both agents. Claude Code auto-discovers
`skills/<name>/SKILL.md`; Codex reads the same tree via `.agents/skills` or the
`skills` key in `.codex-plugin/plugin.json`.

- `skills/brief/` analyzes a repo and writes `prep.json`
- `skills/brief/references/taxonomy.md` is the content design: what makes a
  question worth asking, how to write distractors, what counts as a gap
- `skills/brief/references/schema.md` is the `prep.json` contract
- `skills/drill/` runs the mock interview
- `scripts/render.mjs` turns `prep.json` into `BRIEF.md`, `cards.md` and
  `prep.html`
- `scripts/template.html` is the seven-tab page with a `__DATA__` placeholder

## Rules when changing this

`prep.json` is the single source of truth. `BRIEF.md`, `cards.md` and
`prep.html` are generated. Never hand-edit a generated file, and never add a
second place where card content is written.

The renderer rejects a card with no `cites`, and `--verify <repoRoot>` rejects
a citation whose file or line does not exist. That rule is the product, not a
validation detail. Do not relax it, and keep `--verify` in the skill's render
step.

All page text reaches the DOM through `textContent`. The data block escapes
`<` as `\u003c` so repository content cannot close the script tag, and the
template substitution uses the function form of `String.replace` so `$&` in
card text is not expanded. Both are covered by `scripts/test_render.mjs`.
Breaking either is how repository text starts executing in the user's browser.

Run `node scripts/test_render.mjs` after touching the renderer or the template.

Both skills must work under Codex, which substitutes neither `$ARGUMENTS` nor
`${CLAUDE_PLUGIN_ROOT}`. Each skill already has a fallback for both. Keep them.

The renderer fallback is `../../scripts/render.mjs`, resolved from the skill
directory, so every install has to keep `scripts` and `assets` two levels above
the skill. Copying only `skills/brief` and `skills/drill` leaves the renderer
behind, and the failure arrives after the whole analysis is done. The README
Codex section copies all four for that reason.

## Releasing

Every shipped change needs a new `version` in `.claude-plugin/plugin.json`, and
the same value in `.codex-plugin/plugin.json`. It also needs a `## <version>` entry in
`CHANGELOG.md`, which the pre-push hook checks alongside the two manifests. `claude plugin update` compares
that version and nothing else: it fetches the new commit, sees the same
version, prints "already at the latest version" and keeps the old copy. The
change reaches nobody who already installed the plugin, and no error is shown
at either end. Verified on 2026-12-28, where a push at an unchanged version
left the installed copy on the previous commit through two update runs.

`scripts/githooks/pre-push` refuses a push to main that touches `skills/`,
`scripts/` or `assets/` without a version change, and refuses one where the two
manifests disagree. A fresh clone has to opt in:

```bash
git config core.hooksPath scripts/githooks
```

A user stuck on an old copy recovers with `claude plugin uninstall` followed by
`claude plugin install`, which is in the README.

## The bar

This plugin is published for other people to install, so a defect ships to
everyone who runs it.

Correctness about the repository outranks completeness of the pack. A card that
cannot be cited is dropped, a field that cannot be determined is omitted, and a
file a permission rule refuses to open is reported as unchecked rather than
guessed at. Every number in a pack is something the user may repeat in an
interview, so a wrong one costs them more than a missing one.

Where a rule can be enforced in `render.mjs` instead of asked for in
`SKILL.md`, enforce it in the renderer. The skill is read by a model and
followed approximately. The renderer runs on every pack. Both of the data rules
added after the first end-to-end run, omitting commit counts taken from a
shallow clone and keeping prose out of `stats.deps`, are written in both
places for that reason.

Before a release, run both skills end to end against a repository cloned fresh,
not against the fixture. The fixture proves the renderer works. It cannot prove
the instructions in `SKILL.md` survive contact with a real project, and that is
where every defect found so far has been.
