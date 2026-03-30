# Cursor Workforce (Ralph Loop)

This folder contains a “team lead” orchestrator that runs a Ralph-loop style pipeline using `git worktree` isolation.

The pipeline is:
`frontend-engineer -> backend-engineer -> qa-engineer -> security-engineer`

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

