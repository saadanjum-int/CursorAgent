# Manual Cursor UI Ralph-loop (New Project)

This describes how to run the workflow in a new project using:
- **worktrees + agent runs in Cursor UI**
- **file handoffs outside the git worktrees**

## Why “outside worktrees” matters
Cursor worktrees isolate file changes. If frontend writes `handoff/frontend.md` inside its worktree, backend in another worktree may not see the new file.

So always use a shared folder outside the repository (or at least outside the worktrees), for example:
- `/tmp/cursor-workforce/<session>/handoff/`

## 1) Shared handoff folder
Choose a session id, for example: `ecommerce-001`.

In a terminal:
```bash
mkdir -p /tmp/cursor-workforce/ecommerce-001/handoff
```

## 2) Start worker agents (each in its own worktree)
In Cursor:
1. Open the Agent panel (**Ctrl+I** / **Cmd+I**)
2. Start 4 separate agent runs using your roles:
   - `/ecom-frontend-engineer`
   - `/ecom-backend-engineer`
   - `/ecom-qa-engineer`
   - `/ecom-security-engineer`
3. For each run, ensure it uses a **worktree** (Cursor will isolate the edits).

## 2b) Optional: use the Team Lead agent for prompting
If you want the prompts (handoff paths + required headings order) generated for you:
1. In a separate chat, run `/workforce-team-lead`
2. Provide `TASK` and the same `SESSION_ID`
3. Optionally set `PIPELINE` and `EDIT_SCOPE` if your app is not under `web/**`
4. Copy/paste the `PROMPT_FOR_AGENT:` output into the matching worker agent run
5. Re-run `/workforce-team-lead` after each worker writes its handoff file, until it outputs `NEXT_STAGE: DONE`

## 3) Run the stages with “handoff chaining”
Use these handoff file paths:
- `frontend.md` at: `/tmp/cursor-workforce/<session>/handoff/frontend.md`
- `backend.md` at: `/tmp/cursor-workforce/<session>/handoff/backend.md`
- `qa.md` at: `/tmp/cursor-workforce/<session>/handoff/qa.md`
- `security.md` at: `/tmp/cursor-workforce/<session>/handoff/security.md`

### Frontend worker (writes first)
- Write `frontend.md`
- Backend worker reads `frontend.md`

### Backend worker (waits then writes)
- Wait until `frontend.md` exists and is non-empty
- Read it and implement only backend/API changes
- Write `backend.md`

### QA worker (writes READY/NOT_READY)
- Wait until `backend.md` exists
- Run build verification in the `web/` app
- Write `qa.md`
- Set `OVERALL_STATUS` to exactly one line:
  - `OVERALL: READY`
  - or `OVERALL: NOT_READY`

### Frontend + Backend “fix until READY”
When `qa.md` is `NOT_READY`, run frontend/backend again (same agents) but include the latest `qa.md` error notes in the prompt as the source of truth.

Stop when:
- `qa.md` has `OVERALL: READY`

## 4) Optional: loop it (keep fixing automatically)
Automatic looping requires workers to “watch” the shared `qa.md` and only stop when READY. In Cursor UI, it’s usually easiest to:
- re-run frontend/backend agents when QA says NOT_READY
- keep iterating until READY

If you want true continuous auto-loop behavior, we can adjust the workflow to use:
- a terminal watcher script
- or an agent orchestration platform (outside Cursor)

