# Roadmap

This roadmap is prioritized for reliability before more automation. Scope and dates may change.

| Priority | Milestone | Outcome |
| --- | --- | --- |
| P0 | Browser end-to-end and release smoke tests | Exercise imports, filtering, mixed selections, review, backup and exports in Chromium/Firefox; verify Mac/Windows/Linux startup. |
| P0 | Server rule integration tests | Execute Apache and Nginx examples for encoding, strict paths, queries, scheme/host, 410 and chain/loop behavior. |
| P0 | Live API and crawler verification | Test real provider responses, malformed content, auth errors, timeouts, rate limiting, cancellation and retries without leaking keys. |
| P1 | Matching evaluation corpus | Build synthetic labeled migrations and measure candidate recall/precision, coverage, confidence and false approvals. |
| P1 | Scalable candidate ranking | Evaluate metadata-weighted retrieval and optional embeddings or semantic reranking with clear cost controls. |
| P1 | Crawl improvements | Add per-origin throttling, configurable discovery, more reliable historical metadata imports and crawl diagnostics. |
| P1 | Project persistence | Add optional local SQLite multi-project storage, explicit naming, schema migrations and import/export integrity. |
| P2 | Packaging and releases | Initial macOS installer and channel tooling added; verify on real Mac, then investigate Developer ID signing and notarization, self-contained Python runtime and tagged prereleases. |
| P2 | Integration formats | Add tested CMS/CDN-specific exports and imported redirect lists, with explicit status-code compatibility. |
| P2 | Hosted architecture research | Assess auth, tenancy, egress/SSRF protection, secrets, durable jobs, storage and quotas before considering deployment. |

## Target release gates

- No known critical redirect-export or project-loss bugs.
- Stable test suite with mocked providers, real browser end-to-end checks and server-rule integration.
- Reproducible packaging, privacy documentation, and an explicit migration safety checklist.
