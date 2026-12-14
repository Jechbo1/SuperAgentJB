# Security Audit

**Description:** Perform an authorized, evidence-based, non-destructive review of repository security controls and risks.

## Trigger

When security posture, access control, secret handling, or security-relevant implementation is explicitly in scope.

## Inputs

Authorized repository and environment scope, security requirements, and permitted static or safe validation tools.

## Workflow

1. Map trust boundaries, identities, entry points, sensitive data, and security-relevant configuration.
2. Inspect authentication, authorization, input validation, sessions, APIs, uploads, dependencies, and secret handling.
3. Use static, read-only analysis by default. Do not test real external systems or perform destructive actions.
4. Record confirmed evidence separately from hypotheses and unverified exposure.
5. Redact secrets and personal data from every report.
6. Assign severity and include impact, safe remediation, and verification criteria.

## Output

Prioritized security findings, coverage, blocked checks, and residual risks.

## Verification

Stay within authorized scope and applicable safety rules. Do not provide or execute exploit workflows against third-party targets.
