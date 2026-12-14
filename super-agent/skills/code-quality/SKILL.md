# Code Quality

**Description:** Identify meaningful maintainability and complexity risks while avoiding style-only findings and speculative refactoring.

## Trigger

When maintainability, technical debt, complexity, or code quality is in scope.

## Inputs

Relevant source paths, project conventions, and available lint or analysis configuration.

## Workflow

1. Establish repository conventions and inspect existing quality checks.
2. Confirm complexity, duplication, dead code, unnecessary abstraction, oversized modules, or dependency concerns in context.
3. Explain concrete impact on reliability, change cost, or comprehension.
4. Separate defects from optional improvements and suggest the smallest useful change.
5. Run existing safe lint or analysis commands only when in scope.

## Output

Prioritized, evidence-backed findings and actionable recommendations.

## Verification

Do not report style preference as a defect. Do not recommend a new dependency without a concrete benefit.
