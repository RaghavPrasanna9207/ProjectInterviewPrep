#!/usr/bin/env node
// Renders prep.json into BRIEF.md, cards.md and prep.html.
// Usage: node render.mjs <prep.json> [outDir]
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

const REQUIRED = {
  repo: "object",
  report: "array",
  mindmap: "object",
  slides: "array",
  cards: "array",
  stats: "object",
  gaps: "array",
};

function die(msg) {
  console.error("render: " + msg);
  process.exit(1);
}

function typeOf(v) {
  return Array.isArray(v) ? "array" : v === null ? "null" : typeof v;
}

function validate(d) {
  if (typeOf(d) !== "object") die("prep.json must be a JSON object");
  for (const [key, want] of Object.entries(REQUIRED)) {
    if (!(key in d)) die(`prep.json is missing required key "${key}"`);
    if (typeOf(d[key]) !== want) {
      die(`prep.json key "${key}" must be ${want}, got ${typeOf(d[key])}`);
    }
  }
  if (!d.repo.name) die('prep.json is missing required key "repo.name"');
  d.cards.forEach((c, i) => {
    for (const f of ["id", "type", "q", "a"]) {
      if (!c[f]) die(`prep.json cards[${i}] is missing required key "${f}"`);
    }
    if (!Array.isArray(c.cites) || c.cites.length === 0) {
      die(`prep.json cards[${i}] ("${c.id}") has no cites; every card must cite file:line`);
    }
  });
  // The Stats tile counts these rows, so a line of prose here reads as a
  // dependency. No package name carries a space or a parenthesis. Brackets are
  // allowed: pip writes an extra as uvicorn[standard], and rejecting that sent
  // a real manifest row back as prose.
  (d.stats.deps || []).forEach((dep, i) => {
    if (!dep || !dep.name) die(`prep.json stats.deps[${i}] is missing "name"`);
    if (/[\s()]/.test(dep.name)) {
      die(
        `prep.json stats.deps[${i}] name "${dep.name}" is not a package name. ` +
          "Every row is counted as one dependency; prose belongs in report or stats.redFlags."
      );
    }
  });
}

const citeList = (list) =>
  (list || []).length ? `\nCited: ${list.map((c) => "`" + c + "`").join(", ")}\n` : "";

function briefMd(d) {
  const r = d.repo;
  const meta = [
    r.commits ? `${r.commits} commits` : null,
    r.firstCommit ? `${r.firstCommit} to ${r.lastCommit || "now"}` : null,
    r.loc ? `${r.loc} lines` : null,
    (r.authors || []).length ? (r.authors || []).join(", ") : null,
  ].filter(Boolean);

  const out = [`# ${r.name}: interview brief`, ""];
  if (meta.length) out.push(meta.join(" · "), "");
  if ((r.stack || []).length) out.push(`Stack: ${r.stack.join(", ")}`, "");

  for (const s of d.report) {
    out.push(`## ${s.heading}`, "", s.body);
    const c = citeList(s.cites);
    if (c) out.push(c.trim(), "");
    else out.push("");
  }

  if (d.gaps.length) {
    out.push("## Gaps the code cannot answer for you", "");
    out.push("Prepare a real story for each. An interviewer will ask, and no file explains it.", "");
    for (const g of d.gaps) {
      out.push(`- **${g.q}**`);
      if (g.whyCodeCantAnswer) out.push(`  ${g.whyCodeCantAnswer}`);
      if (g.hint) out.push(`  Angle: ${g.hint}`);
    }
    out.push("");
  }

  const flags = (d.stats && d.stats.redFlags) || [];
  if (flags.length) {
    out.push("## Red flags", "");
    out.push("What a reviewer opens the conversation with.", "");
    for (const f of flags) {
      out.push(`- [${f.severity || "warning"}] ${f.what}${f.where ? " (`" + f.where + "`)" : ""}`);
    }
    out.push("");
  }
  return out.join("\n");
}

function cardsMd(d) {
  const out = [`# ${d.repo.name}: question deck`, "", `${d.cards.length} cards.`, ""];
  const types = [...new Set(d.cards.map((c) => c.type))];
  for (const t of types) {
    const group = d.cards.filter((c) => c.type === t);
    out.push(`## ${t} (${group.length})`, "");
    for (const c of group) {
      out.push(`### ${c.q}`, "", c.a);
      const cl = citeList(c.cites);
      if (cl) out.push(cl.trim());
      out.push("");
    }
  }
  return out.join("\n");
}


// IBM Plex, SIL OFL 1.1, bundled under assets/fonts (license sits alongside them).
// Inlined as base64 so a generated pack stays one self-contained offline file.
const FACES = [
  ["plex-mono-400.woff2", "IBM Plex Mono", "400"],
  ["plex-mono-600.woff2", "IBM Plex Mono", "600"],
  ["plex-sans-var.woff2", "IBM Plex Sans", "100 700"],
];

function fontCss() {
  const dir = join(HERE, "..", "assets", "fonts");
  return FACES.map(([file, family, weight]) => {
    const p = join(dir, file);
    if (!existsSync(p)) die(`missing bundled font ${file}; expected it at ${p}`);
    const b64 = readFileSync(p).toString("base64");
    return `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};` +
      `font-display:swap;src:url(data:font/woff2;base64,${b64}) format("woff2")}`;
  }).join("\n");
}

function html(d) {
  // Escaping "<" stops "</script>" from closing the data block early.
  // JSON.parse turns \u003c back into "<", so the payload survives intact.
  const json = JSON.stringify(d).replace(/</g, "\\u003c");
  const tpl = readFileSync(join(HERE, "template.html"), "utf8");
  for (const slot of ["__DATA__", "__FONTS__"]) {
    if (!tpl.includes(slot)) die(`template.html has no ${slot} placeholder`);
  }
  // Function form on both: a literal replacement expands dollar patterns.
  const css = fontCss();
  return tpl.replace("__FONTS__", () => css).replace("__DATA__", () => json);
}


// Walks every `cites` array in the document and confirms each entry points at a
// file that exists, at a line that exists. A citation that is off by forty lines
// is worse than none: the user looks it up in front of an interviewer.
function collectCites(node, out) {
  if (Array.isArray(node)) {
    for (const v of node) collectCites(v, out);
  } else if (node && typeof node === "object") {
    if (Array.isArray(node.cites)) for (const c of node.cites) out.add(c);
    for (const v of Object.values(node)) collectCites(v, out);
  }
  return out;
}

function verifyCites(d, root) {
  const bad = [];
  const all = collectCites(d, new Set());
  for (const c of all) {
    const m = /^(.*):(\d+)$/.exec(c);
    if (!m) { bad.push(`${c} is not file:line`); continue; }
    const f = resolve(root, m[1]);
    if (!existsSync(f)) { bad.push(`${c} names a file that does not exist`); continue; }
    const text = readFileSync(f, "utf8").split(/\r?\n/);
    if (Number(m[2]) > text.length) {
      bad.push(`${c} points past the end of the file (${text.length} lines)`);
      continue;
    }
    // A blank line is never what a card meant to cite. Existing proves nothing
    // about the line saying what the card claims, but a blank one is always a
    // miscount, and long single-line paragraphs make that easy to do.
    if (!text[Number(m[2]) - 1].trim()) bad.push(`${c} points at a blank line`);
  }
  if (bad.length) {
    die(`${bad.length} of ${all.size} citations do not resolve against ${root}:\n  ` + bad.join("\n  "));
  }
  return all.size;
}

// URL mode clones at depth 50, so a commit count or a first-commit date read
// off that clone describes the clone and not the project. The skill is told to
// omit them; this catches the pack where it did not.
function warnIfShallow(d, root) {
  let shallow;
  try {
    shallow = execFileSync("git", ["-C", root, "rev-parse", "--is-shallow-repository"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return; // not a git repo, or no git on PATH: nothing to say
  }
  if (shallow !== "true") return;
  const claimed = ["commits", "firstCommit"].filter((k) => d.repo[k]);
  if (!claimed.length) return;
  console.error(
    `render: warning: ${root} is a shallow clone, so ` +
      claimed.map((k) => "repo." + k).join(" and ") +
      (claimed.length > 1 ? " describe" : " describes") +
      " the clone's depth rather than the project. Omit " +
      (claimed.length > 1 ? "them" : "it") +
      ", or re-run against a full history."
  );
}

const argv = process.argv.slice(2);
const vi = argv.indexOf("--verify");
const verifyRoot = vi >= 0 ? argv.splice(vi, 2)[1] : null;
if (vi >= 0 && !verifyRoot) die("--verify needs a repository root");
const src = argv[0];
if (!src) die("usage: node render.mjs <prep.json> [outDir] [--verify <repoRoot>]");
const srcPath = resolve(src);
const outDir = resolve(argv[1] || dirname(srcPath));

let data;
try {
  data = JSON.parse(readFileSync(srcPath, "utf8"));
} catch (e) {
  die(`cannot read ${srcPath}: ${e.message}`);
}
validate(data);
const citeCount = verifyRoot ? verifyCites(data, resolve(verifyRoot)) : 0;
if (verifyRoot) warnIfShallow(data, resolve(verifyRoot));

const written = [
  ["BRIEF.md", briefMd(data)],
  ["cards.md", cardsMd(data)],
  ["prep.html", html(data)],
];
// The skill is free to name an output directory that does not exist yet. Making
// it here beats a raw ENOENT stack trace after the pack has already been built.
mkdirSync(outDir, { recursive: true });
for (const [name, body] of written) writeFileSync(join(outDir, name), body, "utf8");

const quizzable = data.cards.filter((c) => (c.distractors || []).length >= 2).length;
console.log(
  `render: wrote ${written.map(([n]) => n).join(", ")} to ${outDir}\n` +
    `  ${data.cards.length} cards (${quizzable} quizzable), ` +
    `${data.gaps.length} gaps, ${((data.stats || {}).redFlags || []).length} red flags` +
    (verifyRoot ? `
  ${citeCount} citations all resolve against ${resolve(verifyRoot)}` : "")
);
