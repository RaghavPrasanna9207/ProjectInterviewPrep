# Changelog

`claude plugin update` compares the `version` in `.claude-plugin/plugin.json`
and nothing else, so every entry here is a version bump.

## 0.1.1 (2026-12-28)

Found by running both skills end to end against repositories cloned fresh,
and by installing the plugin from GitHub the way a new user does.

- Codex: the install copied the two skill directories and left the renderer
  behind, so the analysis finished and the render step then failed with a
  missing module. The README now copies `scripts` and `assets` as well, which
  is where the `${CLAUDE_PLUGIN_ROOT}` fallback looks for them.
- URL mode: a pack no longer reports a commit count or a first-commit date.
  The clone is shallow, so both described the depth of the clone instead of
  the project, and `--verify` now warns when a pack states either.
- URL mode: the output directory is added to the `.gitignore` of the
  repository that actually contains it, so the pack stops turning up in the
  next `git add -A`.
- A file that a sandbox or permission rule refuses to open is reported as
  unchecked. It used to be worked around with another tool, which is the wrong
  answer when the file is a `.env`.
- `stats.deps` rejects a row that is a line of prose. The Stats tile counts
  those rows, so one such line turned a zero-dependency package into ten.
- The drill log keeps `|` out of its free-text column. A stray pipe split the
  row, and the next session stopped asking that card first.
- `stats.deps` accepts a package name containing brackets. The rule that
  rejects a row of prose turned `uvicorn[standard]`, which is how pip writes an
  extra, into a fatal error on the first real manifest it met.
- `--verify` rejects a citation that points at a blank line. A line existing
  never proved it says what the card claims, and a blank one is always a
  miscount. It caught two in the first pack built after it was added.
- `render.mjs` creates the output directory it is given.

## 0.1.0

First public release.
