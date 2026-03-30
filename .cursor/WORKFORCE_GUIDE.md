# Multi-Agent Workforce Guide (Cursor)

This guide helps you run a role-based multi-agent workflow (frontend/backend/QA/security) inside Cursor.

## 1) One-time setup: install rules + hooks

Your workspace already contains a minimal curated rules set so the workflow works immediately.

If you want the *full* Cursor rules/hook files from `everything-claude-code`, run:

```bash
node .cursor/install-everything-claude-code-cursor-workforce.mjs
```

Optional flags:
- `--no-hooks`: copy rules only
- `--skills`: also copy `.cursor/skills/**` from `everything-claude-code/.cursor/`

Note: the installer will not overwrite the “core curated” rules files we added for this workspace.

## 2) Recommended execution loop

### Phase A: Plan + define contracts (main orchestrator)
Create:
- API request/response shapes (shared TypeScript types or documented payload contracts)
- Error handling expectations (status codes + message format)
- Which routes/components are owned by frontend vs backend

### Phase B: Parallel implementation
Run:
- `frontend-engineer` to implement UI components and client-side flows against the contracts
- `backend-engineer` to implement endpoints/services/data access against the same contracts

### Phase C: QA + verification
Run:
- `qa-engineer` to add/adjust unit, integration, and Playwright E2E tests

### Phase D: Security review
Run:
- `security-engineer` to verify secret handling and apply the security checklist before commit

### Phase E: Integrate
Make sure:
- frontend and backend agree on payload shapes
- tests pass
- security checklist is clean

## 3) What “good delegation” looks like
- Give each agent ONE clear objective and ONE clear output (eg “implement endpoint + tests for X”, not “change the whole app”).
- Share the contract artifacts (DTOs/types/examples) up front.
- Ask QA/security to run after the implementation step, not during it (keeps agents focused).

## 4) Ralph-loop Team Lead (automatic worktrees + handoffs)

For a fully automated “team lead assigns tasks -> workers run -> team lead waits for handoff -> next worker runs” loop, use the Ralph-loop runner:

`node .cursor/workforce/ralph-loop-runner.mjs --task "..." --session <name> --pipeline ecommerce-2page-nextjs-tailwind --max-passes 2`

How it works:
- Stage workers run in isolated `git worktree`s (separate branches).
- Each worker writes a handoff file into `.cursor/workforce/sessions/<session>/handoff/<stage>.md`.
- The next stage’s prompt includes the previous stage handoff text.
- QA and Security gates control whether the runner starts another pass.


