# Architecture Analysis

**Description:** Map actual architecture and evaluate dependencies, boundaries, and evidence-backed structural risks.

## Trigger

When architecture, dependency flow, maintainability boundaries, or system structure is in scope.

## Inputs

Repository map, selected system area, and relevant requirements or runtime context.

## Workflow

1. Identify entry points, deployable units, layers, modules, services, data stores, and external dependencies.
2. Trace important flows and dependency direction from source and configuration.
3. Check for cycles, duplicated responsibilities, mismatched boundaries, and high-coupling hotspots.
4. Assess scalability and resilience only with evidence; distinguish present defects from conditional future risks.
5. Mark dynamic or runtime-only relationships that static inspection cannot establish.

## Output

Architecture map, dependency observations, evidence-backed risks, and recommended validation.

## Verification

Every relationship cites a source. Label inferred edges and do not claim runtime proof without runtime evidence.
