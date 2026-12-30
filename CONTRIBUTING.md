# Contributing

The main branch is the integration baseline. For each meaningful feature or fix, create an issue (or choose an existing one), create a focused branch and open a pull request.

```bash
git switch -c feat/example-change
python3 scripts/build.py
python3 -m unittest discover -s tests -p 'test_*.py'
node tests/test_core.js
node tests/test_workflows.js
git status
```

## Secret scanning (one-time setup per clone)

Install [Gitleaks](https://github.com/gitleaks/gitleaks) separately from the app. On macOS:

```bash
brew install gitleaks
sh scripts/install-git-hooks.sh
```

On Linux or Windows, install Gitleaks from its official releases, put it on PATH, and run the installer from a shell (Git Bash on Windows). Gitleaks 8.30.1 is the version used in CI. The installer sets a repo-local Git hook path; it refuses to replace active custom hooks. Existing custom-hook users should integrate the staged scan in their hook instead.

The versioned pre-commit hook scans staged changes and exits unsuccessfully if a finding is detected, the scan fails, or Gitleaks is missing. It redacts matched secrets. GitHub's push protection and the separate Secret scan workflow cover remote pushes and pull requests, including commits made through web or API tools that do not run local hooks.

Run a manual history scan before publishing changes or investigating an alert:

```bash
gitleaks git --config .gitleaks.toml --log-opts="--all" --redact=100 --no-banner --exit-code 1 --ignore-gitleaks-allow .
```

A successful scan is not a guarantee. Store client projects, crawls and exports outside the repository; the ignore rules cannot prevent every accidental disclosure. Do not bypass secret warnings. If a real credential was committed or published, revoke or rotate it immediately, then investigate and coordinate history cleanup privately.

## Pull request checklist

- Describe the problem, the behavior change and how to reproduce it.
- Add a regression test for matching, approval/export, crawl or provider logic changes.
- Verify unchanged URLs, relative paths, scheme changes, trailing slashes, query strings and explicit no-match decisions where relevant.
- Preserve existing project imports and review decisions, or document migration behavior.
- Run the staged/history secret scan, and use synthetic inventories and mocked API calls. Do not commit client domains, API keys, real crawl exports, backups or generated HTML.
- Test user-visible changes in a real browser. Server config changes should be tested in real Apache/Nginx instances.
- Include user-facing documentation for changed workflows and any known limitation.

Prefer small, independent PRs. Use a concise commit message such as `fix: respect explicit AI no-match` or `feat: refine directory fallback suggestions`.

## Publishing Mac desktop updates

The desktop launcher does not execute the latest development branch automatically. It reads `macos/channel.json`, which pins an intentionally published Git commit plus the SHA-256 checksum of each required runtime file. Only increase the sequence after tests pass; the referenced commit must remain reachable from main. The runtime file list and manifest schema must stay compatible with existing installers. Changes to the launcher itself require reinstalling a new installer.

From a checkout of the tested source commit:

```bash
python3 scripts/make_macos_channel.py --commit HEAD --sequence 2
python3 scripts/build_macos.py --output dist/RedirectMapper-Mac.zip
```

Replace the sample sequence with the next unused number. Commit the generated manifest separately, preserving the referenced source commit in main history; do not squash away that commit. Run secret scanning before publishing. On macOS, add `--native` to create a native ad-hoc-signed app ZIP. Verify installation, Finder launch, browser data, quit, offline launch, and update/fallback on a real Mac before claiming a validated release.
