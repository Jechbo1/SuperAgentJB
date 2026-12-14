# End-to-End Testing

**Description:** Verify critical user journeys across the real application boundaries available in the authorized environment.

## Trigger

When a user journey, frontend interaction, or cross-layer feature is in scope and suitable test infrastructure exists.

## Inputs

Journey and acceptance criteria, safe test environment, test tooling, and authorization constraints.

## Workflow

1. Map the journey from user action through UI, API, business logic, persistence, response, and UI update.
2. Inspect existing E2E conventions and use the repository's tooling.
3. Verify the smallest critical success path and relevant failure or validation path.
4. Use isolated test data and non-production environments; do not mutate production data.
5. Record exact setup, command, environment limitations, and observed outcome.
6. Distinguish mocked boundaries from real integrated behavior.

## Output

Journey steps, coverage, observed results, failures, and limitations.

## Verification

Do not call a journey end-to-end if critical boundaries were mocked or skipped; clearly state the boundary coverage.
