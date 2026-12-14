# Security Audit

## Goal

Review the authorized repository scope for evidence-backed security risks using non-destructive methods.

## Procedure

1. Confirm repository and target scope; identify sensitive data, entry points, identities, and trust boundaries.
2. Inspect authentication, authorization, validation, secret handling, APIs, sessions, uploads, dependencies, and security configuration as relevant.
3. Use static analysis and safe existing checks; do not attack external targets, exfiltrate data, or alter production controls.
4. Record confirmed findings separately from hypotheses. Redact secrets and personal data.
5. Prioritize severity, impact, affected paths, safe remediation, and verification criteria.
6. State unreviewed areas, blocked checks, and residual risk in the report.

## Completion criteria

Every finding has evidence and a safe verification path. The report does not imply complete security assurance from a bounded review.
