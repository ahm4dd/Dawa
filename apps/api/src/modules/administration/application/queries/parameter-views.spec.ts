import { expect, it } from 'vitest'

import { ParameterViews } from './parameter-views.js'

import type { ParameterRepository } from '@/modules/administration/application/ports/parameter.repository.js'
import type { PeopleService } from '@/modules/identity/index.js'

const at = new Date('2027-01-01T12:00:00Z')
const change = (version: number, changedBy: string | null) => ({
  version,
  at,
  reason: 'why',
  changedBy,
  changes: [],
})

it('FR-ADM-022 names who still is an administrator, and nobody else', async () => {
  const repository = {
    history: async () => [change(4, 'shilan'), change(3, 'gone'), change(2, null)],
  }
  const people = { administrators: async () => [{ accountId: 'shilan', name: 'Shilan' }] }
  const views = new ParameterViews(
    repository as unknown as ParameterRepository,
    people as unknown as PeopleService,
  )
  const seen = await views.history()
  expect(seen.map(({ by, isMigration }) => [by, isMigration])).toEqual([
    ['Shilan', false],
    [null, false],
    [null, true],
  ])
  expect(JSON.stringify(seen)).not.toContain('gone')
})
