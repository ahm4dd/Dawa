import { expect, it } from 'vitest'

import { fakeTransactions } from '@/shared-kernel/testing/kernel-fakes.js'

import { ChangeParameterHandler } from './change-parameter.handler.js'

import type {
  ParameterRepository,
  ParameterRow,
} from '@/modules/administration/application/ports/parameter.repository.js'

const minutes = (id: string, value: number, most: number): ParameterRow => ({
  id,
  value,
  standard: value,
  least: 1,
  most,
  unit: 'min',
  mode: 'FIXED',
})

/** Version 3 is in force. `steps` says in which order the handler did what. */
function makeHandler() {
  const steps: string[] = []
  let version = 3
  let rows = [minutes('P-03', 60, 720), minutes('P-22', 10, 240)]
  const repository: ParameterRepository = {
    lock: async () => void steps.push('lock'),
    now: async () => {
      steps.push('read')
      return { version, rows }
    },
    history: async () => [],
    addSet: async ({ changes, changedBy, reason }) => {
      steps.push(`${changedBy}: ${JSON.stringify(changes)}, ${reason}`)
      rows = rows.map((row) => ({ ...row, value: changes[row.id] ?? row.value }))
      version += 1
      return version
    },
  }
  const handler = new ChangeParameterHandler(repository, fakeTransactions(), {
    publish: async () => {},
    publishToEveryone: async (event) => void steps.push(`tell everyone: ${event}`),
  })
  return { handler, steps }
}
const reason = 'tried'

it('FR-ADM-022 locks before it reads, writes the person and the reason, and tells the pages', async () => {
  const { handler, steps } = makeHandler()
  const result = await handler.execute('admin', { id: 'P-22', value: 15, reason, version: 3 })
  expect(result).toMatchObject({ changed: true, before: { value: 10 }, after: { value: 15 } })
  expect(steps).toEqual([
    'lock',
    'read',
    'admin: {"P-22":15}, tried',
    'tell everyone: changed',
    'read',
  ])
})

it.each([
  ['the same value', { id: 'P-22', value: 10, reason }, { changed: false }],
  // Whoever types a command in the terminal has seen no version.
  ['small letters and no version', { id: 'p-22', value: 11, reason }, { changed: true }],
])('takes %s', async (_, change, expected) => {
  const { handler } = makeHandler()
  await expect(handler.execute('admin', change)).resolves.toMatchObject(expected)
})

it.each([
  ['wrong-state', { id: 'P-22', value: 15, reason, version: 2 }],
  ['not-found', { id: 'P-99', value: 15, reason }],
  ['request-invalid', { id: 'P-22', value: 0, reason }],
  // P-22 stays below P-03, which is 60.
  ['request-invalid', { id: 'P-22', value: 60, reason }],
])('refuses with %s: %o', async (code, change) => {
  const { handler, steps } = makeHandler()
  await expect(handler.execute('admin', change)).rejects.toMatchObject({ code })
  expect(steps).toEqual(['lock', 'read'])
})
