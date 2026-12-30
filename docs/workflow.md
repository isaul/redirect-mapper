# Using Redirect Mapper

## Import

Paste one URL per line or import TXT, CSV, TSV, or sitemap URLset XML. CSV supports common URL/Address, Title 1, and H1-1 headers. Remote sitemap indexes follow up to 25 documents and 50,000 URLs. More extensive inventories can be imported in batches.

For relative paths set old and new base origins, or use relative paths on both sides when no live validation is needed. Request identity preserves path case, trailing slash, query, scheme and host. Similarity is heuristic, not a probability.

## Review

Filter by source directory, match method, confidence or review status. Click summary cards or use the filters. “Select all filtered” spans pagination; selection persists when filtering, so clear it before a new bulk action. Strong local suggestions can be approved in bulk after checking context.

Section fallback is not the same as a true equivalent. Apply only relevant consolidations and approve deliberately. Explicit 410 retirement indicates removed content with no appropriate replacement; “no redirect” excludes a source from deployment. AI may propose retirement, never set it automatically.

## HTTP, crawl and AI

Live checks use public HTTP(S) URLs and standard ports, verified TLS and bounded redirect traversal. Private and reserved destinations are rejected for direct requests. Network failures and bot protection are not proof of missing content. Stopping a browser operation does not guarantee cancellation of an already in-flight provider request.

Native crawl uses direct HTML extraction, discovered links and available robots.txt; no JavaScript rendering. Optional Firecrawl v2 per-page scraping returns rendered content and metadata. The app's own bounded same-host discovery follows internal links, not Firecrawl's asynchronous full-site crawl API. Query variants and common file extensions are skipped in discovery. Set a page limit to control crawl volume and provider cost.

Old URLs that redirect after launch do not recover historical page content. Import pre-migration crawl data when possible.

AI uses batches of four, 120-second provider read timeout, optional broad target catalog up to 500, and a bounded shared shortlist for larger sites. Failed batches leave individual retryable rows; auth/quota errors stop processing. Timed-out requests are not retried automatically because of billing risk. Select retryable rows and review again explicitly.

## Export and staging

Full review CSV contains all decisions. Approved-only export excludes invalid/unreviewed/chained/looped/checked-bad destinations. An unchecked approved target can still be exported. Explicit 410 rows have a blank target and status 410 in the deployment CSV; verify compatibility with your import tool.

Apache 2.4 snippets assume .htaccess and conventional direct TLS, and may need changes behind a reverse proxy. Nginx fragments must be inserted into their corresponding scheme/host server blocks. Snippets match exact raw request path/query; queryless rules do not catch tracking-query variants. Add explicit aliases or adapt the production query strategy. Test representative case, encoding, domain, trailing slash and query variants in staging. No export changes a live web server automatically.

Project data is saved in browser local storage on a best-effort basis. Use Save project to create a portable JSON backup. Browser storage is tied to device, profile and origin/port; clearing it clears the automatic copy.

AI review now shows a floating progress panel and a final summary. Use **Last AI review report** to reopen the run summary in the current session. Similarity sorting is available directly in the Match & review column header; unscored rows remain last. A fresh project installation opens with synthetic example.com inventories (50 sources and 20 destinations); existing saved projects are not replaced.

Deployment export buttons display a centered explanation when no rows are eligible and offer the full review CSV as an alternative. On the desktop app, CSV and server-rule exports save directly to Downloads with a unique filename and report the actual path. If macOS denies access, use the browser save option or copy the file contents. Browser-only mode uses its native save picker when available, otherwise a regular browser download.

The guided crawl panel recommends old inventory, enrich imported URLs, free local HTTP and a 300-page limit. Repeat for the new inventory and choose Generate mapping suggestions from the crawl summary. Page limits apply to each run (enrichment starts from the first imported URLs). Matching and HTTP checks show their own summary windows. Review controls group search and filters, directory shortcuts, and review tools; bulk destination and other decisions are in separate menus. Styled confirmations separate cancel from explicit changes, while action notices report counts and explain empty or blocked actions.
