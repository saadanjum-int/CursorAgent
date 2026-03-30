import fs from "node:fs";
import path from "node:path";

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

function parseArgs(argv) {
  const args = new Map();
  const raw = argv.slice(2);
  for (let i = 0; i < raw.length; i++) {
    const token = raw[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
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

function readText(p) {
  return fs.readFileSync(p, "utf8");
}

function fileURLToPath(url) {
  return new URL(url).pathname;
}

function defaultPipelinePath(repoRoot) {
  return path.join(repoRoot, ".cursor", "workforce", "pipelines", "ecommerce-2page-nextjs-tailwind.json");
}

function main() {
  const scriptPath = fileURLToPath(new URL(import.meta.url));
  const workforceDir = path.dirname(scriptPath); // .../.cursor/workforce
  const repoRoot = path.resolve(workforceDir, "..", "..");

  const args = parseArgs(process.argv);
  const pipelineArg = args.get("pipeline") || "ecommerce-2page-nextjs-tailwind";
  const roleTemplateDirArg = args.get("roleTemplateDir") || path.join(workforceDir, "role-templates");

  const pipelinePath = pipelineArg.includes(".json")
    ? path.resolve(pipelineArg)
    : path.join(workforceDir, "pipelines", `${pipelineArg}.json`);

  const raw = readText(pipelinePath);
  const pipelineConfig = JSON.parse(raw);
  if (!pipelineConfig || !Array.isArray(pipelineConfig.stages)) {
    throw new Error(`Invalid pipeline config: expected { stages: [...] } in ${pipelinePath}`);
  }

  const stages = pipelineConfig.stages;
  const roles = Array.from(new Set(stages.map((s) => s.role).filter(Boolean)));

  const agentsDir = path.join(repoRoot, ".cursor", "agents");
  ensureDir(agentsDir);

  const created = [];
  for (const roleName of roles) {
    const dest = path.join(agentsDir, `${roleName}.md`);
    if (fileExists(dest)) continue;

    const template = path.join(roleTemplateDirArg, `${roleName}.md`);
    if (!fileExists(template)) {
      throw new Error(
        [
          `[ensure-workforce-agent-roles] Missing role file: ${path.relative(repoRoot, dest)}`,
          `Create it manually OR add a template at: ${path.relative(repoRoot, template)}`,
          `roleTemplateDir: ${path.relative(repoRoot, roleTemplateDirArg)}`,
        ].join("\n"),
      );
    }

    copyFile(template, dest);
    created.push(roleName);
  }

  if (created.length === 0) {
    console.log("[ensure-workforce-agent-roles] All required roles already exist.");
    return;
  }

  console.log("[ensure-workforce-agent-roles] Created roles:");
  for (const r of created) {
    console.log(`- ${r}`);
  }
}

main();

