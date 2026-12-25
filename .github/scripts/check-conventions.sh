#!/usr/bin/env bash
# Checks the branch name, pull request title, commit messages and issue link
# (SRS NFR-ORG-02, NFR-ORG-04, NFR-ORG-08), and that no commit credits an AI tool
# (docs/standards/contributing.md). Adapted from scmp401-2026-team-sigma.
#
# Pull request text arrives in environment variables and is never placed in the script.
# Required: HEAD_REF, BASE_REF, PR_TITLE, PR_BODY, BASE_SHA, HEAD_SHA
set -euo pipefail

types='feat|fix|docs|refactor|test|chore|ci|perf'
scopes='acc|pha|cat|req|rsp|res|not|b2b|abu|adm|aud|rsh|srs|arch|report|infra|api|web|db|i18n|repo|deps'
subject_re="^(${types})\((${scopes})\)!?: [a-z0-9\`].*[^.]\$"
branch_re="^(${types})/[0-9]+-[a-z0-9]+(-[a-z0-9]+)*\$"
release_re='^(release|hotfix)/[0-9]+\.[0-9]+\.[0-9]+$'
max_len=72
ai_re='^(co-authored-by:.*(claude|anthropic|openai|codex|chatgpt|gemini|copilot|cursor|devin)|.*generated (with|by) \[?(claude|codex|chatgpt|gemini|copilot|cursor))'
status=0

error() {
  echo "::error::$1"
  status=1
}

check_subject() {
  local subject="$1" label="$2"
  ((${#subject} <= max_len)) || error "${label} has ${#subject} characters (at most ${max_len}): ${subject}"
  [[ ${subject} =~ ${subject_re} ]] ||
    error "${label} must be '<type>(<scope>): <lowercase summary>' without a full stop: ${subject}"
}

if [[ ${BASE_REF} == main ]]; then
  [[ ${HEAD_REF} == develop || ${HEAD_REF} =~ ${release_re} ]] ||
    error "Only develop, release/x.y.z or hotfix/x.y.z may go into main (got '${HEAD_REF}')."
elif ! [[ ${HEAD_REF} =~ ${branch_re} || ${HEAD_REF} =~ ${release_re} ]]; then
  error "Branch '${HEAD_REF}' must be <type>/<issue>-<slug>, for example feat/42-reservation-confirm."
fi

check_subject "${PR_TITLE}" 'Pull request title'

# Into main, the commits were already checked on their way into develop.
if [[ ${BASE_REF} != main ]]; then
  while IFS= read -r subject; do
    [[ -z ${subject} ]] || check_subject "${subject}" 'Commit subject'
  done < <(git log --no-merges --format=%s "${BASE_SHA}..${HEAD_SHA}")

  while IFS= read -r sha; do
    message="$(git show -s --format=%B "${sha}")"
    if grep -Eiq "${ai_re}" <<<"${message}"; then
      error "Commit ${sha:0:7} credits an AI tool. Remove the line and fill in 'AI assistance' in the pull request."
    fi
  done < <(git rev-list "${BASE_SHA}..${HEAD_SHA}")

  grep -Eiq '(close[sd]?|fix(e[sd])?|resolve[sd]?) #[0-9]+' <<<"${PR_BODY}" ||
    error "The pull request must name its issue: 'Closes #<issue>'."
fi

((status == 0)) && echo 'All conventions are met.'
exit "${status}"
