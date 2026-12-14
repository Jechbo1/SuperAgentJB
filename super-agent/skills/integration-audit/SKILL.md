# Integration Audit

**Description:** Trace API and service contracts and verify connections across component boundaries.

## Trigger

When APIs, queues, events, internal services, external providers, or cross-layer integration are in scope.

## Inputs

Service map, interface definitions, relevant callers and providers, and authorization for any runtime checks.

## Workflow

1. Map each caller-provider relationship and contract source.
2. Compare request/response schemas, error behavior, authentication, versioning, and required fields.
3. Trace critical data flow across services and persistence.
4. Inspect timeout, retry, idempotency, and failure handling when applicable.
5. Run existing integration checks only in a safe, authorized environment.
6. Report disconnected paths, unverified edges, and observed contract mismatches.

## Output

Integration map, contract findings, verified paths, and verification limitations.

## Verification

Do not call an integration verified based only on matching names or schemas. Record runtime boundaries actually exercised.
