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
