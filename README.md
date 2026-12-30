# Redirect Mapper

**A local-first SEO migration workbench.** Import old and new URL inventories, generate candidate redirects, review ambiguous and retired pages, check actual HTTP behavior, and export deliberate migration decisions.

**Status:** early development / beta. Do not deploy generated redirects without staging validation.

## Why use it?

Website migrations rarely have a clean one-to-one URL mapping. Redirect Mapper separates **equivalent pages**, **potential section fallbacks**, and **retired or unmatched URLs**. It is designed for SEO practitioners who need large, reviewable batches, rather than a black-box list of redirects.

## Features

- Paste URL lists or import TXT, CSV, TSV, sitemap XML and crawl-export title/H1 fields.
- Exact URL/path and slug-based matching, weighted lexical and fuzzy candidate ranking.
- Source-directory review queues, keyword search, confidence sorting, cross-page bulk selection and manual overrides.
- Optional OpenRouter, OpenAI and Anthropic review of selected pending rows, including broad candidate catalogs, retryable failures and explicit no-match decisions.
- Native HTTP crawling and metadata extraction; optional Firecrawl rendered per-page scraping with bounded same-host link discovery.
- Actual HTTP status and redirect-hop checks, loops and chain validation.
- Local project autosave, portable JSON backup, full review CSV, approved-only redirect CSV and Apache/Nginx configuration snippets.
- Deliberate no-redirect and HTTP 410 retirement decisions.

## Quick start

Requires **Python 3.9+** and a modern browser. The running application needs no pip packages, Node.js, cloud proxy or API key for core matching and direct HTTP checks.

```bash
git clone https://github.com/isaul/redirect-mapper.git
cd redirect-mapper
python3 mapper.py
```

The app builds the frontend and opens [http://127.0.0.1:8765/](http://127.0.0.1:8765/). Keep the terminal running; use Ctrl+C to stop it.

- **macOS:** optionally double-click `Start-Mac.command` from an accessible folder (prefer your home folder rather than Downloads).
- **Windows:** double-click `Start-Windows.bat` with Python installed.
- **Linux:** run `./Start-Linux.sh`.
- **Offline HTML:** run `python3 scripts/build.py` and open the generated `RedirectMapper.html` in your browser. Live HTTP checks, crawling and AI require the local server.

If port 8765 is in use, set `REDIRECT_MAPPER_PORT` before launching. Keep using the same port and browser profile for local project persistence.

## Mac desktop app

See [macOS installation and updates](macos/INSTALL.txt) for the one-time desktop installer. It creates a Finder-launchable application in your personal Applications folder without requiring Xcode, opens the existing interface in a Chrome app window (or default browser), and uses the same local origin. Python 3.9+ is required.

Use **Quit app** before closing the app window so its local server stops. On the next open, the launcher checks an intentional, versioned GitHub update channel and retains a previous verified version if an update fails. No project data or provider keys are sent to GitHub. The launcher is locally built and ad-hoc signed, not notarized.

## Workflow

1. Import sources and candidate destinations, including old/new base origins for relative paths.
2. Generate suggestions; exact unchanged URLs are classified as requiring no redirect.
3. Optionally enrich inventories with crawl metadata, then regenerate suggestions. Historical content that is no longer live needs a pre-migration crawl export.
4. Review direct and ambiguous matches first. Filter the remaining URLs by directory and apply AI only where useful.
5. Make explicit decisions for retired pages and relevant category fallbacks. Do not redirect unrelated content to the homepage.
6. Verify live statuses, resolve chains/loops, approve valid mappings and export.
7. Review and test exports in staging. Save a project JSON backup.

See [workflow details](docs/workflow.md) for limitations and deployment notes.

## Development

```bash
python3 scripts/build.py
python3 -m unittest discover -s tests -p 'test_*.py'
node tests/test_core.js
node tests/test_workflows.js
```

For contributors, install the [Gitleaks pre-commit hook](CONTRIBUTING.md#secret-scanning-one-time-setup-per-clone) once per clone. Secret scanning is a development safeguard, not an application runtime dependency.

Node.js 20+ is only needed to run the JavaScript regression tests. Tests use synthetic data and mock provider responses, not live API credentials.

```text
redirect-mapper/
├── src/
│   ├── index.html        # HTML template
│   ├── styles.css        # UI styles
│   ├── core.js           # URL parsing and candidate matching
│   ├── validation.js     # Review and safety decisions
│   ├── exports.js        # CSV and server rule generation
│   └── app.js            # UI, project state and async workflows
├── mapper.py             # Loopback HTTP server, crawler and provider adapters
├── scripts/build.py      # Generates the single-file frontend
├── tests/                # Python and JavaScript regression tests
├── docs/                 # Architecture and workflow
└── Start-*               # OS launchers
```

Edit the `src/` files, not the generated HTML. The local server rebuilds it at startup. Current project data is stored in the browser, not committed to Git.

## Privacy and security

The server binds to loopback, rejects foreign origins for API requests, and checks public HTTP(S) destinations before its direct requests. AI and Firecrawl are optional: only when explicitly enabled, input URLs and selected page metadata are sent to the chosen provider using its API key. Keys are not saved in project backups.

This is **not a production-hosted, multi-tenant service**. Do not expose the local server to the internet. See [SECURITY.md](SECURITY.md).

## Status and contributions

The first repository baseline corresponds to the v7 prototype (version **0.7.0-dev**). See the [roadmap](ROADMAP.md), [changelog](CHANGELOG.md) and [contributing guide](CONTRIBUTING.md). Bug reports and PRs are welcome; please use sanitized examples or example.com URLs, not client inventories or API tokens.

## License

MIT. See [LICENSE](LICENSE).
