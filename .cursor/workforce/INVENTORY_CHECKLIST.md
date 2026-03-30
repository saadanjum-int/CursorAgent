# New Project Workforce Inventory (Cursor Ralph-loop)

This checklist tells you exactly what files you need to copy into a *new* project so the multi-agent workforce works.

It covers two levels:
1. **Minimum** (UI workflow works immediately)
2. **Full guardrails** (rules + hooks for stronger consistency)

## Minimum (required for the workflow)

Add these files/folders to your new repo:

1. `AGENTS.md` (repo root)
   - Team roles + high-level workflow expectations
2. `.cursor/agents/`
   - `*.md` role files (frontend/backend/qa/security, or your own set)
   - Each role file explains:
     - scope: what files it can modify
     - outputs: required handoff headings/tags
3. `.cursor/workforce/`
   - `README.md`
   - `pipelines/` (at least one pipeline JSON)
   - (optional but recommended) `ralph-loop-runner.mjs` if you want terminal orchestration
4. `.cursor/workforce/pipelines/*.json`
   - A pipeline config that defines stage order and stage instructions

## Full guardrails (optional but recommended)

On top of the minimum set, also add:

1. `.cursor/rules/`
   - project rules the agent should always follow
2. `.cursor/hooks.json` + `.cursor/hooks/*.js`
   - hook guardrails (secret detection, formatting/typecheck triggers, etc.)
3. `.cursor/settings.json` (if you want)
   - enable Cursor Team Kit, etc.

## Shared handoff folder (critical for worktrees)

Because Cursor worktrees isolate edits, handoff files must be written to a location that all stages can read.

Recommended location:
- `/tmp/cursor-workforce/<session>/handoff/`

If you use worktrees, avoid writing handoff files inside the worktree path.

## Suggested directory structure in a new project

```text
.
├─ AGENTS.md
└─ .cursor/
   ├─ agents/
   │  ├─ <role>.md
   ├─ rules/              (optional full guardrails)
   ├─ hooks.json         (optional full guardrails)
   ├─ hooks/             (optional full guardrails)
   └─ workforce/
      ├─ README.md
      ├─ ralph-loop-runner.mjs  (optional)
      └─ pipelines/
         └─ <pipeline>.json
```

