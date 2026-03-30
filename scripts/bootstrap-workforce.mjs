import fs from "node:fs";
import path from "node:path";
import process from "node:process";

/**
 * bootstrap-workforce.mjs
 *
 * Purpose: create the minimal workforce directory structure in a *target* repo
 * by copying this project's workforce assets:
 * - .cursor/workforce/*
 * - .cursor/agents/*
 * - AGENTS.md
 *
 * It does NOT install ECC rules/hooks; for that use install-ecc-cursor-baseline.mjs.
 */

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function fileExists(p) {
  try {
    fs.accessSync(p);
    return true;
  } catch {
    return false;
  }
}

function copyFile(src, dest) {
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

function copyDir(src, dest) {
  if (!fileExists(src)) return;
  ensureDir(dest);
  fs.cpSync(src, dest, { recursive: true });
}

function parseArgs(argv) {
  const args = new Map();
  const raw = argv.slice(2);
  for (let i = 0; i < raw.length; i++) {
    const t = raw[i];
    if (!t.startsWith("--")) continue;
    const key = t.slice(2);
    const next = raw[i + 1];
    if (next && !next.startsWith("--")) {
      args.set(key, next);
      i++;
    } else {
      args.set(key, true);
    }
  }
  return args;
}

function fileGlobAllMd(dir) {
  // Intentionally no glob lib: simple walk via readdirSync for portability.
  // Returns absolute paths of files that end with .md.
  const results = [];
  if (!fileExists(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) results.push(...fileGlobAllMd(p));
    else if (e.isFile() && e.name.endsWith(".md")) results.push(p);
  }
  return results;
}

function main() {
  const repoRoot = path.resolve(new URL(".", import.meta.url).pathname, "..");
  const srcAgentsDir = path.join(repoRoot, ".cursor", "agents");
  const srcWorkforceDir = path.join(repoRoot, ".cursor", "workforce");
  const srcRootAgentsFile = path.join(repoRoot, "AGENTS.md");

  const args = parseArgs(process.argv);
  const target = args.get("target");
  if (!target) {
    console.error("Missing --target <path-to-new-repo>.");
    console.error("Example: node scripts/bootstrap-workforce.mjs --target /path/to/new-repo");
    process.exit(1);
  }

  const targetRoot = path.resolve(target);
  ensureDir(path.join(targetRoot, ".cursor"));

  // Copy AGENTS.md
  if (fileExists(srcRootAgentsFile)) {
    copyFile(srcRootAgentsFile, path.join(targetRoot, "AGENTS.md"));
  }

  // Copy agents
  const targetAgentsDir = path.join(targetRoot, ".cursor", "agents");
  ensureDir(targetAgentsDir);
  if (fileExists(srcAgentsDir)) {
    const mdFiles = fileGlobAllMd(srcAgentsDir);
    for (const f of mdFiles) {
      const rel = path.relative(srcAgentsDir, f);
      copyFile(f, path.join(targetAgentsDir, rel));
    }
  }

  // Copy workforce folder (README, runner, pipelines, etc.)
  const targetWorkforceDir = path.join(targetRoot, ".cursor", "workforce");
  copyDir(srcWorkforceDir, targetWorkforceDir);

  console.log("[bootstrap-workforce] Done.");
  console.log(`- Copied agents: ${srcAgentsDir} -> ${targetAgentsDir}`);
  console.log(`- Copied workforce: ${srcWorkforceDir} -> ${targetWorkforceDir}`);
  console.log(`- Copied AGENTS.md: ${srcRootAgentsFile} -> ${path.join(targetRoot, "AGENTS.md")}`);
}

main();

