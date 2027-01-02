// Proves that `agents.mjs check` still finds each fault. Run with `node --test`.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const ROOT = join(import.meta.dirname, '../..')
const SCRIPT = join(import.meta.dirname, 'agents.mjs')

/** A copy of everything that git knows and that a rule can name, without the content of packages. */
function copy(t) {
  const folder = mkdtempSync(join(tmpdir(), 'dawa-agents-'))
  t.after(() => rmSync(folder, { recursive: true, force: true }))
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: ROOT,
    encoding: 'utf8',
  })
  for (const file of files.split('\n').filter(Boolean)) {
    const src = join(ROOT, file)
    if (existsSync(src)) cpSync(src, join(folder, file), { force: true })
  }
  execFileSync('git', ['init', '-q'], { cwd: folder })
  return folder
}
const check = (folder) => spawnSync(process.execPath, [SCRIPT, 'check', folder], { encoding: 'utf8' })

const RULE = '.agents/rules/05-tests.md'
const faults = {
  'a file that does not exist': [
    (folder) => appendFileSync(join(folder, RULE), '\nLook at `apps/api/src/nothing.ts`.\n'),
    /names apps\/api\/src\/nothing\.ts/u,
  ],
  'a command that does not exist': [
    (folder) => appendFileSync(join(folder, RULE), '\nRun `pnpm nothing`.\n'),
    /names `pnpm nothing`/u,
  ],
  'a rule that is not loaded': [
    (folder) =>
      writeFileSync(join(folder, '.agents/rules/99-new.md'), '# Rule 99: New\n\n> **Applies to:** all\n'),
    /AGENTS\.md is old/u,
  ],
  'a guide that is not loaded': [
    (folder) => writeFileSync(join(folder, 'docs/standards/new.md'), '# New\n'),
    /AGENTS\.md is old/u,
  ],
  'a long guide that no rule names': [
    (folder) => {
      mkdirSync(join(folder, 'docs/guides'), { recursive: true })
      writeFileSync(join(folder, 'docs/guides/new.md'), '# New\n')
    },
    /No rule names docs\/guides\/new\.md/u,
  ],
  'a long guide that names a file that does not exist': [
    (folder) => {
      mkdirSync(join(folder, 'docs/guides'), { recursive: true })
      writeFileSync(join(folder, 'docs/guides/new.md'), 'Look at `apps/api/src/nothing.ts`.\n')
      appendFileSync(join(folder, RULE), '\nRead `docs/guides/new.md`.\n')
    },
    /docs\/guides\/new\.md names apps\/api\/src\/nothing\.ts/u,
  ],
  'a rule without its first lines': [
    (folder) => writeFileSync(join(folder, RULE), 'Tests are good.\n'),
    /must begin with "# Rule 05: title"/u,
  ],
  'a rule for one tool only': [
    (folder) => {
      mkdirSync(join(folder, '.claude/rules'), { recursive: true })
      writeFileSync(join(folder, '.claude/rules/api.md'), 'Only for one\n')
    },
    /seen by one tool only/u,
  ],
  'stale .geminiignore': [
    (folder) => writeFileSync(join(folder, '.geminiignore'), '# stale\n'),
    /\.geminiignore is old/u,
  ],
  'stale .claude/settings.json': [
    (folder) => writeFileSync(join(folder, '.claude/settings.json'), '{}\n'),
    /\.claude\/settings\.json is old/u,
  ],
  'drifted .claude/skills/': [
    (folder) => {
      mkdirSync(join(folder, '.claude/skills/extra'), { recursive: true })
      writeFileSync(join(folder, '.claude/skills/extra/SKILL.md'), '# extra\n')
    },
    /\.claude\/skills\/ differs from \.agents\/skills\//u,
  ],
  'AGENTS.override.md on disk': [
    (folder) => writeFileSync(join(folder, 'AGENTS.override.md'), '# override\n'),
    /AGENTS\.override\.md replaces every rule/u,
  ],
  'too many words': [
    (folder) => appendFileSync(join(folder, RULE), 'word '.repeat(25_000)),
    /All rules together have/u,
  ],
}

test('the rules of this repository are fine', (t) => {
  const { status, stderr } = check(copy(t))
  assert.equal(status, 0, stderr)
})

for (const [name, [breakIt, message]] of Object.entries(faults)) {
  test(`finds ${name}`, (t) => {
    const folder = copy(t)
    breakIt(folder)
    const { status, stderr } = check(folder)
    assert.equal(status, 1)
    assert.match(stderr, message)
  })
}
