# Instructions for coding agents

## Project priorities
1. Migration safety and preservation of user decisions.
2. Reliable matching, crawling and recovery from partial failures.
3. Simple local setup and reproducible builds.

## Development workflow
- Read README.md, ROADMAP.md and the relevant architecture/workflow docs before changing behavior.
- Edit source files under src/, not the generated RedirectMapper.html.
- Keep Python 3.9+ runtime dependency-free unless the maintainer explicitly approves a dependency.
- Run the following commands before delivering a change:
  - `python3 scripts/build.py`
  - `python3 -m unittest discover -s tests -p 'test_*.py'`
  - `node tests/test_core.js`
  - `node tests/test_workflows.js`
- Add regression tests for behavior changes. For web UI changes, also verify with a real browser where possible.
- Keep proposals separate from approved mappings. Never automatically export unmatched, invalid, or uncertain redirects.
- Maintain existing project JSON compatibility or include explicit migration code.
- No live deployment, public hosting, client data, keys or real crawl inventories without maintainer authorization.
- Run the documented Gitleaks history scan before publishing changes; do not bypass secret warnings.
- Use synthetic URL fixtures. Do not log or persist API keys.
- Prefer small PRs with clear acceptance criteria and test results. Disclose untested integrations and assumptions.
