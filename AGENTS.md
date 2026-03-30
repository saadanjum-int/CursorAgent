# Carforcefrontpage — Multi-Agent Workforce Instructions

This workspace is set up to use multiple Cursor “agents” as specialized teammates.

## Team Roles (Cursor agents)
- `frontend-engineer`: UI/components + TypeScript/React conventions
- `backend-engineer`: APIs + business logic + persistence
- `qa-engineer`: tests (unit/integration/E2E) + TDD discipline
- `security-engineer`: security review + secret-handling checks

## Default Workflow (recommended)
1. Main orchestrator (you / your primary Cursor chat) creates a short plan and defines interface contracts (requests/responses, shared DTOs/types).
2. Run `frontend-engineer` and `backend-engineer` in parallel to implement their halves against the same contracts.
3. `qa-engineer` verifies everything: update/add tests and make sure the full suite passes.
4. `security-engineer` performs the security checklist before you commit.
5. Integrate and finalize using the git workflow guidance.

## How to execute
- In Cursor, open the agent picker/panel and start separate runs for the relevant agent.
- When delegating, always include the interface contract details (endpoint paths, payload shapes, and expected errors) so frontend/backend don’t drift.

