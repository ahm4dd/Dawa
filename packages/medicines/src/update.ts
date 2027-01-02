/**
 * Brings `data/official.tsv` up to date with the agency's public list: `pnpm medicines:update`.
 * Takes about ten minutes, because it asks for one page at a time and waits when it is told to.
 * If it is interrupted, it goes on where it stopped. A person reads the changes before a commit.
 */
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

import { compare, fromFile, isUsable, readPage, readTotal, tidy, toFile } from './official-list.ts'

import type { OfficialMedicine } from './official-list.ts'

const SOURCE = 'https://blazor.kmcakrg.org/master-list'
const BETWEEN_PAGES_MS = 1200
const WHEN_BUSY_MS = 45_000
const KEEP_PAGES_MS = 24 * 60 * 60 * 1000

const file = (path: string): string => fileURLToPath(new URL(path, import.meta.url))
const LIST = file('../data/official.tsv')
const ABOUT = file('../data/official.json')
const PAGES = file('../../../.data/medicine-pages')

const say = (text: string): void => {
  process.stdout.write(`${text}\n`)
}

async function ask(page: number): Promise<string> {
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const response = await fetch(`${SOURCE}?page=${page}`, {
      headers: { 'user-agent': 'medicine-list-import/1.0' },
      signal: AbortSignal.timeout(30_000),
    })
    if (response.ok) return response.text()
    if (response.status !== 429 && response.status < 500) {
      throw new Error(`Page ${page}: ${response.status}`)
    }
    say(`Page ${page}: the site is busy (${response.status}), waiting`)
    await wait(WHEN_BUSY_MS)
  }
  throw new Error(`Page ${page}: the site stayed busy. Try again later.`)
}

async function pageOf(page: number): Promise<string> {
  const path = `${PAGES}/${page}.html`
  const age = await stat(path).then(
    ({ mtimeMs }) => Date.now() - mtimeMs,
    () => Infinity,
  )
  if (age < KEEP_PAGES_MS) return readFile(path, 'utf8')
  const html = await ask(page)
  await writeFile(path, html)
  await wait(BETWEEN_PAGES_MS)
  return html
}

await mkdir(PAGES, { recursive: true })
const first = await pageOf(1)
const total = readTotal(first)
const pages = Math.ceil(total / readPage(first).length)
if (!Number.isFinite(pages) || pages < 1)
  throw new Error('The page looks different. Nothing was changed.')
say(`${total} medicines on ${pages} pages`)

const found: OfficialMedicine[] = []
for (let page = 1; page <= pages; page += 1) {
  found.push(...readPage(await pageOf(page)))
  if (page % 50 === 0) say(`${page} of ${pages}`)
}
// The agency may change its list while it is being read.
if (Math.abs(found.length - total) > 20) {
  throw new Error(`Found ${found.length} of ${total}. Nothing was changed.`)
}

const after = tidy(found)
const before = await readFile(LIST, 'utf8').then(fromFile, () => [])
const { added, removed } = compare(before, after)
await writeFile(LIST, toFile(after))
await writeFile(
  ABOUT,
  `${JSON.stringify({ source: SOURCE, readOn: new Date().toISOString().slice(0, 10), listed: total, different: after.length }, null, 2)}\n`,
)
await rm(PAGES, { recursive: true })
for (const { code, strength, form } of added.slice(0, 40)) say(`+ ${code} ${strength} (${form})`)
for (const { code, strength, form } of removed.slice(0, 40)) say(`- ${code} ${strength} (${form})`)
for (const { code, name } of after.filter((medicine) => !isUsable(medicine))) {
  say(`! ${code} ${name}: no name or no strength, so it is not offered`)
}
say(`${after.length} different medicines: ${added.length} new, ${removed.length} gone`)
