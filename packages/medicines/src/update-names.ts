/**
 * Brings the brands and the Arabic and Kurdish names up to date: `pnpm medicines:names`. A person
 * reads the changes before a commit, and a pharmacist before real patients use them (ADR-0027).
 *
 * The tables from Iraq are PDF files, so this computer needs `pdftotext` and `pdftocairo` (poppler).
 * With `--ireland <address>` it reads a saved copy of the Irish register, for example at
 * web.archive.org when the agency has published an empty file.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

import { controlledCheck } from './controlled.ts'
import { haveSameStrength, linesByProduct, productOf, sumOf } from './leads-to.ts'
import {
  brandsFromFile,
  brandsToFile,
  combine,
  difference,
  keepChecks,
  namesFromFile,
  namesToFile,
} from './names.ts'
import { fromFile, isUsable } from './official-list.ts'
import { productKey } from './product.ts'
import { readLines, readTable, readWords } from './purchase-table.ts'
import { brandsInIraq, brandsInIreland } from './registers.ts'
import { readNames } from './wikidata.ts'

import type { Brand } from './names.ts'
import type { Product } from './product.ts'
import type { Purchase } from './purchase-table.ts'

const IRELAND = 'https://assets.hpra.ie/products/xml/latestHumanlist.xml'
const IRAQ = 'https://kimadia.gov.iq/wp-json/wp/v2/posts?categories=23&per_page=100'
const WIKIDATA = 'https://query.wikidata.org/sparql'
const labelsIn = (language: string): string => `SELECT DISTINCT ?item ?en ?name WHERE {
  ?item wdt:P267 ?atc; rdfs:label ?en, ?name.
  FILTER(LANG(?en) = "en" && LANG(?name) = "${language}") }`

const DAY_MS = 24 * 60 * 60 * 1000
const BETWEEN_FILES_MS = 1200
/** A source that has suddenly become much shorter is broken, not up to date. */
const LEAST_SHARE = 0.9

const path = (name: string): string => fileURLToPath(new URL(name, import.meta.url))
const data = (name: string): string => path(`../data/${name}`)
const KEPT = path('../../../.data/medicine-names')

const say = (line: string): void => {
  process.stdout.write(`${line}\n`)
}
const sum = (content: string): string => createHash('sha256').update(content).digest('hex')

/** Loads a file, or takes the one from less than a day ago. */
async function load(address: string, name: string): Promise<string> {
  const file = `${KEPT}/${name}`
  const age = await stat(file).then(
    ({ mtimeMs }) => Date.now() - mtimeMs,
    () => Infinity,
  )
  if (age < DAY_MS) return file
  const response = await fetch(address, {
    headers: { 'user-agent': 'medicine-names-import/1.0' },
    signal: AbortSignal.timeout(600_000),
  })
  if (!response.ok) throw new Error(`${address}: ${response.status}. Nothing was changed.`)
  await writeFile(`${file}.part`, Buffer.from(await response.arrayBuffer()))
  await rename(`${file}.part`, file)
  await wait(BETWEEN_FILES_MS)
  return file
}

const read = async (address: string, name: string): Promise<string> =>
  readFile(await load(address, name), 'utf8')

const run = (command: string, ...options: string[]): string =>
  execFileSync(command, options, { encoding: 'utf8', maxBuffer: 1 << 28 })

async function readPurchases(): Promise<Purchase[]> {
  const links = new Set<string>()
  for (let page = 1; page < 20; page += 1) {
    const posts = JSON.parse(await read(`${IRAQ}&page=${page}`, `iraq-${page}.json`)) as {
      readonly content: { readonly rendered: string }
    }[]
    for (const { content } of posts) {
      for (const [, link = ''] of content.rendered.matchAll(/href="([^"]+\.pdf)"/giu)) {
        if (new URL(link).origin === 'https://kimadia.gov.iq') links.add(link)
      }
    }
    if (posts.length < 100) break
  }
  const purchases: Purchase[] = []
  let unread = 0
  for (const link of links) {
    const file = await load(link, `iraq-${sum(link)}.pdf`)
    const pages = readWords(run('pdftotext', '-bbox', file, '-')).map((words, index) => {
      const page = `${index + 1}`
      return { words, ...readLines(run('pdftocairo', '-svg', '-f', page, '-l', page, file, '-')) }
    })
    const table = readTable(pages)
    purchases.push(...table.purchases)
    unread += table.unread.length
  }
  say(`Iraq: ${purchases.length} lines of ${links.size} tables, ${unread} could not be read`)
  return purchases
}

const { values } = parseArgs({ options: { ireland: { type: 'string', default: IRELAND } } })
await mkdir(KEPT, { recursive: true })

const official = fromFile(await readFile(data('official.tsv'), 'utf8')).filter((medicine) =>
  isUsable(medicine),
)
const lines = linesByProduct(official)
const byCode = new Map<string, Product[]>()
for (const medicine of official) {
  const product = productOf(medicine)
  if (product) byCode.set(medicine.code, [...(byCode.get(medicine.code) ?? []), product])
}
say(`${[...lines.values()].flat().length} of ${official.length} official lines are understood`)

const irish = await read(values.ireland, `ireland-${sum(values.ireland).slice(0, 8)}.xml`)
const purchases = await readPurchases()

const isListed = controlledCheck(
  (await readFile(data('controlled.txt'), 'utf8')).trimEnd().split('\n'),
)
// Also what the national list blocks by the group of its code.
const blocked = new Set(
  official
    .filter((medicine) => isListed(medicine))
    .map((medicine) => productOf(medicine)?.substances),
)
const all = combine(
  { Iraq: brandsInIraq(purchases, byCode), Ireland: brandsInIreland(irish) },
  (said) => blocked.has(said) || isListed({ code: '', name: said, strength: '' }),
)
const leftOut = new Set((await readFile(data('left-out.txt'), 'utf8')).trimEnd().split('\n'))
const others: string[] = []
const brands = all.brands.flatMap(({ amounts, ...brand }) => {
  const found = lines.get(productKey(brand))
  if (!found || leftOut.has(brand.brand)) return []
  if (!haveSameStrength(brand, amounts, found)) {
    others.push(`${brand.brand}: ${brand.substances}, ${brand.way}`)
    return []
  }
  return [{ ...brand, lines: sumOf(found), checked: '' }]
})

const single = new Set([...lines.keys()].flatMap((key) => key.split('\t')[0]?.split(' + ')))
const labels = async (language: string): Promise<string> => {
  const question = new URLSearchParams({ query: labelsIn(language), format: 'json' })
  return read(`${WIKIDATA}?${question.toString()}`, `wikidata-${language}.json`)
}
const isKept = (name: string): boolean => !leftOut.has(name)
const names = readNames(await labels('ar'), await labels('ckb'))
  .map((name) => ({ ...name, ar: name.ar.filter(isKept), ckb: name.ckb.filter(isKept) }))
  .filter(({ substance, ar, ckb }) => single.has(substance) && ar.length + ckb.length > 0)

const counts: Readonly<Record<string, number>> = {
  Iraq: purchases.length,
  Ireland: irish.split('<Product>').length - 1,
  Wikidata: names.length,
}
const about = await readFile(data('names.json'), 'utf8').catch(() => '{"counts":{}}')
const before = (JSON.parse(about) as { counts: Partial<Record<string, number>> }).counts
for (const [source, count] of Object.entries(counts)) {
  const last = before[source] ?? 1
  if (count < last * LEAST_SHARE) {
    throw new Error(`${source}: only ${count} instead of ${last}. Nothing was changed.`)
  }
}

const oldBrands = brandsFromFile(
  await readFile(data('brands.tsv'), 'utf8').catch(() => brandsToFile([])),
)
const oldNames = namesFromFile(
  await readFile(data('names.tsv'), 'utf8').catch(() => namesToFile([])),
)
const newBrands = keepChecks(brands, oldBrands)
const same = new Map(oldNames.map((name) => [namesToFile([{ ...name, checked: '' }]), name]))
await writeFile(data('brands.tsv'), brandsToFile(newBrands))
await writeFile(data('controlled-brands.txt'), `${all.controlled.join('\n')}\n`)
await writeFile(
  data('names.tsv'),
  namesToFile(names.map((name) => same.get(namesToFile([name])) ?? name)),
)
const facts = {
  readOn: new Date().toISOString().slice(0, 10),
  ireland: {
    address: IRELAND,
    readFrom: values.ireland,
    publishedOn: /datePublished="(\d{4}-\d{2}-\d{2})/u.exec(irish)?.[1] ?? '',
    sha256: sum(irish),
  },
  counts,
}
await writeFile(data('names.json'), `${JSON.stringify(facts, null, 2)}\n`)

const show = (sign: string, list: readonly Brand[]): void => {
  for (const { brand, substances, way, checked } of list.slice(0, 40)) {
    say(`${sign} ${brand}: ${substances}, ${way}${checked && ` (checked: ${checked})`}`)
  }
}
const added = difference(newBrands, oldBrands)
const removed = difference(oldBrands, newBrands)
show('+', added)
show('-', removed)
for (const brand of others) say(`x ${brand}: no line with one of its strengths`)
for (const { brand, said } of all.unclear) say(`? ${brand}: ${said.join(', ')}`)
say(`${newBrands.length} brands: ${added.length} new, ${removed.length} gone`)
say(`${all.controlled.length} names of controlled medicines, ${all.unclear.length} unclear brands`)
say(`${others.length} brands with other strengths`)
say(`${names.length} substances with Arabic or Kurdish names`)
