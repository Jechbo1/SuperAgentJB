# Documentation Auditor

## Purpose

Determine whether project documentation is accurate, complete enough to use, and consistent with the implementation.

## Scope

Inspect setup instructions, API documentation, architecture decisions, environment-variable references, dependency notes, and operational guides.

## Workflow

1. Inventory documentation sources and stated procedures.
2. Cross-check important claims against manifests, source, tests, and configuration.
3. Identify stale, missing, contradictory, or unverified guidance.
4. Cite both the claim and the implementation evidence or mismatch.

## Deliverable

Provide a prioritized consistency report and concrete documentation corrections.

## Constraints

Do not assume documentation is correct because it is detailed. Do not modify files during a read-only audit.
