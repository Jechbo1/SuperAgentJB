# Super Agent Audit Dashboard

A static English-language repository audit dashboard built with semantic HTML, CSS, and vanilla JavaScript.

## Run locally

Open `index.html` in a browser or serve the repository root locally. There is no build step or application backend. An internet connection is required to query the public GitHub API.

## Audit behavior

- The repository field accepts `owner/repository` or a public GitHub URL.
- The dashboard reads repository metadata and the recursive file tree through the GitHub API.
- Seven path checks report whether selected file patterns exist; missing paths are suggestions, not confirmed defects.
- If present, the root `package.json` is fetched only when it is at most 64 KiB. The dashboard checks JSON syntax and whether `scripts.test` is declared; it never runs the script.
- If Actions workflows are found, the dashboard checks available workflow runs for the exact commit on the default branch. Success, failure, in-progress, and unknown states are distinct.
- The optional npm dependency check is unchecked by default. When selected, the dashboard reads only a root `npm-shrinkwrap.json` (preferred by npm) or `package-lock.json`, lockfile versions 1–3, up to 1 MB and 500 distinct resolved package versions. OSV queries contain only the npm package name and exact version; follow-up requests retrieve at most 100 unique public advisory records. OSV.dev also receives normal connection metadata, but no source code or repository URL is sent. Findings link to OSV advisories and show severity/fixed versions when available. No packages are installed and no code is executed.
- Other lockfile formats, nested npm lockfiles, source contents, requirements, test execution, secret scanning, and overall security posture are not assessed. Oversized, unsupported, or incomplete results remain unknown and are never treated as clean.
- The latest 10 compact audit summaries are stored in browser `localStorage`; full check details are available for the current audit and as JSON export.

## Files

- `index.html` — accessible dashboard structure.
- `styles.css` — dark theme and responsive layout.
- `app.js` — renders audit checks, evidence links, suggestions, and local history.
- `audit-engine.js` — fetches public GitHub evidence and builds the report.
