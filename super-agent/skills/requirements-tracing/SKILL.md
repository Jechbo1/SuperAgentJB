# Requirements Tracing

**Description:** Convert discovered product requirements into testable statements linked to implementation and verification evidence.

## Trigger

When feature completeness, acceptance criteria, or product-to-code traceability is in scope.

## Inputs

Requirement sources, repository map, and selected feature scope.

## Workflow

1. Collect functional and non-functional requirements from specifications, stories, issues, contracts, and documentation.
2. Assign stable IDs and retain source references.
3. Write each requirement as a distinct, testable statement with acceptance criteria where available.
4. Record roles, business rules, integrations, data, performance, security, and deployment constraints.
5. Link requirement IDs to candidate implementation, tests, and integration boundaries.
6. Record conflicts and ambiguity without inventing a resolution.
7. Apply the status vocabulary in `../../MASTER.md`; keep evidence gaps UNKNOWN or BLOCKED.

## Output

A requirements matrix, ambiguity list, source inventory, and unverified acceptance criteria.

## Verification

Each requirement has a source or is explicitly labeled as user-provided; each status is supported by cited evidence.
