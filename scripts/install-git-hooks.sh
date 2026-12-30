#!/bin/sh
# Set this clone's hooks path without replacing any existing custom hooks.
set -eu
cd "$(git rev-parse --show-toplevel)"
if ! command -v gitleaks >/dev/null 2>&1; then
    printf '%s\n' 'Install Gitleaks first (see CONTRIBUTING.md).' >&2
    exit 1
fi
if ! gitleaks git --help | grep -q -- '--staged'; then
    printf '%s\n' 'This Gitleaks version does not support staged scanning. Upgrade it first.' >&2
    exit 1
fi
if [ ! -x .githooks/pre-commit ]; then
    printf '%s\n' 'The versioned pre-commit hook is missing or not executable.' >&2
    exit 1
fi
configured=$(git config --get core.hooksPath || true)
if [ -n "$configured" ] && [ "$configured" != '.githooks' ]; then
    printf '%s\n' "Existing core.hooksPath: $configured. Integrate the Gitleaks hook manually; no settings changed." >&2
    exit 1
fi
if [ -z "$configured" ]; then
    hook_dir=$(git rev-parse --git-path hooks)
    for hook in "$hook_dir"/*; do
        [ -f "$hook" ] || continue
        case "$hook" in *.sample) continue ;; esac
        if [ -x "$hook" ]; then
            printf '%s\n' "Existing active hook: $hook. Integrate Gitleaks manually; no settings changed." >&2
            exit 1
        fi
    done
fi
git config --local core.hooksPath .githooks
printf '%s\n' 'Gitleaks pre-commit hook installed for this clone.'
