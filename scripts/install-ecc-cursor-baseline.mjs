import fs from "node:fs";
import path from "node:path";
import process from "node:process";

/**
 * install-ecc-cursor-baseline.mjs
 *
 * Purpose: copy “full” Cursor guardrails from this repo's everything-claude-code into a target repo.
 *
 * It installs:
 * - .cursor/rules/  (all ECC cursor rules files)
 * - .cursor/hooks.json + .cursor/hooks/*
 *
 * Note: it does not overwrite .cursor/agents/* (because those are your role personas),
 * and it does not overwrite your AGENTS.md unless you want to.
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

function main() {
  const repoRoot = path.resolve(new URL(".", import.meta.url).pathname, "..");
  const eccCursorDir = path.join(repoRoot, "everything-claude-code", ".cursor");

  const srcRulesDir = path.join(eccCursorDir, "rules");
  const srcHooksDir = path.join(eccCursorDir, "hooks");
  const srcHooksJson = path.join(eccCursorDir, "hooks.json");

  const args = parseArgs(process.argv);
  const target = args.get("target");
  if (!target) {
    console.error("Missing --target <path-to-new-repo>.");
    process.exit(1);
  }

  const targetRoot = path.resolve(target);
  const targetCursorDir = path.join(targetRoot, ".cursor");
  ensureDir(targetCursorDir);

  // Copy rules + hooks
  if (fileExists(srcRulesDir)) {
    copyDir(srcRulesDir, path.join(targetCursorDir, "rules"));
  }
  if (fileExists(srcHooksJson)) {
    copyFile(srcHooksJson, path.join(targetCursorDir, "hooks.json"));
  }
  if (fileExists(srcHooksDir)) {
    copyDir(srcHooksDir, path.join(targetCursorDir, "hooks"));
  }

  console.log("[install-ecc-cursor-baseline] Done.");
  console.log(`- rules: ${srcRulesDir} -> ${path.join(targetCursorDir, "rules")}`);
  console.log(`- hooks.json: ${srcHooksJson} -> ${path.join(targetCursorDir, "hooks.json")}`);
  console.log(`- hooks: ${srcHooksDir} -> ${path.join(targetCursorDir, "hooks")}`);
}

main();

