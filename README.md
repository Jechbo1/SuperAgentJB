# Super Agent JB

**Super Agent JB** is a read-only evidence dashboard for public GitHub repositories.

It reads repository metadata and file paths through the public GitHub API, checks for common documentation, project manifest, test, CI/CD, license, security-guidance and Git ignore paths, and stores compact audit summaries in browser local storage. For a root `package.json`, it checks JSON syntax and whether `npm test` is declared without running the script. When GitHub Actions workflows exist, it looks up runs for the exact commit audited. An optional, unchecked-by-default npm dependency check reads root `package-lock.json` or `npm-shrinkwrap.json` files (lockfile versions 1–3) and queries OSV.dev. If selected, OSV query requests contain only resolved npm package names and versions; follow-up requests retrieve public advisory IDs. OSV.dev also receives normal connection metadata, while source code and repository URLs are not sent. Missing paths are suggestions, not confirmed defects; unknown or unavailable results are never treated as passing. The dashboard does not run tests, scan source code or secrets, or determine production readiness.

The live static dashboard is available at: https://jechbo1.github.io/SuperAgentJB/

## Run the dashboard

Open `super-agent/dashboard/index.html` directly, or serve the repository from a static HTTP server:

```powershell
python -m http.server 8080
```

Then open `http://localhost:8080/super-agent/dashboard/`.

Enter an `owner/repository` name or public GitHub URL and select **Run Audit**. The dashboard uses the public GitHub API and does not access the local filesystem or private repositories.

## Validation

```text
npm test
npm run check
```

The tests cover GitHub repository input parsing, path evidence, bounded manifest and lockfile parsing, opt-in OSV data flow, and commit-specific workflow results.

## Structure

- `super-agent/dashboard/` — static dashboard and client-side audit engine
- `super-agent/MASTER.md` — system mission and audit rules
- `super-agent/ORCHESTRATOR.md` — audit orchestration workflow
- `super-agent/agents/` — auditor roles
- `super-agent/skills/` — reusable audit skills
- `super-agent/templates/` and `super-agent/workflows/` — reporting and workflow artifacts