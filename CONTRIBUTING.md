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

## Pull request checklist

- Describe the problem, the behavior change and how to reproduce it.
- Add a regression test for matching, approval/export, crawl or provider logic changes.
- Verify unchanged URLs, relative paths, scheme changes, trailing slashes, query strings and explicit no-match decisions where relevant.
- Preserve existing project imports and review decisions, or document migration behavior.
- Use synthetic inventories and mocked API calls. Do not commit client domains, API keys, real crawl exports, backups or generated HTML.
- Test user-visible changes in a real browser. Server config changes should be tested in real Apache/Nginx instances.
- Include user-facing documentation for changed workflows and any known limitation.

Prefer small, independent PRs. Use a concise commit message such as `fix: respect explicit AI no-match` or `feat: refine directory fallback suggestions`.
