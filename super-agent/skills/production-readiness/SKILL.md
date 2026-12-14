# Production Readiness

**Description:** Evaluate release and operational safeguards based on repository evidence and observed checks.

## Trigger

When deployment, CI/CD, runtime operations, or release readiness is in scope.

## Inputs

Build and deployment configuration, CI workflows, environment templates, operational documentation, and authorized environment access.

## Workflow

1. Map build, release, deployment, and runtime units.
2. Compare CI checks with documented release expectations.
3. Inspect configuration handling, health checks, logging, monitoring, backup, recovery, and rollback evidence.
4. Run safe build or validation checks discovered from project sources.
5. Distinguish configured safeguards from operationally tested safeguards.
6. Record blockers, assumptions, and external dependencies.

## Output

Production-readiness report with evidence, release blockers, and safe verification steps.

## Verification

Do not deploy or alter infrastructure. Never infer production readiness from a successful build alone.
