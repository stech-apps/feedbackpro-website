#!/usr/bin/env node
// Blocks heavy or generated files from being committed to this repo.
//
//   node scripts/check-repo-hygiene.mjs --staged          (pre-commit hook: files about to be committed)
//   node scripts/check-repo-hygiene.mjs --range A..B      (CI: files added/changed between two commits)
//
// Exits 1 with a list of offending files, 0 when clean. No dependencies.
import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";

const MAX_MB = 5;
const RULES = [
  { test: (f) => /(^|\/)node_modules\//.test(f), why: "dependency folder (node_modules) — run npm install instead" },
  { test: (f) => /^Marketing\/Video\/.*\/out\//.test(f), why: "video render output — re-render with the video kit" },
  { test: (f) => /^Marketing\/Video\/.*\/public\/audio\//.test(f), why: "generated voiceover/music cache" },
  { test: (f) => /^Claude outputs\//.test(f), why: "scratch folder" },
  { test: (f) => /\.(mp4|mov|m4v|webm|wav|mp3|zip)$/i.test(f), why: "media/archive file — host video on YouTube" },
  { test: (f) => /(^|\/)\.env(\.|$)(?!example$)/.test(f), why: "environment file (may contain secrets)" },
  { test: (f) => /(^|\/)\.claude\/settings\.local\.json$/.test(f), why: "local tool settings" },
];

const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });

const argv = process.argv.slice(2);
let files;
let sizeOf;
if (argv[0] === "--range" && argv[1]) {
  // Added/copied/modified/renamed files only; deletions are always fine.
  files = git("diff", "--name-only", "--diff-filter=ACMR", "-z", argv[1]).split("\0").filter(Boolean);
  const head = argv[1].split("..").pop();
  sizeOf = (f) => Number(git("cat-file", "-s", `${head}:${f}`).trim());
} else {
  files = git("diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z").split("\0").filter(Boolean);
  sizeOf = (f) => {
    try { return statSync(f).size; } catch { return 0; }
  };
}

const problems = [];
for (const f of files) {
  const rule = RULES.find((r) => r.test(f));
  if (rule) { problems.push(`  ${f}\n      → ${rule.why}`); continue; }
  const mb = sizeOf(f) / 1024 / 1024;
  if (mb > MAX_MB) problems.push(`  ${f}\n      → ${mb.toFixed(1)} MB (limit ${MAX_MB} MB)`);
}

if (problems.length) {
  const shown = problems.slice(0, 25).join("\n");
  const more = problems.length > 25 ? `\n  …and ${problems.length - 25} more` : "";
  console.error(
    `\n✖ ${problems.length} file(s) should not be committed to this repo:\n\n${shown}${more}\n\n` +
      "Unstage them (git restore --staged <path>) — they are listed in .gitignore so they won't come back.\n" +
      "Only the website's own files belong here.\n"
  );
  process.exit(1);
}
console.log(`✓ repo hygiene: ${files.length} file(s) checked, all fine`);
