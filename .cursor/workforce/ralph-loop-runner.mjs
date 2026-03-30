import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";

function readText(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

function writeText(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

function fileExists(filePath) {
  try {
    fs.accessSync(filePath);
    return true;
  } catch {
    return false;
  }
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function slugify(value, fallback = "session") {
  const normalized = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized || fallback;
}

function parseArgs(argv) {
  const args = new Map();
  const positionals = [];
  const raw = argv.slice(2);

  for (let i = 0; i < raw.length; i++) {
    const token = raw[i];
    if (!token.startsWith("--")) {
      positionals.push(token);
      continue;
    }

    const key = token.slice(2);
    const next = raw[i + 1];
    if (next && !next.startsWith("--")) {
      args.set(key, next);
      i++;
    } else {
      args.set(key, true);
    }
  }

  return { args, positionals };
}

function runCommand(program, args, options = {}) {
  const result = spawnSync(program, args, {
    cwd: options.cwd || process.cwd(),
    encoding: "utf8",
    stdio: options.capture === "inherit" ? "inherit" : ["ignore", "pipe", "pipe"],
    env: options.env || process.env,
  });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    const stderr = (result.stderr || "").trim();
    throw new Error(
      `${program} ${args.join(" ")} failed with exit code ${result.status}${stderr ? `: ${stderr}` : ""}`,
    );
  }

  return result;
}

function tryRunCommand(program, args, options = {}) {
  const result = spawnSync(program, args, {
    cwd: options.cwd || process.cwd(),
    encoding: "utf8",
    stdio: options.capture === "inherit" ? "inherit" : ["ignore", "pipe", "pipe"],
    env: options.env || process.env,
  });

  return result;
}

function pickCursorCliBin() {
  const preferred = process.env.CURSOR_CLI_BIN;
  const candidates = preferred ? [preferred, "cursor", "agent"] : ["cursor", "agent"];
  for (const bin of candidates) {
    const res = tryRunCommand(bin, ["--version"], { capture: "pipe" });
    if (res.status === 0) return bin;
    if (res.error && res.error.code === "ENOENT") continue;
    // If it exists but --version failed for some reason, still accept.
    if (res.status !== null) return bin;
  }
  // Fall back: hope the environment has `cursor`
  return "cursor";
}

function gitIsRepo(repoRoot) {
  return fileExists(path.join(repoRoot, ".git"));
}

function git(repoRoot, args) {
  return runCommand("git", args, { cwd: repoRoot });
}

function ensureGitRepo(repoRoot, { remoteUrl } = {}) {
  if (!gitIsRepo(repoRoot)) {
    console.log("[workforce] No git repo found; initializing.");
    // Prefer explicit branch name on init.
    const initRes = tryRunCommand("git", ["init", "-b", "master"], { cwd: repoRoot });
    if (initRes.status !== 0) {
      // Older git may not support -b.
      git(repoRoot, ["init"]);
      git(repoRoot, ["checkout", "-b", "master"]);
    }

    // Add a safe .gitignore if missing (avoid committing massive directories).
    const gitignorePath = path.join(repoRoot, ".gitignore");
    if (!fileExists(gitignorePath)) {
      writeText(
        gitignorePath,
        [
          "node_modules/",
          ".next/",
          "out/",
          "dist/",
          "build/",
          "coverage/",
          ".turbo/",
          ".vercel/",
          ".env",
          ".env.*",
          ".DS_Store",
          ".cursor/workforce/**/worktrees/",
        ].join("\n") + "\n",
      );
    }

    // Create initial commit snapshot of existing files (respects .gitignore).
    // We don't delete/overwrite anything; we just version what already exists.
    git(repoRoot, ["add", "-A"]);
    const hasAnyCommit = tryRunCommand("git", ["rev-parse", "HEAD"], { cwd: repoRoot });
    if (hasAnyCommit.status !== 0) {
      git(repoRoot, ["commit", "-m", "chore: initial snapshot"]);
    }
  }

  // Ensure master exists.
  const masterExists = tryRunCommand("git", ["show-ref", "--verify", "--quiet", "refs/heads/master"], { cwd: repoRoot });
  if (masterExists.status !== 0) {
    // If the repo has main, offer a best-effort move to master.
    const mainExists = tryRunCommand("git", ["show-ref", "--verify", "--quiet", "refs/heads/main"], { cwd: repoRoot });
    if (mainExists.status === 0) {
      git(repoRoot, ["branch", "-m", "main", "master"]);
    } else {
      // Create master from current HEAD.
      git(repoRoot, ["checkout", "-b", "master"]);
    }
  }

  if (remoteUrl) {
    const remoteRes = tryRunCommand("git", ["remote", "get-url", "origin"], { cwd: repoRoot });
    if (remoteRes.status === 0) {
      // Keep as-is to avoid surprise overwrites.
      console.log("[workforce] origin already configured; not overwriting.");
    } else {
      git(repoRoot, ["remote", "add", "origin", remoteUrl]);
    }
  }
}

function ensureGitUser(repoRoot) {
  // For auto-generated commits inside CI/local, git might require identity.
  const name = process.env.GIT_AUTHOR_NAME || process.env.GIT_COMMITTER_NAME;
  const email = process.env.GIT_AUTHOR_EMAIL || process.env.GIT_COMMITTER_EMAIL;
  if (name && email) return;

  // Configure locally to avoid changing global git config.
  const currentName = tryRunCommand("git", ["config", "--get", "user.name"], { cwd: repoRoot });
  const currentEmail = tryRunCommand("git", ["config", "--get", "user.email"], { cwd: repoRoot });
  if (currentName.status === 0 && currentEmail.status === 0) return;

  git(repoRoot, ["config", "user.name", "cursor-workforce"]);
  git(repoRoot, ["config", "user.email", "cursor-workforce@local"]);
}

function stageWorktreePath(rootDir, session, stageId) {
  return path.join(rootDir, ".cursor", "workforce", "worktrees", session, stageId);
}

function coordinationPaths(rootDir, session) {
  const sessionDir = path.join(rootDir, ".cursor", "workforce", "sessions", session);
  return {
    sessionDir,
    handoffDir: path.join(sessionDir, "handoff"),
    statusDir: path.join(sessionDir, "status"),
  };
}

function getLatestStageHandoff(handoffDir, stageId) {
  const p = path.join(handoffDir, `${stageId}.md`);
  return fileExists(p) ? readText(p) : "";
}

function writeStageStatus(statusDir, stageId, passIndex, message) {
  const statusPath = path.join(statusDir, `${stageId}-pass${passIndex}.txt`);
  writeText(statusPath, message + "\n");
}

function detectReadyByHandoffMarkdown(handoffMarkdown) {
  // Be forgiving about format; we only need an “overall ready” signal.
  const upper = String(handoffMarkdown || "").toUpperCase();
  if (upper.includes("OVERALL: READY")) return { ready: true, reason: "OVERALL: READY" };
  if (upper.includes("STATUS: READY")) return { ready: true, reason: "STATUS: READY" };
  if (upper.includes("READY")) return { ready: true, reason: "READY keyword" };
  return { ready: false, reason: "No READY marker found" };
}

function cursorAgentPrompt({
  roleInstructions,
  task,
  prevHandoff,
  stage,
  handoffPath,
  passIndex,
}) {
  const prevBlock = prevHandoff ? prevHandoff : "N/A";
  const stageId = stage.id;
  const roleName = stage.role;
  const handoffSections = stage.handoffSections;

  const sectionsText = handoffSections
    .map((s) => `- ${s}`)
    .join("\n");

  return [
    `You are acting as the ${roleName} Cursor agent (stage: ${stageId}).`,
    ``,
    `ROLE_INSTRUCTIONS:`,
    `---`,
    roleInstructions.trim(),
    `---`,
    ``,
    `TEAM_LEAD_CONTROLLER:`,
    `Original task:`,
    `${task}`,
    ``,
    `STAGE_INSTRUCTIONS:`,
    `${stage.stageInstructions || "Do the work required for this stage, then write the handoff file contract exactly."}`,
    ``,
    `PASS_INDEX: ${passIndex}`,
    ``,
    `PREVIOUS_HANDOFF (from the prior stage):`,
    `---`,
    prevBlock,
    `---`,
    ``,
    `CONSTRAINTS:`,
    `- Only modify files inside: web/** (and anything needed to make the generated website run).`,
    `- You may write handoff/status files only inside: ${path.dirname(handoffPath)}.`,
    `- Do NOT delete any files outside web/** or .cursor/workforce/sessions/**.`,
    ``,
    `REQUIRED OUTPUT: Write a handoff markdown file exactly here: ${handoffPath}`,
    `It must include these headings/sections (in this order):`,
    sectionsText,
    ``,
    `HANDOFF CONTRACT DETAILS:`,
    stage.handoffContractText || "Follow the headings and include concrete details (files changed, what you did, verification results, and what the next agent should do).",
    ``,
    `After writing ${handoffPath}, your final response must contain ONLY this line:`,
    `HANDOFF_WRITTEN: ${handoffPath}`,
  ].join("\n");
}

function runCursorAgent({
  cursorBin,
  prompt,
  worktreePath,
  stageId,
}) {
  const args = [
    "agent",
    "--workspace",
    worktreePath,
    "--print",
    "--output-format",
    "json",
    "--force",
    "--trust",
    // Ensure we don't block on interactive approval in headless automation.
    // If Cursor rejects/ignores --trust for your environment, the runner should still
    // fail fast with a useful error.
    prompt,
  ];

  const res = runCommand(cursorBin, args, { cwd: worktreePath });
  return res.stdout || "";
}

function readCursorOutputJson(stdout) {
  try {
    // Cursor prints JSON + newline.
    return JSON.parse(String(stdout).trim());
  } catch {
    return null;
  }
}

function gitCommitWorktree(worktreePath, { message }) {
  const repoRoot = path.resolve(worktreePath, "..");
  const status = tryRunCommand("git", ["status", "--porcelain"], { cwd: worktreePath });
  const dirty = String(status.stdout || "").trim().length > 0;
  if (!dirty) return { committed: false };

  git(worktreePath, ["add", "-A"]);
  git(worktreePath, ["commit", "-m", message]);
  return { committed: true };
}

function gitWorktreeAdd(repoRoot, { branchName, worktreePath, baseRef }) {
  ensureDir(worktreePath);
  // If a prior run left it behind, remove it best-effort.
  const removeTry = tryRunCommand("git", ["worktree", "remove", "--force", worktreePath], { cwd: repoRoot });
  void removeTry;

  git(repoRoot, ["worktree", "add", "-b", branchName, worktreePath, baseRef]);
}

function gitWorktreeRemove(repoRoot, worktreePath) {
  const removeTry = tryRunCommand("git", ["worktree", "remove", "--force", worktreePath], { cwd: repoRoot });
  void removeTry;
}

// ESM helper for fileURLToPath
function fileURLToPath(url) {
  return new URL(url).pathname;
}

function parsePipelineConfig(pipelinePath) {
  const raw = readText(pipelinePath);
  const config = JSON.parse(raw);
  if (!Array.isArray(config.stages)) {
    throw new Error(`Pipeline config must have an array "stages": ${pipelinePath}`);
  }
  return config;
}

function defaultPipelinePath(rootDir) {
  return path.join(
    rootDir,
    ".cursor",
    "workforce",
    "pipelines",
    "ecommerce-2page-nextjs-tailwind.json",
  );
}

function buildStageIdToRolePromptText(configStage) {
  return {
    id: configStage.id,
    role: configStage.role,
    handoffSections: configStage.handoffSections,
    handoffContractText: configStage.handoffContractText,
    stageInstructions: configStage.stageInstructions,
  };
}

  // eslint-disable-next-line no-undef
function printUsageAndExit() {
  console.log([
    "Usage:",
    "  node .cursor/workforce/ralph-loop-runner.mjs --task \"...\" [--session \"name\"] [--pipeline pathOrName] [--max-passes N] [--remote URL] [--push]",
    "",
    "Examples:",
    "  node .cursor/workforce/ralph-loop-runner.mjs --task \"Build a 2-page e-commerce site\" --session ecommerce-001 --max-passes 2",
  ].join("\n"));
  process.exit(1);
}

async function run() {
  // This file lives at: <repoRoot>/.cursor/workforce/ralph-loop-runner.mjs
  // So repoRoot is two levels up from its directory: workforce -> .cursor -> repoRoot.
  const rootDir = path.resolve(path.join(new URL(".", import.meta.url).pathname, "..", ".."));
  const { args } = parseArgs(process.argv);

  const task = args.get("task");
  if (!task) printUsageAndExit();

  const session = slugify(args.get("session") || `ecom-${Date.now()}`, "ecom");
  const maxPasses = Number(args.get("max-passes") || 2);
  const remoteUrl = args.get("remote") || "";
  const pipelineArg = args.get("pipeline") || "ecommerce-2page-nextjs-tailwind";
  const push = Boolean(args.get("push"));
  const noMerge = Boolean(args.get("no-merge"));

  // Pipeline config
  const pipelinePath =
    pipelineArg.includes(".json")
      ? path.resolve(pipelineArg)
      : path.join(rootDir, ".cursor", "workforce", "pipelines", `${pipelineArg}.json`);

  const pipelineConfig = parsePipelineConfig(pipelinePath);

  const cursorBin = pickCursorCliBin();

  ensureGitRepo(rootDir, { remoteUrl: remoteUrl || undefined });
  ensureGitUser(rootDir);

  // Always operate from master.
  git(rootDir, ["checkout", "master"]);
  git(rootDir, ["reset", "--hard", "HEAD"]);

  const { sessionDir, handoffDir, statusDir } = coordinationPaths(rootDir, session);
  ensureDir(sessionDir);
  ensureDir(handoffDir);
  ensureDir(statusDir);

  const roleDir = path.join(rootDir, ".cursor", "agents");
  const stages = pipelineConfig.stages.map(buildStageIdToRolePromptText);

  const passContext = {
    prevQaHandoff: "",
    prevSecurityHandoff: "",
  };

  let passBaseRef = "master";
  let finalStage4Branch = null;

  for (let passIndex = 1; passIndex <= maxPasses; passIndex++) {
    console.log(`[workforce] Pass ${passIndex}/${maxPasses}`);
    const passStageBranchRefs = [];

    let prevHandoffContent = "";
    let prevHandoffTextBlockForNext = "";

    for (let stageIndex = 0; stageIndex < stages.length; stageIndex++) {
      const stage = stages[stageIndex];
      const isFirstStage = stageIndex === 0;

      const roleFilePath = path.join(roleDir, `${stage.role}.md`);
      if (!fileExists(roleFilePath)) {
        throw new Error(`Missing role instructions: ${roleFilePath}`);
      }
      const roleInstructions = readText(roleFilePath);

      const stageId = stage.id;
      const branchName = `workforce/${session}/pass-${passIndex}/${stageId}`;

      const stageWorktreePath = stageWorktreePath(rootDir, session, `pass-${passIndex}-${stageId}`);
      ensureDir(stageWorktreePath);

      // Create a clean worktree based on current pass base.
      // For stage 1: base is passBaseRef.
      // For stage i>1: base is previous stage branch head, because we want file handoff committed.
      const baseRef = isFirstStage ? passBaseRef : passStageBranchRefs[stageIndex - 1];
      writeStageStatus(statusDir, stageId, passIndex, `Starting stage ${stageId} with baseRef ${baseRef}\n`);

      // Remove existing worktree paths from previous attempts (best effort).
      gitWorktreeRemove(rootDir, stageWorktreePath);
      gitWorktreeAdd(rootDir, { branchName, worktreePath: stageWorktreePath, baseRef });

      // Create/ensure handoff path.
      const handoffPath = path.join(sessionDir, "handoff", `${stageId}.md`);
      ensureDir(path.dirname(handoffPath));
      if (!isFirstStage && fileExists(handoffPath)) {
        // Keep previous handoff around for context; worker may rewrite.
      }

      if (stageId === "qa" && passContext.prevQaHandoff) {
        // Nothing special; prompt includes PREVIOUS_HANDOFF from prior stage.
      }

      const prevHandoffForPrompt = isFirstStage
        ? ""
        : prevHandoffTextBlockForNext;

      // If we're past pass 1, blend previous QA/security into the first stage prompt
      // so implementers fix what reviewers complained about.
      let taskAugmentation = "";
      if (passIndex > 1 && isFirstStage) {
        taskAugmentation = [
          "",
          "REVIEWERS_FROM_PREVIOUS_PASS:",
          "---",
          "QA findings (previous pass):",
          passContext.prevQaHandoff || "N/A",
          "",
          "Security findings (previous pass):",
          passContext.prevSecurityHandoff || "N/A",
          "---",
        ].join("\n");
      }

      const stagePrompt = cursorAgentPrompt({
        roleInstructions,
        task: task + taskAugmentation,
        prevHandoff: prevHandoffForPrompt,
        stage,
        handoffPath,
        passIndex,
      });

      console.log(`[workforce] Running stage ${stageId} agent (${stage.role}).`);

      // Run Cursor CLI; if it fails, fail the whole pass.
      const stdout = runCursorAgent({
        cursorBin,
        prompt: stagePrompt,
        worktreePath: stageWorktreePath,
        stageId,
      });

      const parsed = readCursorOutputJson(stdout);
      if (parsed?.is_error) {
        throw new Error(`[workforce] Cursor CLI error during stage ${stageId}: ${parsed?.result || "unknown"}`);
      }

      if (!fileExists(handoffPath)) {
        throw new Error(`[workforce] Expected handoff file was not written: ${handoffPath}`);
      }

      // Read handoff for chaining to next stage.
      const handoffMarkdown = readText(handoffPath);

      // Commit changes including the handoff.
      const commitMsg = `workforce: pass ${passIndex} stage ${stageId} (${stage.role})`;
      ensureGitUser(stageWorktreePath);
      const commitRes = gitCommitWorktree(stageWorktreePath, { message: commitMsg });
      void commitRes;

      passStageBranchRefs.push(branchName);
      prevHandoffContent = handoffMarkdown;
      prevHandoffTextBlockForNext = handoffMarkdown;

      // Update passContext after QA/security stages.
      if (stageId === "qa") passContext.prevQaHandoff = handoffMarkdown;
      if (stageId === "security") passContext.prevSecurityHandoff = handoffMarkdown;

      // Cleanup worktree is intentionally not done here so you can debug by inspecting branches/worktrees.
      // We only remove on next run with the same stage/worktree path.
    }

    finalStage4Branch = passStageBranchRefs[passStageBranchRefs.length - 1];

    // Gate check: require both QA and security stages to be READY.
    const qaReady = detectReadyByHandoffMarkdown(passContext.prevQaHandoff).ready;
    const securityReady = detectReadyByHandoffMarkdown(passContext.prevSecurityHandoff).ready;
    if (qaReady && securityReady) {
      console.log("[workforce] Gates passed. Landing to master.");
      break;
    }

    console.log("[workforce] Gates did not pass; starting next pass.");
  }

  if (!finalStage4Branch) {
    throw new Error("[workforce] No final stage branch produced.");
  }

  // Fast-forward master to final stage branch.
  if (!noMerge) {
    git(rootDir, ["checkout", "master"]);
    git(rootDir, ["merge", "--ff-only", finalStage4Branch]);

    if (push && remoteUrl) {
      git(rootDir, ["push", "origin", "master"]);
    }
  } else {
    console.log("[workforce] --no-merge provided; leaving changes on final branch/worktrees.");
  }

  console.log("[workforce] Done.");
  console.log(`- session: ${session}`);
  console.log(`- coordination: ${sessionDir}`);
  console.log(`- final branch: ${finalStage4Branch}`);
}

run().catch((e) => {
  console.error("[workforce] Runner failed:", e?.message || e);
  process.exit(1);
});

