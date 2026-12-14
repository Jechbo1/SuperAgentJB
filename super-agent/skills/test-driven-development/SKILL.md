# Test-Driven Development

**Description:** Use a disciplined RED -> GREEN -> REFACTOR cycle when the user has authorized test or remediation changes.

## Trigger

When writing or correcting tests as part of explicitly authorized implementation work.

## Inputs

Approved behavior change, acceptance criteria, existing test conventions, and available test commands.

## Workflow

1. Inspect test patterns and choose the narrowest relevant test layer.
2. Write a focused test for observable behavior and run it to confirm it fails for the expected reason (RED).
3. Make the smallest implementation change and run the test to confirm it passes (GREEN).
4. Refactor only when it improves clarity without changing behavior; rerun relevant tests (REFACTOR).
5. Include meaningful failure and boundary cases where relevant.
6. Report commands and observed results; never claim an unrun test passed.

## Output

Focused tests, minimal implementation changes when authorized, and a concise verification record.

## Verification

The test would fail if the requested behavior regressed. Do not use this skill to exceed the approved scope.
