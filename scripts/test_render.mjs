#!/usr/bin/env node
// Self-check for render.mjs. Run: node scripts/test_render.mjs
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const RENDER = join(HERE, "render.mjs");
const FIXTURE = join(HERE, "..", "fixtures", "prep.sample.json");
const out = mkdtempSync(join(tmpdir(), "prep-test-"));
let failed = 0;

function check(name, fn) {
  try {
    fn();
    console.log("  ok   " + name);
  } catch (e) {
    failed++;
    console.log("  FAIL " + name + "\n       " + e.message);
  }
}

function allCites(doc) {
  const found = new Set();
  (function walk(n) {
    if (Array.isArray(n)) return n.forEach(walk);
    if (n && typeof n === "object") {
      if (Array.isArray(n.cites)) n.cites.forEach((c) => found.add(c));
      Object.values(n).forEach(walk);
    }
  })(doc);
  return found;
}

const stdout = execFileSync(process.execPath, [RENDER, FIXTURE, out], { encoding: "utf8" });
const html = readFileSync(join(out, "prep.html"), "utf8");
const brief = readFileSync(join(out, "BRIEF.md"), "utf8");
const cards = readFileSync(join(out, "cards.md"), "utf8");
const src = JSON.parse(readFileSync(FIXTURE, "utf8"));

console.log("render output:\n" + stdout.trim().replace(/^/gm, "  | "));
console.log("checks:");

check("fonts are inlined, so the pack stays offline", () => {
  const faces = html.match(/@font-face/g) || [];
  assert.equal(faces.length, 3, "expected 3 inlined faces, found " + faces.length);
  assert.ok(html.includes("data:font/woff2;base64,"), "fonts are not base64 inlined");
  assert.ok(!/https?:\/\/fonts\./.test(html), "page reaches out to a font CDN");
});

check("--verify rejects a citation to a blank line", () => {
  const blankDir = mkdtempSync(join(tmpdir(), "prep-blank-"));
  mkdirSync(join(blankDir, "src"), { recursive: true });
  writeFileSync(join(blankDir, "src", "a.js"), "one\n\nthree\n");
  const bad = join(out, "blankcite.json");
  const copy = JSON.parse(readFileSync(FIXTURE, "utf8"));
  copy.cards = [{ id: "x", type: "architecture", q: "q", a: "a", cites: ["src/a.js:2"] }];
  writeFileSync(bad, JSON.stringify(copy));
  const r = spawnSync(process.execPath, [RENDER, bad, out, "--verify", blankDir], { encoding: "utf8" });
  assert.equal(r.status, 1, "render accepted a citation to a blank line");
  assert.match(r.stderr, /blank line/, "error does not name the blank line");
  rmSync(blankDir, { recursive: true, force: true });
});

check("an output directory that does not exist yet is created", () => {
  const nested = join(out, "made", "by", "render");
  const r = spawnSync(process.execPath, [RENDER, FIXTURE, nested], { encoding: "utf8" });
  assert.equal(r.status, 0, "render failed on a missing outDir: " + (r.stderr || "").trim());
  assert.ok(readFileSync(join(nested, "prep.html"), "utf8").length > 2000, "prep.html not written");
});

check("writes all three files", () => {
  assert.ok(html.length > 2000, "prep.html too small");
  assert.ok(brief.includes("sample-app: interview brief"));
  assert.ok(cards.includes("sample-app: question deck"));
});

check("no raw <script>alert can break out of the data block", () => {
  assert.ok(!html.includes("<script>alert"), "found a raw <script>alert in the page");
  const opens = html.match(/<script/g) || [];
  assert.equal(opens.length, 2, `expected exactly 2 <script tags, found ${opens.length}`);
});

check("embedded payload round-trips byte for byte", () => {
  const m = html.match(/<script type="application\/json" id="prep-data">([\s\S]*?)<\/script>/);
  assert.ok(m, "data block not found");
  // Catches both the \u003c escaping and the $& replacement hazard.
  assert.deepEqual(JSON.parse(m[1]), src, "payload differs from source prep.json");
});

check("all seven tabs are wired up", () => {
  for (const id of ["report", "mindmap", "flow", "slides", "cards", "quiz", "stats"]) {
    assert.ok(html.includes(`{ id: "${id}"`), `tab "${id}" missing from TABS`);
  }
  assert.ok(/"panel-" \+/.test(html), "panel wiring missing");
  assert.ok(!html.includes("__DATA__"), "__DATA__ placeholder was not filled");
  assert.ok(!html.includes("__FONTS__"), "__FONTS__ placeholder was not filled");
});

check("the flow map draws real lines and drops the tab without data", () => {
  const tpl = readFileSync(join(HERE, "..", "scripts", "template.html"), "utf8");
  // Boxes are HTML so the text stays selectable; only the connectors are SVG.
  assert.match(tpl, /createElementNS/, "connectors are not real SVG");
  assert.match(tpl, /marker-end/, "edges have no arrowhead");
  assert.match(tpl, /getBoundingClientRect/, "geometry is not measured from layout");
  // A repo with no runtime path worth drawing must not show an empty panel.
  assert.match(tpl, /filter\(function \(v\) \{ return !v\.when \|\| v\.when\(\); \}\)/,
    "views are not filtered on availability");
  assert.ok(html.includes('"flow"'), "flow data did not reach the page");
});

check("flow nodes keep the citation rule", () => {
  // Same rule as a card: a box that claims something points at a line.
  const cited = src.flow.nodes.filter((n) => n.cites && n.cites.length);
  assert.ok(cited.length >= 3, "fixture flow should exercise citations");
  for (const n of cited) {
    for (const c of n.cites) assert.match(c, /^.+:\d+$/, `bad citation on flow node ${n.id}`);
  }
});

check("every question reaches cards.md with its citations", () => {
  for (const c of src.cards) {
    assert.ok(cards.includes(c.q), `cards.md missing question ${c.id}`);
    assert.ok(cards.includes(c.cites[0]), `cards.md missing citation for ${c.id}`);
  }
});

check("gaps and red flags reach BRIEF.md", () => {
  assert.ok(brief.includes(src.gaps[0].q), "gap question missing");
  assert.ok(brief.includes("Database URL committed"), "critical red flag missing");
  assert.ok(brief.includes("[critical]"), "severity label missing");
});

check("the card deck's prev and next buttons are wired", () => {
  const tpl = readFileSync(join(HERE, "..", "scripts", "template.html"), "utf8");
  const cards = tpl.slice(tpl.indexOf("function viewCards"), tpl.indexOf("function viewQuiz"));
  // They were built, styled and disabled-toggled once without a listener,
  // so the deck rendered fine and simply never moved.
  assert.match(cards, /prev\.addEventListener\("click"/, "prev button not wired");
  assert.match(cards, /next\.addEventListener\("click"/, "next button not wired");
});

check("the quiz score is refreshed when an answer is given", () => {
  const tpl = readFileSync(join(HERE, "..", "scripts", "template.html"), "utf8");
  const quiz = tpl.slice(tpl.indexOf("function viewQuiz"), tpl.indexOf("function viewStats"));
  const inClick = quiz.slice(quiz.indexOf('btn.addEventListener("click"'));
  // Writing it only in draw() meant it always showed the pre-answer score.
  assert.match(inClick, /tick\.textContent =/, "score not updated on answer");
});

check("the report keeps its sources on the right", () => {
  const tpl = readFileSync(join(HERE, "..", "scripts", "template.html"), "utf8");
  assert.match(tpl, /\.doc--right \{/, "doc--right rule missing");
  const rep = tpl.slice(tpl.indexOf("function viewReport"), tpl.indexOf("function viewMindmap"));
  assert.match(rep, /el\("div", "doc doc--right"\)/, "report not using the right-hand gutter");
});

check("switching the hash switches the view", () => {
  const tpl = readFileSync(join(HERE, "..", "scripts", "template.html"), "utf8");
  assert.match(tpl, /addEventListener\("hashchange"/, "hashchange not handled");
});

check("a missing required key fails loudly and names it", () => {
  const bad = join(out, "bad.json");
  const copy = JSON.parse(readFileSync(FIXTURE, "utf8"));
  delete copy.stats;
  writeFileSync(bad, JSON.stringify(copy));
  try {
    execFileSync(process.execPath, [RENDER, bad, out], { encoding: "utf8", stdio: "pipe" });
    assert.fail("render exited 0 on a prep.json missing stats");
  } catch (e) {
    assert.equal(e.status, 1, `expected exit 1, got ${e.status}`);
    assert.match(e.stderr, /missing required key "stats"/);
  }
});

check("an uncited card is rejected", () => {
  const bad = join(out, "uncited.json");
  const copy = JSON.parse(readFileSync(FIXTURE, "utf8"));
  copy.cards[0].cites = [];
  writeFileSync(bad, JSON.stringify(copy));
  try {
    execFileSync(process.execPath, [RENDER, bad, out], { encoding: "utf8", stdio: "pipe" });
    assert.fail("render accepted a card with no citations");
  } catch (e) {
    assert.match(e.stderr, /must cite file:line/);
  }
});

// Build a throwaway tree holding every file the fixture cites, padded long enough.
const repo = join(out, "fakerepo");
const fixtureCites = allCites(src);
for (const c of fixtureCites) {
  const m = /^(.*):(\d+)$/.exec(c);
  const f = join(repo, m[1]);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, "x\n".repeat(Number(m[2]) + 1));
}

check("--verify accepts citations that resolve", () => {
  const o = execFileSync(process.execPath, [RENDER, FIXTURE, out, "--verify", repo], { encoding: "utf8" });
  assert.match(o, new RegExp(fixtureCites.size + " citations all resolve"));
});

check("--verify rejects a line past the end of a file", () => {
  const bad = join(out, "overrun.json");
  const copy = JSON.parse(readFileSync(FIXTURE, "utf8"));
  copy.cards[0].cites = ["src/routes/auth.ts:99999"];
  writeFileSync(bad, JSON.stringify(copy));
  try {
    execFileSync(process.execPath, [RENDER, bad, out, "--verify", repo], { encoding: "utf8", stdio: "pipe" });
    assert.fail("render accepted a citation past the end of the file");
  } catch (e) {
    assert.equal(e.status, 1);
    assert.match(e.stderr, /points past the end of the file/);
  }
});

check("--verify rejects a citation to a file that is gone", () => {
  const bad = join(out, "ghost.json");
  const copy = JSON.parse(readFileSync(FIXTURE, "utf8"));
  copy.cards[0].cites = ["src/deleted/gone.ts:3"];
  writeFileSync(bad, JSON.stringify(copy));
  try {
    execFileSync(process.execPath, [RENDER, bad, out, "--verify", repo], { encoding: "utf8", stdio: "pipe" });
    assert.fail("render accepted a citation to a missing file");
  } catch (e) {
    assert.match(e.stderr, /names a file that does not exist/);
  }
});

check("a line of prose in stats.deps is rejected", () => {
  const bad = join(out, "prosedep.json");
  const copy = JSON.parse(readFileSync(FIXTURE, "utf8"));
  copy.stats.deps = [{ name: "(no runtime dependencies)", why: "prose", risk: "good" }];
  writeFileSync(bad, JSON.stringify(copy));
  try {
    execFileSync(process.execPath, [RENDER, bad, out], { encoding: "utf8", stdio: "pipe" });
    assert.fail("render counted a line of prose as a dependency");
  } catch (e) {
    assert.equal(e.status, 1, `expected exit 1, got ${e.status}`);
    assert.match(e.stderr, /is not a package name/);
  }
});

check("awkward but real package names still pass", () => {
  const ok = join(out, "realdeps.json");
  const copy = JSON.parse(readFileSync(FIXTURE, "utf8"));
  copy.stats.deps = [
    { name: "@types/node", why: "types", risk: "good" },
    { name: "golang.org/x/net", why: "http2", risk: "good" },
    { name: "Microsoft.Extensions.Logging", why: "logging", risk: "good" },
    // pip extras. Rejecting this bracket sent a real requirements.txt row back
    // as prose on the first repository the rule met.
    { name: "uvicorn[standard]", why: "asgi server", risk: "good" },
  ];
  writeFileSync(ok, JSON.stringify(copy));
  execFileSync(process.execPath, [RENDER, ok, out], { encoding: "utf8" });
});

// A shallow clone, which is what URL mode analyzes: the cited files plus the
// marker file git reads for --is-shallow-repository.
const shallowRepo = join(out, "shallowrepo");
let gitAvailable = true;
for (const c of fixtureCites) {
  const m = /^(.*):(\d+)$/.exec(c);
  const f = join(shallowRepo, m[1]);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, "x\n".repeat(Number(m[2]) + 1));
}
try {
  execFileSync("git", ["-C", shallowRepo, "init", "-q"], { stdio: "ignore" });
  writeFileSync(join(shallowRepo, ".git", "shallow"), "");
} catch {
  gitAvailable = false;
}

if (!gitAvailable) {
  console.log("  skip shallow-clone checks: no git on PATH");
} else {
  check("--verify warns when a shallow clone is given a commit count and a start date", () => {
    const dated = join(out, "dated.json");
    const copy = JSON.parse(readFileSync(FIXTURE, "utf8"));
    copy.repo.commits = 50;
    copy.repo.firstCommit = "2020-11-08";
    writeFileSync(dated, JSON.stringify(copy));
    const r = spawnSync(process.execPath, [RENDER, dated, out, "--verify", shallowRepo], {
      encoding: "utf8",
    });
    assert.equal(r.status, 0, "a shallow clone is a warning, not a failure");
    assert.match(r.stderr, /shallow clone/);
    assert.match(r.stderr, /repo\.commits and repo\.firstCommit/);
  });

  check("--verify stays quiet when those fields are omitted", () => {
    const undated = join(out, "undated.json");
    const copy = JSON.parse(readFileSync(FIXTURE, "utf8"));
    delete copy.repo.commits;
    delete copy.repo.firstCommit;
    writeFileSync(undated, JSON.stringify(copy));
    const r = spawnSync(process.execPath, [RENDER, undated, out, "--verify", shallowRepo], {
      encoding: "utf8",
    });
    assert.equal(r.status, 0);
    assert.doesNotMatch(r.stderr, /shallow/);
  });
}

rmSync(out, { recursive: true, force: true });
console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
