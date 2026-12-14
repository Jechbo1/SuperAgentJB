# Database Audit

**Description:** Assess schema, migrations, integrity, transaction behavior, and query risks without changing production data.

## Trigger

When database design, data integrity, migrations, or persistence behavior is in scope.

## Inputs

Schema and migration sources, relevant application paths, engine details, and safe test environment constraints.

## Workflow

1. Identify database engines, schemas, migration tools, and data-access layers.
2. Trace important entities, relations, and constraints to application usage.
3. Inspect indexes, validation, transaction boundaries, migration reversibility, and consistency handling.
4. Support performance claims with measurements or explain plans; label static concerns as hypotheses.
5. Inspect backup and recovery assumptions without claiming operational verification from configuration alone.
6. Avoid production connections and destructive migration operations.

## Output

Integrity and performance findings with evidence, impact, status, and safe verification criteria.

## Verification

Do not report data loss or performance issues without supporting evidence. Redact sensitive records and values.
