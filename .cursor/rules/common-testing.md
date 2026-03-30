---
description: "Testing requirements: 80% coverage, TDD discipline, test types"
alwaysApply: true
---

# Testing Requirements

## Minimum Test Coverage: 80%

Test Types (ALL required for the project’s critical paths):
1. **Unit Tests** - Individual functions, utilities, components
2. **Integration Tests** - API endpoints, database operations (or persistence boundary)
3. **E2E Tests** - Critical user flows (use the chosen framework; for TS projects, Playwright is preferred)

## Test-Driven Development (TDD) Discipline

MANDATORY workflow (when adding new behavior or fixing a bug):
1. Write test first (RED) and confirm it fails
2. Implement minimal code (GREEN) so the test passes
3. Refactor (IMPROVE) while keeping tests green
4. Verify coverage (80%+)

## Troubleshooting Test Failures

When tests fail:
1. Use `qa-engineer` to triage test isolation/mocks
2. Verify mocks/stubs match real behavior
3. Fix implementation (not tests) unless tests are incorrect

