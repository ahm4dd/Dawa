import assert from 'node:assert/strict'
import { test } from 'node:test'

import { checkLabels, deriveBranch, validateIssue } from './issue.mjs'

const fullLabels = [
  { name: 'type: feature' },
  { name: 'module: reservation' },
  { name: 'priority: P1' },
  { name: 'stage: pilot' },
]

test('checkLabels reports missing axes from .github/labels.tsv', () => {
  assert.deepEqual(checkLabels(fullLabels), [])
  assert.deepEqual(checkLabels([{ name: 'type: bug' }]), ['module', 'priority', 'stage'])
})

test('validateIssue allows open unblocked pilot issue unassigned or mine', () => {
  assert.deepEqual(
    validateIssue({ number: 42, state: 'OPEN', labels: fullLabels, assignees: [] }, 'ahm4dd'),
    [],
  )
  assert.deepEqual(
    validateIssue(
      { number: 42, state: 'OPEN', labels: fullLabels, assignees: [{ login: 'ahm4dd' }] },
      'ahm4dd',
    ),
    [],
  )
})

test('validateIssue rejects closed, blocked, stage: later, and other-assigned issues', () => {
  assert.match(
    validateIssue({ number: 1, state: 'CLOSED', labels: fullLabels, assignees: [] }, 'ahm4dd').join(' '),
    /closed/u,
  )
  assert.match(
    validateIssue(
      { number: 2, state: 'OPEN', labels: [...fullLabels, { name: 'status: blocked' }], assignees: [] },
      'ahm4dd',
    ).join(' '),
    /status: blocked/u,
  )
  assert.match(
    validateIssue(
      { number: 3, state: 'OPEN', labels: [{ name: 'stage: later' }], assignees: [] },
      'ahm4dd',
    ).join(' '),
    /stage: later/u,
  )
  assert.match(
    validateIssue(
      { number: 4, state: 'OPEN', labels: fullLabels, assignees: [{ login: 'lawand2233' }] },
      'ahm4dd',
    ).join(' '),
    /@lawand2233/u,
  )
})

test('deriveBranch creates valid conventional branch names and validates overrides', () => {
  assert.equal(
    deriveBranch({ number: 42, title: 'Confirm reservation & expiry!', labels: [{ name: 'type: feature' }] }),
    'feat/42-confirm-reservation-expiry',
  )
  assert.equal(
    deriveBranch({ number: 99, title: 'Fix pickup lookup', labels: [{ name: 'type: bug' }] }),
    'fix/99-fix-pickup-lookup',
  )
  assert.equal(
    deriveBranch({ number: 42, title: 'Ignored', labels: [] }, 'refactor/42-clean-ports'),
    'refactor/42-clean-ports',
  )
  assert.throws(() => deriveBranch({ number: 42, title: 'Ignored', labels: [] }, 'bad-branch'))
})
