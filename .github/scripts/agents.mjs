#!/usr/bin/env node
// Gives every AI tool the same rules, and checks that they are still true (ADR-0028).
//
//   pnpm agents:sync    writes the list in AGENTS.md, and opencode.json
//   pnpm agents:check   fails if something is old, missing or wrong (CI)

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'

const ROOT = resolve(process.argv[3] ?? join(import.meta.dirname, '../..'))
const RULES = '.agents/rules'
/** They are the rules for their part, so nobody has to write them a second time. */
const GUIDES = [
  'docs/standards/architecture.md',
  'docs/standards/design.md',
  'docs/standards/contributing.md',
]
const START = '<!-- agents:start -->'
const END = '<!-- agents:end -->'
/** About 15,000 tokens in every session. Longer rules are not read more carefully. */
const MOST_BYTES = 60_000
/** Codex reads no further than this. */
const MOST_BYTES_OF_ENTRY = 32 * 1024

const read = (path) => readFileSync(join(ROOT, path), 'utf8')
const exists = (path) => existsSync(join(ROOT, path))

const rules = readdirSync(join(ROOT, RULES))
  .filter((name) => name.endsWith('.md'))
  .toSorted()
  .map((name) => `${RULES}/${name}`)
const loaded = [...rules, ...GUIDES]

const titleOf = (path) => read(path).split('\n')[0].replace(/^# (Rule \d+: )?/u, '')

function entryWithList() {
  const [before, rest] = read('AGENTS.md').split(START)
  const after = rest?.split(END)[1]
  if (after === undefined) throw new Error(`AGENTS.md needs ${START} and ${END}`)
  const list = loaded.map((path) => `- @./${path} (${titleOf(path)})`)
  return `${before}${START}\n\n${list.join('\n')}\n\n${END}${after}`
}

/** What the tools need that do not follow the list in AGENTS.md by themselves. */
const generated = () => ({
  'AGENTS.md': entryWithList(),
  'CLAUDE.md': '@AGENTS.md\n',
  '.gemini/settings.json': `${JSON.stringify({ context: { fileName: ['AGENTS.md'] } }, null, 2)}\n`,
  'opencode.json': `${JSON.stringify(
    { $schema: 'https://opencode.ai/config.json', instructions: loaded },
    null,
    2,
  )}\n`,
})

/** The formatter decides how a JSON file looks. */
const isSame = (path, one, other) =>
  path.endsWith('.json') ? isDeepStrictEqual(JSON.parse(one), JSON.parse(other)) : one === other

function findProblems() {
  const problems = []
  for (const [path, wanted] of Object.entries(generated())) {
    if (!exists(path) || !isSame(path, read(path), wanted)) problems.push(`${path} is old`)
  }

  rules.forEach((path) => {
    const number = /\/(\d\d)-/u.exec(path)?.[1]
    const [first, , third] = read(path).split('\n')
    if (!number || !first.startsWith(`# Rule ${number}: `)) {
      problems.push(`${path} must begin with "# Rule ${number ?? 'NN'}: title"`)
    }
    if (!third?.startsWith('> **Applies to:** ')) problems.push(`${path} does not say what it applies to`)
  })

  const { scripts } = JSON.parse(read('package.json'))
  for (const path of ['AGENTS.md', '.agents/README.md', ...loaded]) {
    const text = read(path)
    // Paths from the root of the repository. A * or <name> stands for many.
    for (const [, named] of text.matchAll(/`((?:apps|packages|docs|\.github|\.agents)\/[^`\s]*)`/gu)) {
      if (!/[*<{]|…/u.test(named) && !exists(named)) problems.push(`${path} names ${named}, which does not exist`)
    }
    const commands = [...text.matchAll(/^(pnpm .*)$|`(pnpm [^`]+)`/gmu)].map((found) => found[1] ?? found[2])
    for (const command of commands) {
      const [, name] = command.split(' ')
      if (/^[a-z]/u.test(name) && !['install', 'exec', 'audit'].includes(name) && !(name in scripts)) {
        problems.push(`${path} names \`pnpm ${name}\`, which does not exist`)
      }
    }
  }

  const bytes = ['AGENTS.md', ...loaded].reduce((sum, path) => sum + Buffer.byteLength(read(path)), 0)
  if (bytes > MOST_BYTES) problems.push(`All rules together have ${bytes} bytes, more than ${MOST_BYTES}`)
  if (Buffer.byteLength(read('AGENTS.md')) > MOST_BYTES_OF_ENTRY) problems.push('AGENTS.md is too long')

  // Rules that only one tool would see.
  const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: ROOT,
    encoding: 'utf8',
  }).split('\n')
  for (const path of tracked) {
    const isEntry = path === 'AGENTS.md' || path === 'CLAUDE.md'
    if (!isEntry && /(^|\/)((AGENTS|CLAUDE|GEMINI)(\.\w+)?\.md$|\.claude\/rules\/)/u.test(path)) {
      problems.push(`${path} is seen by one tool only. Write a rule in ${RULES}/`)
    }
  }
  return problems
}

const command = process.argv[2]
if (command === 'sync') {
  for (const [path, text] of Object.entries(generated())) writeFileSync(join(ROOT, path), text)
  console.log(`${loaded.length} files are loaded`)
} else if (command === 'check') {
  const problems = findProblems()
  for (const problem of problems) console.error(`::error::${problem}`)
  if (problems.length > 0) {
    console.error('After a change in .agents/ run `pnpm agents:sync`.')
    process.exit(1)
  }
  console.log(`${loaded.length} files are loaded, and what they name exists`)
} else {
  console.error('Use: agents.mjs sync | check')
  process.exit(2)
}
