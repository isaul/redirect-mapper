# Changelog

## 0.7.4-dev

- Added guided crawl settings with recommended defaults, explicit Firecrawl key and billing guidance, and a direct path to generate mappings after a crawl.
- Matching, crawling and HTTP checks now use centered progress and result windows; revisit the last mapping report from review tools.
- Replaced browser-native confirmation and destination-input prompts with styled app dialogs. Added visible action feedback, including skipped, empty and blocked selections.
- Organized review filters, directory shortcuts, review tools, and bulk actions into separate groups and compact menus.

## 0.7.3-dev

- Center AI review progress in the viewport.
- Explain empty deployment exports in a centered dialog rather than a distant notification, including pending and blocked counts.
- Save CSV, Apache and Nginx exports directly to the local Downloads folder in desktop mode, confirm the actual filename, and never overwrite existing files. Offer browser saving and copying if direct saving fails.

## 0.7.2-dev

- Added an animated AI review indicator, persistent on-screen batch progress and a completion report covering equivalent suggestions, unresolved destinations, retries, and interruptions.
- Added one-click similarity sorting in both directions, with unscored rows placed last.
- Added a synthetic, 50-source / 20-destination demo using reserved example domains for first launch and Load example. Existing saved projects remain intact.

## 0.7.1-dev

- Added a one-time macOS app installer, dedicated Chrome app-window launch, and a safe published source-update channel with rollback.
- Added desktop-only quit control and server identity checks. Existing browser storage origin is unchanged.

## Unreleased

- Added a pinned Gitleaks history scan in GitHub Actions and a versioned, opt-in-per-clone staged secret scanning hook.
- Expanded local credential and client-data ignore patterns and documented remediation.

## 0.7.0-dev (2026-12-29)

Initial public development baseline from the v7 prototype.

- Separated editable frontend source from the generated HTML; dependency-free build.
- Added URL suggestions, directory grouping, match/status sorting and cross-page bulk review.
- Distinguished direct suggestions, section fallbacks, no-equivalent decisions and explicit retirement.
- Added broader AI candidate catalogs, smaller batches, explicit retry and preserved completed results.
- Added direct metadata crawl, bounded link discovery and optional Firecrawl integration.
- Added CSV, Apache/Nginx outputs, loop/chain validation, local autosave and project backups.
- Added Python and JavaScript regression tests, documentation and CI configuration.

Known gaps: real browser end-to-end tests, live provider integration, large-site benchmarking, and server-specific rule execution validation.
