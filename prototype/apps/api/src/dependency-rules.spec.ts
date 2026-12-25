import { readdirSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { cruise } from 'dependency-cruiser'
import extractOptions from 'dependency-cruiser/config-utl/extract-depcruise-options'
import extractTSConfig from 'dependency-cruiser/config-utl/extract-ts-config'
import { describe, expect, it } from 'vitest'

// Adapted from scmp401-2026-team-sigma. Each fixture is named after the one rule it
// breaks; `allowed.*` and `index.ts` break none.
const app = fileURLToPath(new URL('..', import.meta.url))
const fixtureRoot = join(app, 'dependency-fixtures')
const tsConfig = join(app, 'tsconfig.json')

const fixtures = readdirSync(join(fixtureRoot, 'src'), { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.ts'))
  .map((file) => `src/${file}`)
  .toSorted()
const options = await extractOptions(join(app, '.dependency-cruiser.mjs'))
const rules = (options.ruleSet?.forbidden ?? []).map(({ name = '' }) => name)
const { output } = await cruise(
  ['src'],
  { ...options, baseDir: fixtureRoot, tsConfig: { fileName: tsConfig } },
  {},
  { tsConfig: extractTSConfig(tsConfig) },
)
if (typeof output === 'string') throw new TypeError('Expected a result, not a report')
const { modules } = output

const expected = (fixture: string): string[] => {
  const [rule = ''] = basename(fixture).split('.')
  return rule === 'allowed' || rule === 'index' ? [] : [rule]
}

describe('dependency rules', () => {
  it.each(fixtures)('%s breaks exactly the rule it is named after', (fixture) => {
    const found = modules.find(({ source }) => source === fixture)
    const broken = found?.dependencies.flatMap(({ rules: hit = [] }) => hit.map(({ name }) => name))
    expect([...new Set(broken)]).toEqual(expected(fixture))
  })

  it.each(rules)('%s has a fixture that breaks it', (rule) => {
    expect(fixtures.flatMap(expected)).toContain(rule)
  })
})
