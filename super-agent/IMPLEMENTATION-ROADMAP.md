# Super Agent Implementation Roadmap

## Product direction

Build a transparent repository-evidence dashboard, not a universal quality score. Every result must distinguish file-path discovery from content inspection and executed verification. A result should identify the repository commit, the check performed, its status, concrete evidence, limitations, and a next step where appropriate.

The dashboard remains read-only. It must not execute code from a repository or apply fixes automatically. Public-repository data access, API limits, and any information sent to an external analysis service must be disclosed.

## Research references

The design draws on public patterns from these active projects; no source code is copied:

- [OpenSSF Scorecard](https://github.com/ossf/scorecard) — independent checks with reasons, details, documentation links, commit and scanner metadata; inconclusive checks are not treated as passing or failing. About 5.9k stars at research time.
- [OSV-Scanner](https://github.com/google/osv-scanner) — supported lockfile/SBOM parsing, advisory matching, explicit limitations, and documented data flows. About 11.8k stars.
- [Trivy](https://github.com/aquasecurity/trivy) — separates scan targets from scanner types and supports distinct result formats. About 40.2k stars.
- [Renovate](https://github.com/renovatebot/renovate) — dependency recommendations include version and update context; changes are proposed rather than silently applied. About 23.5k stars.
- [Super-Linter](https://github.com/super-linter/super-linter) — composes existing language-specific analyzers and runs them as automated checks. About 10.7k stars.

Star counts are approximate GitHub search results from 2026-12-14 and are context, not a quality ranking.

## Phases

### Phase 0 — Honest repository inventory

**Status:** Implemented locally; not yet committed or deployed.

- Report seven explicit file-path signals with exact GitHub links.
- Label absent paths as suggestions, not confirmed defects.
- Do not infer repository quality, test success, requirements coverage, or security posture from file presence.
- Replace the opaque project score with a clearly scoped path-signal count.
- Test file-pattern detection to prevent documentation from being misclassified as executable tests.

**Acceptance:** Each path check has an explicit found/not-found result and evidence; uninspected content is labelled not assessed; unit tests cover both matches and false positives.

### Phase 1 — Bounded content and CI evidence

**Status:** Implemented and verified locally; not yet committed or deployed.

- For a root `package.json`, fetch only that public file with a strict size limit; report whether it is valid JSON and whether an `npm test` script is declared. Never execute the script.
- For GitHub Actions repositories, identify the latest commit on the audited default branch and query workflow runs for that exact commit.
- Report completed success, failure, in-progress, and unknown/no-run states distinctly, with links to the run and its commit.
- Treat API rate limits, unsupported repository layouts, missing permissions, and absent runs as explicit unknown/not-assessed states, not as success.
- Keep path-presence coverage separate from content and execution results.

**Acceptance:** A successful file parse is not described as passing tests; a workflow file is not described as a successful run; repository tree, manifest, and Actions results are pinned to one audited commit; optional API failures remain visible in the report. Unit tests cover parsing, size limits, workflow states, and commit-pinned requests.

### Phase 2 — Dependency vulnerability findings

**Status:** Implemented and verified locally; not yet committed or deployed.

- The first supported formats are root npm `package-lock.json` and `npm-shrinkwrap.json`, lockfile versions 1–3; shrinkwrap takes precedence when both exist.
- The optional check is unchecked by default. When selected, query exact resolved package name/version pairs through the OSV batch API; do not infer resolved versions from manifests.
- Bound inspection to 1 MB per lockfile, 500 distinct package/version pairs, and 100 unique advisory-detail requests; keep unsupported, unresolved, paginated, and failed API results explicitly unknown.
- Show advisory IDs, matched package/version, severity and fixed versions when supplied by OSV, and links to both the advisory and audited lockfile.
- Disclose that OSV queries contain only npm package names and exact versions, and follow-up requests retrieve public advisory IDs; do not send repository URLs or source code, and note normal connection metadata.
- Do not install dependencies, execute repository code, or apply upgrades.

**Acceptance:** Findings cite the lockfile and advisory; unsupported formats and incomplete dependency resolution are explicit; tests include vulnerable, unaffected, unsupported, malformed, oversized, and opt-out inputs.

### Phase 3 — Portable audit results

**Status:** Planned.

- Normalize check records with stable IDs, statuses, evidence links, reasons, scanner version, timestamp, repository URL, and commit SHA.
- Add exportable JSON first; consider SARIF after the finding model is stable.
- Make audit history distinguish runs by commit, not only repository name; preserve older browser history as legacy data.
- Add browser-level tests for a successful scan, error/unknown states, and evidence links.

**Acceptance:** An exported result can be interpreted without the dashboard, maps to one repository commit and scanner version, and does not upgrade unknown checks into successful results.

### Phase 4 — Broader repository analysis

**Status:** Planned; scope depends on user priorities.

- Add other ecosystems only with explicit format support, tests, and documented limitations.
- Use specialist analyzers for language-specific quality/security checks rather than inventing generic heuristics.
- Consider requirements tracing, richer architecture checks, and trend comparison only when evidence sources and result semantics are defined.
- Keep roadmap cards clearly marked as planned until each capability is implemented and verified.

## Implementation sequence

1. Review and integrate the verified Phase 0–2 changes.
2. Implement portable JSON export and commit-aware audit history.
3. Keep other ecosystems and broad quality claims out of scope until their data flows and evidence semantics are reviewed.
