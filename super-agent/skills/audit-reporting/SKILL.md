# Audit Reporting

**Description:** Produce a clear, evidence-linked report that preserves uncertainty and separates findings from recommendations.

## Trigger

When consolidating audit evidence or generating a requirements, findings, or remediation report.

## Inputs

Agent reports, requirement matrix, executed-check evidence, scope, audit date, and known limitations.

## Workflow

1. Validate finding IDs, evidence references, statuses, and severity.
2. Deduplicate findings without losing distinct impacts or affected paths.
3. Resolve contradictions by checking evidence; retain unresolved disagreement explicitly.
4. State executed and skipped checks, evidence coverage, and score limitations.
5. Prioritize remediation by impact and dependency; do not change source code.
6. Use the templates in `../../templates/` and select exactly one permitted verdict only when evidence supports it.

## Output

Executive audit report, requirements matrix, and prioritized remediation plan, saved without overwriting prior reports.

## Verification

Every finding is traceable, all scores and weights are explained, secrets are redacted, and no test result is invented.
