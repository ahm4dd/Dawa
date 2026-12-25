#!/usr/bin/env bash
# Proves that check-conventions.sh accepts good input and rejects each kind of bad input.
set -euo pipefail
script="$(cd "$(dirname "$0")" && pwd)/check-conventions.sh"
repo="$(mktemp -d)"
trap 'rm -rf "${repo}"' EXIT
cd "${repo}"
git init -q -b develop
git config user.name test
git config user.email test@example.invalid
git commit -q --allow-empty -m 'chore(repo): start'
base="$(git rev-parse HEAD)"
failed=0

# expect <pass|fail> <name> <branch> <base branch> <title> <body> <commit message>
expect() {
  git reset -q --hard "${base}"
  git commit -q --allow-empty -m "$7"
  local result=pass
  HEAD_REF="$3" BASE_REF="$4" PR_TITLE="$5" PR_BODY="$6" BASE_SHA="${base}" HEAD_SHA="$(git rev-parse HEAD)" \
    bash "${script}" >/dev/null 2>&1 || result=fail
  if [[ ${result} == "$1" ]]; then echo "ok   $2"; else
    echo "FAIL $2 (expected $1, got ${result})"
    failed=1
  fi
}

t='feat(res): confirm a reservation'
expect pass 'good pull request' feat/42-reservation-confirm develop "$t" 'Closes #42' "$t"
expect pass 'human co-author' feat/42-x develop "$t" 'Closes #42' "$t"$'\n\nCo-authored-by: A Person <a@example.invalid>'
expect pass 'release into main' develop main 'chore(repo): release 0.1.0' '' "$t"
expect fail 'branch without issue number' feat/reservation develop "$t" 'Closes #42' "$t"
expect fail 'unknown branch type' feature/42-x develop "$t" 'Closes #42' "$t"
expect fail 'title without scope' feat/42-x develop 'feat: confirm' 'Closes #42' "$t"
expect fail 'unknown scope' feat/42-x develop 'feat(bank): confirm' 'Closes #42' "$t"
expect fail 'title with a full stop' feat/42-x develop "$t." 'Closes #42' "$t"
expect fail 'title too long' feat/42-x develop "$t $(printf 'x%.0s' {1..60})" 'Closes #42' "$t"
expect fail 'bad commit subject' feat/42-x develop "$t" 'Closes #42' 'fixed stuff'
expect fail 'AI co-author line' feat/42-x develop "$t" 'Closes #42' "$t"$'\n\nCo-Authored-By: Claude <noreply@anthropic.com>'
expect fail 'AI generated line' feat/42-x develop "$t" 'Closes #42' "$t"$'\n\nGenerated with [Claude Code](x)'
expect fail 'no issue link' feat/42-x develop "$t" 'no link' "$t"
expect fail 'work branch into main' feat/42-x main "$t" 'Closes #42' "$t"
exit "${failed}"
