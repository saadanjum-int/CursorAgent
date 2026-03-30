import fs from "node:fs";
import path from "node:path";
import process from "node:process";

function fileExists(p) {
  try {
    fs.accessSync(p);
    return true;
  } catch {
    return false;
  }
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function copyFile(src, dest) {
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

function fileURLToPath(url) {
  return new URL(url).pathname;
}

function main() {
  const scriptPath = fileURLToPath(new URL(import.meta.url));
  const workforceDir = path.dirname(scriptPath); // .../.cursor/workforce
  const repoRoot = path.resolve(workforceDir, "..", "..");

  const templatesDir = path.join(workforceDir, "role-templates");
  const agentsDir = path.join(repoRoot, ".cursor", "agents");

  ensureDir(agentsDir);

  const required = [
    "ecom-frontend-engineer.md",
    "ecom-backend-engineer.md",
    "ecom-qa-engineer.md",
    "ecom-security-engineer.md",
    "ecom-team-lead.md",
  ];

  for (const fileName of required) {
    const dest = path.join(agentsDir, fileName);
    if (fileExists(dest)) continue;

    const template = path.join(templatesDir, fileName);
    if (!fileExists(template)) {
      // ecom-team-lead is expected to be present as a real agent persona file,
      // not a generated role template.
      if (fileName === "ecom-team-lead.md") {
        console.warn(`[ensure-ecom-agent-roles] Missing template for ${fileName}; leaving it for manual creation.`);
        continue;
      }
      throw new Error(
        `[ensure-ecom-agent-roles] Missing template: ${template}. Create ${fileName} under role-templates or add the agent file manually.`,
      );
    }

    copyFile(template, dest);
    console.log(`[ensure-ecom-agent-roles] Created ${path.relative(repoRoot, dest)}`);
  }
}

main();

