# Super Agent Audit Dashboard

A static English-language repository audit dashboard built with semantic HTML, CSS, and vanilla JavaScript.

## Run locally

Open `index.html` in a browser or serve the repository root locally. There is no build step or application backend. An internet connection is required to query the public GitHub API.

## Demo behavior

- - The repository field accepts `owner/repository` or a public GitHub URL.
- The dashboard reads repository metadata and the recursive file tree through the GitHub API.
- Scores and findings are derived from detected repository signals, not a full security or production audit.
- The latest 10 audits are stored in browser `localStorage`.

## Files

- `index.html` — accessible dashboard structure and illustrative content.
- `styles.css` — dark theme and responsive layout.
- `app.js` — repository path demo-field behavior only.
