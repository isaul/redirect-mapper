# Security

Redirect Mapper is designed for local use only. It is not audited or hardened for public internet exposure. Do not bind it to a public interface or operate it as a multi-user service.

The local server restricts origin/host for API requests, checks destination DNS and blocks private/reserved network destinations for direct crawling, and bounds request batches. These are defense-in-depth controls, not guarantees. Use the latest version and only crawl websites you are authorized to audit.

API keys must be entered only when intentionally using an optional provider. Do not paste secrets, client data, or security exploit details into public issues. Report sensitive vulnerabilities privately using GitHub private vulnerability reporting if available or another private channel agreed with the maintainer. Include a minimal non-sensitive reproduction, affected version and suggested mitigations.

Generated redirect snippets must be verified in staging and are not deployed automatically.

## Repository safeguards

- GitHub Secret Protection and push protection should remain enabled on this public repository.
- The Gitleaks workflow scans reachable Git history on pushes, pull requests and manual runs. The versioned local pre-commit hook scans staged changes after the per-clone installation described in [CONTRIBUTING.md](CONTRIBUTING.md).
- Do not put real client inventories or backups in the source tree. Ignore patterns and automated scanners are complementary safeguards and do not guarantee detection.
- If a credential is exposed, revoke/rotate it immediately, assess use in the provider's activity logs, and coordinate repository cleanup privately. Removing a file in a later commit does not revoke the secret or remove it from history.

## Desktop updates

The desktop updater uses fixed public GitHub URLs over TLS, a monotonic release sequence, a pinned Git commit and SHA-256 verification of an exact runtime file allowlist. It installs into a separate per-user Application Support folder, verifies local source files, and retains a last-known-working or bundled fallback. No API keys or local project data are transmitted to GitHub. It does not deploy unreviewed branch changes automatically. These checks detect incomplete or altered downloads but are not a signature independent of the trusted GitHub repository; restrict repository write access and protect the update channel. The installer is locally ad-hoc signed and not Apple-notarized.
