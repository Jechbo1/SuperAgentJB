# Implementation Verification

**Description:** Trace required behavior through real code and distinguish complete functionality from stubs, mocks, or disconnected components.

## Trigger

When an implementation claim or feature-completeness question is in scope.

## Inputs

Requirement IDs, likely implementation paths, available tests, and verification constraints.

## Workflow

1. Follow each requirement through entry points, handlers, services, APIs, persistence, and output.
2. Confirm that components and services are actually invoked and connected.
3. Inspect relevant validation, error handling, loading, empty, and success states.
4. Identify placeholders, mocks in production paths, TODO markers, hardcoded behavior, dead code, and incomplete operations only in context.
5. Run existing safe, relevant checks when authorized and record exact results.
6. Assign a status using `../../MASTER.md` and identify missing evidence.

## Output

Requirement-linked implementation findings with paths, line references, status, impact, and verification gaps.

## Verification

Do not call code implemented based on file existence or names. A verified status requires appropriate observed evidence.
