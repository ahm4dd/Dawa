import { globSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { startServer } from './server.js'

import type { TestServer } from './server.js'

const SOURCE = fileURLToPath(new URL('../', import.meta.url))
const GUIDE = readFileSync(new URL('../../../../docs/guides/states.md', import.meta.url), 'utf8')
const MACHINES = ['Request', 'Reservation', 'Pharmacy']

const quoted = (cell: string): string[] =>
  [...cell.matchAll(/`([^`]+)`/gu)].map(([, name = '']) => name)

/** The table below the heading of one state machine. */
function stepsOf(machine: string) {
  const [, after = ''] = GUIDE.split(`\n## ${machine}\n`)
  const [section = ''] = after.split('\n## ')
  return section
    .split('\n')
    .filter((line) => line.startsWith('| `'))
    .map((line) => line.split('|').map((cell) => cell.trim()))
    .map(([, from = '', to = '', , methods = '']) => ({
      step: `${quoted(from)[0]} -> ${quoted(to)[0]}`,
      methods: quoted(methods),
    }))
}

let server: TestServer
beforeAll(async () => {
  server = await startServer()
})
afterAll(async () => server.stop())

describe('INV-08 docs/guides/states.md', () => {
  it.each(MACHINES)('has every step of a %s that the database allows', async (machine) => {
    const { rows } = (await server.database.current.execute(sql`
      SELECT from_state || ' -> ' || to_state AS step FROM kernel.allowed_transition
      WHERE entity = ${machine.toLowerCase()}`)) as { rows: { step: string }[] }
    const allowed = rows.map(({ step }) => step).toSorted()
    expect(allowed.length).toBeGreaterThan(0)
    expect(
      stepsOf(machine)
        .map(({ step }) => step)
        .toSorted(),
    ).toEqual(allowed)
  })

  it.each(MACHINES)('names only methods that a %s has', (machine) => {
    const [file = ''] = globSync(`modules/*/domain/aggregates/${machine.toLowerCase()}.ts`, {
      cwd: SOURCE,
    })
    const source = readFileSync(SOURCE + file, 'utf8')
    const missing = stepsOf(machine)
      .flatMap(({ methods }) => methods)
      .filter((method) => !new RegExp(`^  ${method}\\(`, 'mu').test(source))
    expect(missing).toEqual([])
  })

  it('names only files that exist', () => {
    const files = new Set(
      globSync('**/*.ts', { cwd: SOURCE }).map((path) => path.split('/').at(-1)),
    )
    const named = quoted(GUIDE).filter((name) => /^[\w.-]+\.ts$/u.test(name))
    expect(named.length).toBeGreaterThan(0)
    expect(named.filter((name) => !files.has(name))).toEqual([])
  })
})
