---
description: "Security: mandatory checks + secret handling + secure response protocol"
alwaysApply: true
---

# Security Guidelines

## Mandatory Security Checks

Before ANY commit:
- [ ] No hardcoded secrets (API keys, passwords, tokens)
- [ ] All user inputs validated
- [ ] Injection prevention (e.g., SQL injection via parameterized queries)
- [ ] XSS prevention (sanitized HTML / safe rendering)
- [ ] CSRF protection enabled where relevant
- [ ] Authentication/authorization verified
- [ ] Rate limiting on all endpoints that require it
- [ ] Error messages don't leak sensitive data

## Secret Management

- NEVER hardcode secrets in source code
- ALWAYS use environment variables or a secret manager
- Validate that required secrets are present at startup
- Rotate any secrets that may have been exposed

## Security Response Protocol

If a security issue is found:
1. STOP immediately
2. Use `security-engineer` as the dedicated security reviewer
3. Fix CRITICAL issues before continuing
4. Rotate any exposed secrets
5. Review the codebase for similar issues

