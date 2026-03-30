import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import crypto from "node:crypto";

function fileExists(p) {
  try {
    fs.accessSync(p);
    return true;
  } catch {
    return false;
  }
}

function readText(p) {
  return fs.readFileSync(p, "utf8");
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

function sha256(text) {
  return crypto.createHash("sha256").update(String(text ?? "")).digest("hex");
}

function fileURLToPath(url) {
  return new URL(url).pathname;
}

function ensureOutputText(next) {
  return String(next ?? "");
}

function pickCursorMarkdownMarker(text, regexReady, regexNotReady) {
  const s = String(text || "");
  if (regexNotReady.test(s)) return { ready: false };
  if (regexReady.test(s)) return { ready: true };
  return { ready: false };
}

function detectQaReady(handoffMarkdown) {
  return pickCursorMarkdownMarker(
    handoffMarkdown,
    /OVERALL:\s*READY/i,
    /OVERALL:\s*NOT_READY/i,
  );
}

function detectSecurityReady(handoffMarkdown) {
  return pickCursorMarkdownMarker(
    handoffMarkdown,
    /SECURITY:\s*READY/i,
    /SECURITY:\s*NOT_READY/i,
  );
}

function parsePipelineConfig(pipelinePath) {
  const raw = readText(pipelinePath);
  const config = JSON.parse(raw);
  if (!config || !Array.isArray(config.stages)) {
    throw new Error(`Invalid pipeline config: expected { stages: [...] } at ${pipelinePath}`);
  }
  return config;
}

function defaultPipelinePath(repoRoot) {
  return path.join(repoRoot, ".cursor", "workforce", "pipelines", "ecommerce-2page-nextjs-tailwind.json");
}

function readRoleInstructions(repoRoot, roleName) {
  const agentsDir = path.join(repoRoot, ".cursor", "agents");
  const safeRolePath = path.resolve(agentsDir, `${roleName}.md`);
  if (!safeRolePath.startsWith(agentsDir + path.sep)) {
    throw new Error(
      `[teamlead-prompter] Refusing to read role instructions outside agents dir: roleName=${roleName}`,
    );
  }
  if (!fileExists(safeRolePath)) {
    throw new Error(`[teamlead-prompter] Missing role instructions: ${safeRolePath}`);
  }
  try {
    return readText(safeRolePath);
  } catch (err) {
    throw new Error(`[teamlead-prompter] Failed to read role instructions: ${safeRolePath}`, {
      cause: err,
    });
  }
}

function cursorAgentPrompt({
  roleInstructions,
  task,
  prevHandoff,
  stage,
  handoffPath,
  editScope,
}) {
  const prevBlock = prevHandoff ? prevHandoff : "N/A";
  const stageId = stage.id;
  const roleName = stage.role;
  const handoffSections = stage.handoffSections;

  const sectionsText = handoffSections.map((s) => `- ${s}`).join("\n");
  const handoffDir = path.dirname(handoffPath);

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
    `PREVIOUS_HANDOFF (from the prior stage):`,
    `---`,
    prevBlock,
    `---`,
    ``,
    `CONSTRAINTS:`,
    `- Only modify files inside: ${editScope} (and anything needed to make the generated website run).`,
    `- You may write handoff/status files only inside: ${handoffDir}.`,
    `- Do NOT delete any files outside ${editScope} or the shared handoff directory.`,
    ``,
    `REQUIRED OUTPUT: Write the handoff markdown file exactly here: ${handoffPath}`,
    `It must include these headings/sections in this order:`,
    sectionsText,
    ``,
    `HANDOFF CONTRACT DETAILS:`,
    stage.handoffContractText || "Follow the headings and include concrete details (files changed, what you did, verification results, and what the next agent should do).",
    ``,
    `After writing ${handoffPath}, your final response must contain ONLY this line:`,
    `HANDOFF_WRITTEN: ${handoffPath}`,
  ].join("\n");
}

function main() {
  const scriptPath = fileURLToPath(new URL(import.meta.url));
  const workforceDir = path.dirname(scriptPath);
  const repoRoot = path.resolve(workforceDir, "..", "..");

  const args = parseArgs(process.argv);
  const task = args.get("task");
  if (!task) {
    console.error("Missing required --task \"...\"");
    process.exit(1);
  }

  const session = slugify(args.get("session") || "ecommerce-session", "ecommerce-session");

  const handoffRoot =
    args.get("handoffRoot") ||
    `/tmp/cursor-workforce/${session}`;

  const pipelineArg = args.get("pipeline") || "ecommerce-2page-nextjs-tailwind";
  const pipelinePath = pipelineArg.includes(".json")
    ? path.resolve(pipelineArg)
    : defaultPipelinePath(repoRoot);

  const editScope = args.get("editScope") || "web/**";

  const pipelineConfig = parsePipelineConfig(pipelinePath);
  const stages = pipelineConfig.stages;

  const handoffDir = path.join(handoffRoot, "handoff");
  const handoffPaths = Object.fromEntries(
    stages.map((s) => [s.id, path.join(handoffDir, `${s.id}.md`)]),
  );

  const readStageHandoff = (stageId) => {
    const p = handoffPaths[stageId];
    if (!fileExists(p)) return "";
    try {
      return readText(p);
    } catch {
      return "";
    }
  };

  const handoffs = Object.fromEntries(stages.map((s) => [s.id, readStageHandoff(s.id)]));

  const stageOrderIds = stages.map((s) => s.id);
  const firstStageId = stageOrderIds[0] || "";
  const qaStage = stages.find((s) => (s.handoffSections || []).includes("OVERALL_STATUS"));
  const securityStage = stages.find((s) => (s.handoffSections || []).includes("SECURITY_STATUS"));
  const qaStageId = qaStage?.id;
  const securityStageId = securityStage?.id;

  const qaHandoff = qaStageId ? handoffs[qaStageId] : "";
  const securityHandoff = securityStageId ? handoffs[securityStageId] : "";

  // Decide next stage using a small persistent state machine.
  const qa = detectQaReady(qaHandoff);
  const security = detectSecurityReady(securityHandoff);

  const stageById = Object.fromEntries(stages.map((s) => [s.id, s]));

  const statePath = path.join(handoffRoot, "teamlead-state.json");
  const loadState = () => {
    if (!fileExists(statePath)) {
      return {
        lastRequestedStageId: null,
        handoffHashes: {},
      };
    }
    try {
      return JSON.parse(readText(statePath));
    } catch {
      return { lastRequestedStageId: null, handoffHashes: {} };
    }
  };

  const saveState = (next) => {
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    fs.writeFileSync(statePath, JSON.stringify(next, null, 2), "utf8");
  };

  const getHandoffFingerprint = (stageId) => {
    const p = handoffPaths[stageId];
    if (!p || !fileExists(p)) return "";
    try {
      const stat = fs.statSync(p);
      const hash = sha256(readText(p));
      return `${stat.mtimeMs}|${hash}`;
    } catch {
      return "";
    }
  };

  const state = loadState();
  let lastRequestedStageId = state.lastRequestedStageId || null;
  let handoffHashes = state.handoffHashes || {};

  // Recover from stale persisted state when pipeline stage ids change.
  if (lastRequestedStageId && !stageById[lastRequestedStageId]) {
    lastRequestedStageId = null;
    state.lastRequestedStageId = null;
    state.handoffHashes = {};
    handoffHashes = {};
  }

  const qaStageIdExists = Boolean(qaStageId);
  const securityStageIdExists = Boolean(securityStageId);

  const prevStageIdOf = (stageId) => {
    const idx = stageOrderIds.indexOf(stageId);
    if (idx <= 0) return null;
    return stageOrderIds[idx - 1];
  };

  const initialStageToRequest = () => {
    if (!firstStageId) return "DONE";

    // If QA exists and is NOT_READY, restart from the first stage.
    if (qaStageIdExists && qaHandoff && !qa.ready) return firstStageId;

    // Find first missing handoff in pipeline order.
    for (const stageId of stageOrderIds) {
      const content = handoffs[stageId] || "";
      if (!content.trim()) {
        return stageId;
      }
    }

    // If we reached here, all handoffs exist. Enforce gating.
    if (qaStageIdExists && !qa.ready) return firstStageId;
    if (securityStageIdExists && !security.ready) return securityStageId || firstStageId;
    return "DONE";
  };

  const transitionAfterCompletion = (completedStageId) => {
    if (!completedStageId) return initialStageToRequest();

    if (qaStageIdExists && completedStageId === qaStageId) {
      return qa.ready ? (securityStageIdExists ? securityStageId : "DONE") : firstStageId;
    }

    if (securityStageIdExists && completedStageId === securityStageId) {
      return qa.ready && security.ready ? "DONE" : firstStageId;
    }

    const idx = stageOrderIds.indexOf(completedStageId);
    if (idx >= 0 && idx + 1 < stageOrderIds.length) {
      return stageOrderIds[idx + 1];
    }
    return "DONE";
  };

  // If we previously requested a stage and its handoff content changed, treat it as completed.
  let stageToRequestId = null;
  if (lastRequestedStageId) {
    const currentHash = getHandoffFingerprint(lastRequestedStageId);
    const prevHash = handoffHashes[lastRequestedStageId] || "";

    if (currentHash !== prevHash) {
      // Worker updated its handoff; transition.
      const completedStageId = lastRequestedStageId;

      if (prevHash === "") {
        // Defensive: we don't know what we asked previously (missing/old state format). Request again.
        stageToRequestId = completedStageId;
      } else if (currentHash === "" && prevHash !== "") {
        // Defensive: if handoff disappeared, don't advance.
        stageToRequestId = completedStageId;
      } else {
        lastRequestedStageId = null;
        state.lastRequestedStageId = null;
        stageToRequestId = transitionAfterCompletion(completedStageId);
      }
    } else {
      // Worker hasn't updated yet; keep prompting the same stage.
      stageToRequestId = state.lastRequestedStageId;
    }
  }

  if (!stageToRequestId) {
    stageToRequestId = initialStageToRequest();
  }

  if (stageToRequestId === "DONE") {
    state.lastRequestedStageId = null;
    saveState(state);
    process.stdout.write("NEXT_STAGE: DONE\n");
    return;
  }

  const nextStage = stageById[stageToRequestId];
  if (!nextStage) {
    // Pipeline changed since state was written; recompute from scratch.
    state.lastRequestedStageId = null;
    state.handoffHashes = {};
    saveState(state);
    stageToRequestId = initialStageToRequest();
    if (stageToRequestId === "DONE") {
      process.stdout.write("NEXT_STAGE: DONE\n");
      return;
    }
  }

  const roleInstructions = readRoleInstructions(repoRoot, nextStage.role);

  // Include the most relevant “prior context” for this stage.
  const prevStageId = prevStageIdOf(stageToRequestId);
  let prevHandoff = "";
  if (prevStageId) {
    prevHandoff = ensureOutputText(handoffs[prevStageId]);
  } else {
    // First stage: include QA/security failure info if present (helps rerun loop).
    const parts = [];
    if (qaStageIdExists && qaHandoff) parts.push(ensureOutputText(qaHandoff));
    if (securityStageIdExists && securityHandoff) parts.push(ensureOutputText(securityHandoff));
    prevHandoff = parts.join("\n\n---\n\n");
  }

  // Ensure the handoffDir exists (workers will write into it).
  fs.mkdirSync(handoffDir, { recursive: true });

  const handoffPath = handoffPaths[stageToRequestId];
  const prompt = cursorAgentPrompt({
    roleInstructions,
    task,
    prevHandoff,
    stage: nextStage,
    handoffPath,
    editScope,
  });

  // Update state so the next invocation can detect completion.
  state.lastRequestedStageId = stageToRequestId;
  state.handoffHashes = handoffHashes;
  state.handoffHashes[stageToRequestId] = getHandoffFingerprint(stageToRequestId);
  saveState(state);

  const output = [
    `NEXT_STAGE: ${stageToRequestId}`,
    `NEXT_AGENT_ROLE: ${nextStage.role}`,
    `HANDOFF_PATH: ${handoffPath}`,
    `PROMPT_FOR_AGENT:`,
    prompt,
  ].join("\n");

  process.stdout.write(output + "\n");
}

main();

