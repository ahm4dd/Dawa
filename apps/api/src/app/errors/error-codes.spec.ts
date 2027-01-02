import { globSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { problemCode } from '@dawa/contracts'
import { describe, expect, it } from 'vitest'

import { ERRORS } from '@/shared-kernel/domain-error.js'

import { INDEXES, RULES } from './problem.js'

const SOURCE = fileURLToPath(new URL('../../', import.meta.url))
const DOCS = new URL('../../../../../docs/', import.meta.url)
const read = (path: string | URL): string => readFileSync(path, 'utf8')

const [, server = ''] = read(new URL('guides/errors.md', DOCS)).split('## Codes of the server\n')
const [table = ''] = server.split('\n## ')
/** Each line of the table: code, status, when, where it comes from, what the person reads. */
const guide = table
  .split('\n')
  .filter((line) => line.startsWith('| `'))
  .map((line) => line.split('|').map((cell) => cell.trim()))
  .map(([, code = '', status, , from = '']) => ({
    code: code.replaceAll('`', ''),
    status: Number(status),
    from: [...from.matchAll(/`([^`]+)`/gu)].map(([, name = '']) => name).toSorted(),
  }))

/** Which folder throws which code, and which rule of the database becomes which. */
function originsOf(): Map<string, Set<string>> {
  const origins = new Map<string, Set<string>>()
  const add = (code: string, from: string): void => {
    origins.set(code, (origins.get(code) ?? new Set()).add(from))
  }
  for (const file of globSync('**/*.ts', { cwd: SOURCE })) {
    if (file.includes('__tests__') || file.endsWith('.spec.ts')) continue
    const [first = '', second = ''] = file.split('/')
    const text = read(SOURCE + file)
    const thrown = text.matchAll(/new DomainError\(\s*'([\w-]+)'/gu)
    const turned = file === 'app/errors/problem.ts' ? text.matchAll(/code: '([\w-]+)'/gu) : []
    for (const [, code = ''] of [...thrown, ...turned]) {
      add(code, first === 'modules' ? second : first)
    }
    // Otherwise this test would not see every code.
    const all = [...text.matchAll(/new DomainError\(/gu)].length
    const named = [...text.matchAll(/new DomainError\(\s*'/gu)].length
    expect(named, `${file} throws a code that is not written out`).toBe(all)
  }
  for (const [rule, code] of Object.entries({ ...RULES, ...INDEXES })) add(code, rule)
  return origins
}

describe('docs/guides/errors.md', () => {
  const statuses = { ...ERRORS, unexpected: 500 }

  it('has every code that the server can send, with its status', () => {
    expect(Object.fromEntries(guide.map(({ code, status }) => [code, status]))).toEqual(statuses)
    expect(guide).toHaveLength(Object.keys(statuses).length)
  })

  it('says where each code comes from', () => {
    const origins = [...originsOf()].map(([code, from]) => [code, [...from].toSorted()])
    expect(Object.fromEntries(guide.map(({ code, from }) => [code, from]))).toEqual(
      Object.fromEntries(origins),
    )
  })

  it('NFR-MNT-05 the shapes and the API description have the same codes', () => {
    const codes = Object.keys(statuses).toSorted()
    expect(problemCode.options.toSorted()).toEqual(codes)
    const { components } = JSON.parse(read(new URL('openapi.json', DOCS))) as {
      components: { schemas: { problemCode?: { enum: string[] } } }
    }
    expect(components.schemas.problemCode?.enum.toSorted()).toEqual(codes)
  })
})
