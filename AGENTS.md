# Project working instructions

## Project overview

TDR Parcel Analysis is a desktop web app for planners exploring Manhattan parcels. Distinguish each planner's private view state from annotations shared within a scenario. Preserve the brief's OQ identifiers when resolving open questions.

This tool serves one decision process. Prefer the simplest implementation that supports the agreed meeting workflow. Avoid adding features or infrastructure for hypothetical future use.

## Project documentation

- [Requirements](docs/requirements.md) define observable behavior and list open questions.
- [Roadmap](docs/roadmap.md) tracks the current chunk, acceptance criteria and follow-up work.
- The [decision log](docs/decisions.md) records consequential choices and their rationale.
- Use `docs/specs/` for detailed rules shared across requirements. Link each rule to its requirement IDs.

## Starting a task

1. Find the active or next chunk in the roadmap. Read its requirements, specs and decisions.
2. Inspect the relevant source and tests. In a Git checkout, check the branch and working tree. Preserve local changes.
3. Resolve conflicts and questions that affect acceptance before implementing the affected behavior.

## Managing scope

- Assign each new behavior the next permanent ID in the R-001 sequence. Never reuse or renumber IDs. Mark retired requirements deprecated or superseded and link replacements.
- Discuss behavior changes explicitly. Keep proposals separate from accepted requirements.
- Work on one chunk at a time unless directed otherwise. Once Git is in use, use a dedicated branch for each chunk.
- Keep changes focused. Follow existing conventions and add automated tests for changed behavior.

## Verification and handoff

- Verify each acceptance criterion and record evidence before marking it complete. Run the relevant checks and report failures or unavailable checks.
- Review changed and new files, including the diff and untracked files when using Git.
- Update the roadmap with progress, dependencies, remaining work and the next chunk. Record consequential choices in the decision log. Follow the agreed workflow for merges and pushes.

## Development commands

- Install GDAL if needed with `brew install gdal` or use the existing QGIS bundle. See [setup](README.md).
- Install frontend dependencies with `npm ci` using Node.js 22+ and npm.
- Prepare with `python3 src/prepare.py`. Optionally add `--check-csv data/raw/soft-sites.csv` or run `node src/check-scenario.js` against the prepared parcels.
- Serve with `python3 -m http.server 8000 --bind 127.0.0.1 --directory data/prepared`.
- Test with `python3 -m unittest discover -s tests -v`.
- Run `npm test` with Chrome installed and the local server running. Preparation runs `npm run css` for Tailwind. No separate lint or type-check commands are configured. For documentation changes, check relative links, requirement references and acceptance coverage.
