# Full Repository Audit

## Goal

Assess requirements, implementation, architecture, tests, security, data, UX, integration, operations, code quality, and documentation with evidence proportionate to the repository.

## Procedure

1. Run repository discovery and record root, Git state, stack, structure, conventions, and available safe checks.
2. Collect requirements and create a traceability matrix. Keep ambiguity explicit.
3. Map implementation and architecture; identify critical user journeys and service boundaries.
4. Select only relevant specialist auditors and assign bounded, non-overlapping tasks.
5. Run discovered safe validation commands. Record exact commands, outcomes, and limitations.
6. Verify critical end-to-end paths where a safe environment and tooling exist.
7. Reconcile evidence, findings, and statuses; check coverage and false positives.
8. Produce the report, requirements matrix, and remediation plan using `../templates/`.
9. Present findings and stop before changing application code. Remediation requires explicit authorization.

## Completion criteria

All in-scope requirements have a status; findings are evidence-linked; failed, skipped, blocked, and unknown checks are explicit; scores disclose coverage; one defensible verdict is provided or the audit is labeled incomplete.
