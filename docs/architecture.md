# Architecture

Redirect Mapper is a local-first web UI, served by a small Python standard-library HTTP backend, with a generated offline single-file frontend.

- **Browser:** source inventories, targets, candidate lists, review decisions and validation state live in the browser. The existing project storage key is retained for v6/v7 compatibility. Project JSON allows backup and transfer.
- **Core:** parse URL inventories, preserve request identity, rank targets using weighted tokens and fuzzy overlap, suggest potential section fallbacks separately.
- **Review:** keep proposals separate from approvals. Block invalid mappings, duplicates, loops, chains and checked-bad targets from deployment exports. Deliberate retirement is explicit.
- **Backend:** loopback-only routes for health, checking HTTP hops, fetching XML sitemaps, extracting native HTML or optional Firecrawl metadata, and AI request forwarding to fixed provider endpoints. Keys are input-only and never persisted by the app.
- **Build:** concatenate frontend modules in a specified order and inline JS/CSS into a standalone HTML file. No bundler/dependency installation.
- **Testing:** synthetic JavaScript engine/workflow regression tests execute in a DOM stub; Python tests exercise helpers and mock providers. Browser and real server tests remain roadmap items.

The frontend modules share lexical scope for compatibility with the current prototype. The backend remains one module. A later refactor should introduce explicit boundaries and typed schemas incrementally, covered by regressions.
