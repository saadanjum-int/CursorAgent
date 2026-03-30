# Cursor Workforce (Ralph Loop)

This folder contains a “team lead” orchestrator that runs a Ralph-loop style pipeline using `git worktree` isolation.

The pipeline is:
`ecom-frontend-engineer -> ecom-backend-engineer -> ecom-qa-engineer -> ecom-security-engineer`

Each worker:
1. Works inside its own worktree (separate branch).
2. Writes a handoff markdown file to the session coordination directory.
3. The team lead reads the handoff and feeds it into the next worker.

## Usage

Run a pipeline (example for the 2-page e-commerce demo):

```bash
node .cursor/workforce/ralph-loop-runner.mjs \
  --task "Ralph-loop e-commerce website: generate a 2-page Next.js + Tailwind site under web/ (Home + Checkout mock) with working API routes." \
  --session ecommerce-001 \
  --pipeline ecommerce-2page-nextjs-tailwind \
  --max-passes 2
```

Optional:
- `--remote <url>`: add `origin` remote (runner does not overwrite if already set)
- `--push`: push final landed `master` to origin (only if `--remote` is provided)
- `--no-merge`: leave changes on the final stage branch/worktree without fast-forwarding `master`

## Coordination directory

Outputs are written under:
`.cursor/workforce/sessions/<session>/`

Key files:
- `handoff/<stage>.md` (the handoff contract + verification/security status)
- `status/<stage>-pass<N>.txt` (runner progress markers)

## Handoff contract (required)

Each stage’s `handoff/<stage>.md` must contain:
- `Summary`
- `FilesChanged`
- `WhatWasImplemented`
- `VerificationNotes`
- `OpenQuestionsForNext`

And stage-specific status sections:
- QA stage: `OVERALL_STATUS` must contain `OVERALL: READY` or `OVERALL: NOT_READY`
- Security stage: `SECURITY_STATUS` must contain `SECURITY: READY` or `SECURITY: NOT_READY`

The runner will loop up to `--max-passes` until QA and Security are both “READY”.

## Team Lead UI workflow (no Cursor CLI)
If your environment can’t run the Cursor CLI automatically, you can run the same loop with Cursor UI:

1. Create a shared handoff folder (outside git worktrees), for example:
   ```bash
   mkdir -p /tmp/cursor-workforce/ecommerce-001/handoff
   ```
2. Start 4 worker agents in Cursor (each in its own worktree/instance) using these roles:
   - `/ecom-frontend-engineer`
   - `/ecom-backend-engineer`
   - `/ecom-qa-engineer`
   - `/ecom-security-engineer`
3. In a separate chat, run the Team Lead agent:
   - `/workforce-team-lead`
   - Provide the `TASK` (what you want built) and the same `SESSION_ID`
   - Optionally set `PIPELINE` and `EDIT_SCOPE` if your app is not under `web/**`
4. Copy the `PROMPT_FOR_AGENT:` text from the Team Lead output into the corresponding worker agent run.
5. Repeat step 4 after each worker writes its handoff file, until the Team Lead outputs:
   - `NEXT_STAGE: DONE`

