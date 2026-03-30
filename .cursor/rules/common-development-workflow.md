---
description: "Development workflow: plan, implement, QA, security, git"
alwaysApply: true
---

# Development Workflow

## Feature Implementation Workflow

Use this end-to-end pipeline before committing code:

1. **Plan First**
   - Main orchestrator creates a short plan and defines interface contracts:
     - endpoint paths
     - request/response payload shapes
     - error format / status codes
     - shared TypeScript DTOs/types (if applicable)
   - Identify dependencies and risks
   - Break work into phases: UI, API/backend, tests, security

2. **Parallel Implementation**
   - `frontend-engineer` implements UI/client flows against the contract
   - `backend-engineer` implements endpoints/services/persistence against the contract

3. **QA / Verification**
   - `qa-engineer` adds/updates unit + integration tests and (when needed) Playwright E2E tests
   - Ensure the suite passes and coverage goals are met

4. **Security Review**
   - `security-engineer` verifies secret handling + injection defenses + authz/authn + safe error messages

5. **Commit & Push**
   - Follow the git workflow rule for commit message format and PR process

