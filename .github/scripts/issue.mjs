#!/usr/bin/env node
// Issue lifecycle helper for Dawa (AGENTS.md §7, .github/labels.tsv, .github/scripts/check-conventions.sh).
//
//   pnpm issue:check <n>                     # verify issue state, labels, stage, and assignee
//   pnpm issue:start <n> [--branch <name>]   # claim issue (WIP=1) and branch from origin/develop

import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const BRANCH_RE = /^(feat|fix|docs|refactor|test|chore|ci|perf)\/[0-9]+-[a-z0-9]+(-[a-z0-9]+)*$/u
const WIP_LIMIT = 1

const LABEL_AXES = [
  { name: 'type', prefix: 'type:' },
  { name: 'module', prefix: 'module:' },
  { name: 'priority', prefix: 'priority:' },
  { name: 'stage', prefix: 'stage:' },
]

const TYPE_MAP = {
  'type: bug': 'fix',
  'type: docs': 'docs',
  'type: chore': 'chore',
  'type: feature': 'feat',
  'type: requirement': 'docs',
}

const run = (cmd, args) =>
  execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const gh = (...args) => run('gh', args)
const ghJson = (...args) => JSON.parse(gh(...args))

function fail(message) {
  console.error(`✖ ${message}`)
  process.exit(1)
}

/** Checks that an issue carries at least one label from each axis in `.github/labels.tsv`. */
export function checkLabels(labels) {
  const names = labels.map((label) => (typeof label === 'string' ? label : label.name))
  return LABEL_AXES.filter(({ prefix }) => !names.some((name) => name.startsWith(prefix))).map(
    ({ name }) => name,
  )
}

/** Validates whether `me` may start working on `issue`. Returns blocking reasons if any. */
export function validateIssue(issue, me) {
  const problems = []
  const labels = new Set(
    (issue.labels ?? []).map((label) => (typeof label === 'string' ? label : label.name)),
  )
  const assignees = (issue.assignees ?? []).map((user) => (typeof user === 'string' ? user : user.login))

  if (issue.state !== 'OPEN') problems.push(`issue #${issue.number} is ${issue.state.toLowerCase()}`)
  if (labels.has('status: blocked')) problems.push('it is labeled status: blocked')
  if (labels.has('stage: later')) {
    problems.push('it is labeled stage: later (Later or optional in SRS Appendix F)')
  }
  const others = assignees.filter((login) => login !== me)
  if (others.length > 0 && !assignees.includes(me)) {
    problems.push(`it is already assigned to ${others.map((login) => `@${login}`).join(', ')}`)
  }
  return problems
}

/** Derives or validates a `<type>/<issue>-<slug>` branch name matching `check-conventions.sh`. */
export function deriveBranch(issue, override) {
  if (override) {
    if (!BRANCH_RE.test(override)) {
      throw new Error(
        `Branch "${override}" must match <type>/<issue>-<slug>, e.g. feat/${issue.number}-short-name.`,
      )
    }
    return override
  }
  const labels = (issue.labels ?? []).map((label) => (typeof label === 'string' ? label : label.name))
  const typeLabel = labels.find((name) => name in TYPE_MAP)
  const prefix = typeLabel ? TYPE_MAP[typeLabel] : 'feat'
  const slug = String(issue.title ?? '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, '-')
    .replaceAll(/^-+|-+$/gu, '')
    .slice(0, 40)
    .replaceAll(/-+$/gu, '')
  const branch = `${prefix}/${issue.number}-${slug || 'task'}`
  if (!BRANCH_RE.test(branch)) {
    throw new Error(`Could not derive a valid branch name from #${issue.number}; pass --branch.`)
  }
  return branch
}

function loadIssue(number) {
  return ghJson('issue', 'view', String(number), '--json', 'number,title,state,labels,assignees,url')
}

function describe(issue) {
  const labels = issue.labels.map((label) => label.name).join(', ') || 'none'
  const owners = issue.assignees.map((user) => `@${user.login}`).join(', ') || 'nobody'
  console.log(`#${issue.number} ${issue.title}`)
  console.log(`  state: ${issue.state}   assignees: ${owners}`)
  console.log(`  labels: ${labels}`)
}

function myOpenNonEpicIssues(me, except) {
  const open = ghJson(
    'issue',
    'list',
    '--assignee',
    me,
    '--state',
    'open',
    '--limit',
    '50',
    '--json',
    'number,title,labels',
  )
  return open.filter(
    (issue) =>
      issue.number !== except && !issue.labels.some((label) => label.name === 'type: epic'),
  )
}

function check(number, me, { quiet = false } = {}) {
  const issue = loadIssue(number)
  describe(issue)
  const missingAxes = checkLabels(issue.labels)
  if (missingAxes.length > 0) {
    console.warn(`! Missing label axis from .github/labels.tsv: ${missingAxes.join(', ')}`)
  }
  const problems = validateIssue(issue, me)
  if (problems.length > 0) fail(`Do not start #${number}: ${problems.join('; ')}.`)
  if (!quiet) {
    const mine = issue.assignees.some((user) => user.login === me)
    console.log(mine ? `✔ #${number} is yours.` : `✔ #${number} is free. Claim with: pnpm issue:start ${number}`)
  }
  return issue
}

function start(number, me, branchOverride) {
  const issue = check(number, me, { quiet: true })
  const busy = myOpenNonEpicIssues(me, number)
  if (busy.length >= WIP_LIMIT) {
    fail(
      `You already have open assigned issue(s): ${busy.map((other) => `#${other.number}`).join(', ')} (WIP limit ${WIP_LIMIT}). Finish or unassign first.`,
    )
  }
  let branch
  try {
    branch = deriveBranch(issue, branchOverride)
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error))
  }
  if (!issue.assignees.some((user) => user.login === me)) {
    gh('issue', 'edit', String(number), '--add-assignee', me)
    console.log(`✔ Assigned #${number} to @${me}.`)
  }
  run('git', ['fetch', '--quiet', 'origin', 'develop'])
  const exists = run('git', ['branch', '--list', branch]) !== ''
  run('git', exists ? ['switch', branch] : ['switch', '--create', branch, 'origin/develop'])
  console.log(`✔ On branch ${branch}${exists ? '' : ' (created from origin/develop)'}.`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [command, rawNumber, flag, flagValue] = process.argv.slice(2)
  const number = Number(rawNumber)
  if (!['check', 'start'].includes(command) || !Number.isInteger(number) || number <= 0) {
    console.error('usage: node .github/scripts/issue.mjs <check|start> <issue-number> [--branch <type>/<n>-<slug>]')
    process.exit(2)
  }
  const me = gh('api', 'user', '--jq', '.login')
  if (command === 'check') check(number, me)
  else start(number, me, flag === '--branch' ? flagValue : undefined)
}
