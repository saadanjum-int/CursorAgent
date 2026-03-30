---
description: "Agent orchestration: parallel roles + split perspectives"
alwaysApply: true
---

# Agent Orchestration

## Available Agents

Use these Cursor agents as specialized teammates:

| Agent | Purpose | When to Use |
|-------|---------|-------------|
| `frontend-engineer` | UI/components + client flows | When building or changing the user interface |
| `backend-engineer` | APIs + business logic + persistence | When building or changing endpoints/services/data access |
| `qa-engineer` | Tests + verification (unit/integration/E2E) | After implementation steps (and during edge cases) |
| `security-engineer` | Security + secret-handling checks | Pre-commit (and for security-sensitive features) |

## Immediate Agent Usage
1. UI work -> `frontend-engineer`
2. API/service/data work -> `backend-engineer`
3. Tests + verification -> `qa-engineer`
4. Pre-commit security -> `security-engineer`

## Parallel Task Execution
ALWAYS use parallel task execution for independent operations:
1. `frontend-engineer` implements UI against the agreed contract
2. `backend-engineer` implements endpoints/services/data against the same contract

Keep code changes non-overlapping where possible; define shared artifacts (types/DTOs/payload shapes) up front to prevent drift.

## Multi-Perspective Analysis
For complex problems, split responsibilities (even if done sequentially) into:
- Client/UI perspective
- Backend/API perspective
- Verification/tests perspective
- Security perspective

