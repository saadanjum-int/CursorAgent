---
description: "TypeScript hooks extending common rules"
globs: ["**/*.ts", "**/*.tsx", "**/*.js", "**/*.jsx"]
alwaysApply: false
---

# TypeScript/JavaScript Hooks

> This file extends the common hooks rule with TypeScript/JavaScript specific content.

## PostToolUse Hooks (conceptual)

- Configure auto-format for JS/TS after edits (e.g., Prettier)
- Configure TypeScript type checking after edits (e.g., `tsc --noEmit`)
- Configure `console.log` warnings in edited files

## Stop Hooks (conceptual)

- Perform a final `console.log` audit on modified files before session ends

