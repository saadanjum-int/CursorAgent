import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const workspaceRoot = path.resolve(new URL(".", import.meta.url).pathname, "..");

const srcBase = path.join(workspaceRoot, "everything-claude-code", ".cursor");
const destBase = path.join(workspaceRoot, ".cursor");

const srcRulesDir = path.join(srcBase, "rules");
const destRulesDir = path.join(destBase, "rules");

const srcHooksDir = path.join(srcBase, "hooks");
const destHooksDir = path.join(destBase, "hooks");
const srcHooksJson = path.join(srcBase, "hooks.json");
const destHooksJson = path.join(destBase, "hooks.json");

const srcSkillsDir = path.join(srcBase, "skills");
const destSkillsDir = path.join(destBase, "skills");

const args = new Set(process.argv.slice(2));
const copyHooks = !args.has("--no-hooks");
const copySkills = args.has("--skills");

// These are the curated core rules we added for this workspace.
// When doing a full copy from everything-claude-code, keep them so the agent names match our .cursor/agents roles.
const excludeRules = new Set([
  "common-agents.md",
  "common-development-workflow.md",
  "common-security.md",
  "common-testing.md",
  "typescript-testing.md",
  "typescript-security.md",
]);

// We already patched these locally so hooks can find everything-claude-code/scripts/*.
const excludeHooks = new Set(["adapter.js", "before-shell-execution.js"]);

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
  // Node's cpSync is available in modern Node versions.
  fs.cpSync(src, dest, { recursive: true });
}

function main() {
  if (!fileExists(srcRulesDir)) {
    console.error(`Missing source rules dir: ${srcRulesDir}`);
    process.exit(1);
  }

  ensureDir(destRulesDir);

  // Copy all rules, except the curated core set.
  const ruleFiles = fs.readdirSync(srcRulesDir).filter((f) => f.endsWith(".md"));
  for (const file of ruleFiles) {
    if (excludeRules.has(file)) continue;
    const src = path.join(srcRulesDir, file);
    const dest = path.join(destRulesDir, file);
    copyFile(src, dest);
  }

  if (copyHooks) {
    if (fileExists(srcHooksJson)) {
      copyFile(srcHooksJson, destHooksJson);
    } else {
      console.warn(`Skipping missing: ${srcHooksJson}`);
    }
    if (fileExists(srcHooksDir)) {
      ensureDir(destHooksDir);
      const hookFiles = fs.readdirSync(srcHooksDir).filter((f) => f.endsWith(".js"));
      for (const file of hookFiles) {
        if (excludeHooks.has(file)) continue;
        copyFile(path.join(srcHooksDir, file), path.join(destHooksDir, file));
      }
    }
  }

  if (copySkills) {
    copyDir(srcSkillsDir, destSkillsDir);
  }

  console.log("Cursor workforce install complete.");
  console.log(`- Rules copied: ${fs.readdirSync(srcRulesDir).length - excludeRules.size} (excluding curated core rules)`);
  console.log(`- Hooks: ${copyHooks ? "included" : "skipped"}`);
  console.log(`- Skills: ${copySkills ? "included" : "skipped"}`);
}

main();

