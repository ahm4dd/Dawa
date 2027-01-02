#!/usr/bin/env node
// Deterministic pre-push / pre-PR gate matching CI conventions and rulesets.
//
//   pnpm verify:pr

import { execFileSync, spawnSync } from 'node:child_process'

const BRANCH_RE =
  /^(?:(feat|fix|docs|refactor|test|chore|ci|perf)\/[0-9]+-[a-z0-9]+(-[a-z0-9]+)*|(release|hotfix)\/[0-9]+\.[0-9]+\.[0-9]+)$/u
const TYPES = 'feat|fix|docs|refactor|test|chore|ci|perf'
const SCOPES =
  'acc|pha|cat|req|rsp|res|not|b2b|abu|adm|aud|rsh|srs|arch|report|infra|api|web|db|i18n|repo|deps'
const SUBJECT_RE = new RegExp(`^(${TYPES})\\((${SCOPES})\\)!?: [a-z0-9\`].*[^.]$`, 'u')
const AI_RE =
  /^(co-authored-by:.*(claude|anthropic|openai|codex|chatgpt|gemini|copilot|cursor|devin)|.*generated (with|by) \[?(claude|codex|chatgpt|gemini|copilot|cursor))/imu

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

function fail(message) {
  console.error(`✖ ${message}`)
  process.exit(1)
}

function runCommand(cmd, args) {
  const result = spawnSync(cmd, args, { stdio: 'inherit' })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

const branch = git('rev-parse', '--abbrev-ref', 'HEAD')
if (branch === 'main' || branch === 'develop') {
  fail(`On protected branch "${branch}". Switch to a work branch <type>/<issue>-<slug>.`)
}
if (!BRANCH_RE.test(branch)) {
  fail(`Branch "${branch}" must match <type>/<issue>-<slug>, e.g. feat/42-reservation-confirm.`)
}

try {
  git('merge-base', '--is-ancestor', 'origin/develop', 'HEAD')
} catch {
  fail('Branch is behind origin/develop. Run: git fetch origin develop && git rebase origin/develop')
}

const subjects = git('log', '--no-merges', '--format=%s', 'origin/develop..HEAD')
  .split('\n')
  .filter(Boolean)
for (const subject of subjects) {
  if (subject.length > 72 || !SUBJECT_RE.test(subject)) {
    fail(`Commit subject violates conventions (<=72 chars, <type>(<scope>): <summary>): ${subject}`)
  }
}

const shas = git('rev-list', 'origin/develop..HEAD').split('\n').filter(Boolean)
for (const sha of shas) {
  const body = git('show', '-s', '--format=%B', sha)
  if (AI_RE.test(body)) {
    fail(`Commit ${sha.slice(0, 7)} contains a forbidden AI attribution/Co-authored-by line.`)
  }
}

console.log(`✔ Git branch (${branch}), rebase state, and ${shas.length} commit(s) pass conventions.`)

runCommand('python3', ['.github/scripts/check-docs.py'])
runCommand('pnpm', ['verify:fast'])
console.log('✔ Ready to push and open PR (remember pnpm test:api / pnpm test:browser if API or UI changed).')
