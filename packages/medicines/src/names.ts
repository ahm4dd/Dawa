import { productKey } from './product.ts'

import type { Amount } from './amounts.ts'
import type { Product } from './product.ts'
import type { BrandFound } from './registers.ts'
import type { Substances } from './substances.ts'

/** One line of `brands.tsv`: a brand and one way in which it is taken. */
export interface Brand extends Product {
  readonly brand: string
  readonly sources: readonly string[]
  /** Which lines of the national list it leads to, as a short sum. */
  readonly lines: string
  /** Who confirmed this line and when: "2027-02-01 pharmacist AB". Empty if nobody has. */
  readonly checked: string
}

export interface Problem {
  readonly brand: string
  /** What the sources say, for example "Ireland: lisinopril". */
  readonly said: readonly string[]
}

/** How a brand is compared: without capital letters, spaces and signs. */
const simple = (brand: string): string => brand.toLowerCase().replaceAll(/[^\p{L}\d]+/gu, '')

const shouts = (text: string): boolean => text === text.toUpperCase()

/** "PANADOL" and "Panadol" are one brand. The one with small letters is nicer to read. */
const nicer = (a: string, b: string): string => {
  if (shouts(a) !== shouts(b)) return shouts(a) ? b : a
  return a < b ? a : b
}

/** "NORVASC" is written "Norvasc", and "ACTELSAR HCT" keeps its short part. */
const calm = (brand: string): string =>
  shouts(brand)
    ? brand.replaceAll(/\p{L}{4,}/gu, (word) => `${word.slice(0, 1)}${word.slice(1).toLowerCase()}`)
    : brand

/** Two ways to write the same contents, or two different ones. "Saxaglitpin" is only a mistake. */
function areDifferent(one: Substances, other: Substances): boolean {
  if (one.split(' + ').length !== other.split(' + ').length) return true
  const [short, long] = [one, other]
    .map((text) => new Set(text.split(/[ +]+/u).map((word) => word.slice(0, 4))))
    .toSorted((a, b) => a.size - b.size)
  return !short || !long || !short.isSubsetOf(long)
}

interface Entry {
  brand: string
  readonly sources: Set<string>
  readonly said: Set<string>
  readonly products: Map<string, Product>
  /** What the entries contain, also those that fit no line of our list. */
  readonly contents: Set<Substances>
  readonly amounts: Amount[]
}

export interface Combined {
  readonly brands: (Omit<Brand, 'lines' | 'checked'> & { readonly amounts: readonly Amount[] })[]
  /** Left out, because the sources do not agree with each other or with themselves. */
  readonly unclear: Problem[]
  /** Names of controlled medicines in at least one source. Nobody may ask for them. */
  readonly controlled: string[]
}

/**
 * Puts the sources together. A brand that is said to contain different things, taken in the same
 * way, is left out: a register may have forgotten a substance, or two countries mean different
 * medicines. Zestan is for blood pressure in Ireland and for cholesterol in Italy.
 */
export function combine(
  sources: Readonly<Record<string, readonly BrandFound[]>>,
  isControlled: (text: string) => boolean,
): Combined {
  const found = new Map<string, Entry>()
  for (const [source, list] of Object.entries(sources)) {
    for (const { brand, said, products, substances, amounts } of list) {
      const entry: Entry = found.get(simple(brand)) ?? {
        brand,
        sources: new Set(),
        said: new Set(),
        products: new Map(),
        contents: new Set(),
        amounts: [],
      }
      entry.brand = nicer(entry.brand, brand)
      entry.sources.add(source)
      entry.said.add(`${source}: ${said}`)
      if (substances) entry.contents.add(substances)
      entry.amounts.push(...amounts)
      for (const product of products) entry.products.set(productKey(product), product)
      found.set(simple(brand), entry)
    }
  }
  const result: Combined = { brands: [], unclear: [], controlled: [] }
  for (const [, { brand: written, sources: from, said, products, contents, amounts }] of [
    ...found,
  ].toSorted(([a], [b]) => (a < b ? -1 : 1))) {
    const brand = calm(written)
    if ([...said, ...contents].some((each) => isControlled(each))) {
      result.controlled.push(brand)
      continue
    }
    const isUnclear = [...contents].some((one, index, all) =>
      all.slice(index + 1).some((other) => areDifferent(one, other)),
    )
    if (isUnclear) {
      if (products.size > 0) result.unclear.push({ brand, said: [...said] })
      continue
    }
    for (const same of Map.groupBy(products.values(), ({ way }) => way).values()) {
      if (new Set(same.map(({ substances }) => substances)).size > 1) {
        result.unclear.push({ brand, said: [...said] })
        continue
      }
      for (const product of same) {
        result.brands.push({ brand, ...product, sources: [...from].toSorted(), amounts })
      }
    }
  }
  return result
}

const key = (brand: Pick<Brand, 'brand'> & Product): string =>
  `${simple(brand.brand)}\t${productKey(brand)}`

/** A line keeps its check only while it leads to the same lines of the national list. */
export function keepChecks(fresh: readonly Brand[], before: readonly Brand[]): Brand[] {
  const old = new Map(before.map((brand) => [`${key(brand)}\t${brand.lines}`, brand.checked]))
  return fresh.map((brand) => ({
    ...brand,
    checked: old.get(`${key(brand)}\t${brand.lines}`) ?? '',
  }))
}

export const difference = (a: readonly Brand[], b: readonly Brand[]): Brand[] => {
  const others = new Set(b.map((brand) => key(brand)))
  return a.filter((brand) => !others.has(key(brand)))
}

const BRAND_COLUMNS = 'brand\tsubstances\tway\tspecial\tsources\tlines\tchecked'

export const brandsToFile = (brands: readonly Brand[]): string =>
  `${[
    BRAND_COLUMNS,
    ...brands.map(({ brand, substances, way, special, sources, lines, checked }) =>
      [brand, substances, way, special, sources.join('|'), lines, checked].join('\t'),
    ),
  ].join('\n')}\n`

/** A day, a role and initials. A day alone does not say who takes responsibility. */
const CHECK = /^(?:\d{4}-\d{2}-\d{2} [a-z]+ [A-Z]{2,4})?$/u

/** Reads the file. Nothing is used if any line is broken. */
export function brandsFromFile(text: string): Brand[] {
  return linesOf(text, BRAND_COLUMNS).map(
    ([
      brand = '',
      substances = '',
      way = '',
      special = '',
      from = '',
      lines = '',
      checked = '',
    ]) => ({
      brand,
      substances,
      way,
      special,
      sources: from.split('|'),
      lines,
      checked,
    }),
  )
}

/** Arabic and Kurdish names of one substance. One line of `names.tsv`. */
export interface SubstanceName {
  readonly substance: Substances
  readonly ckb: readonly string[]
  readonly ar: readonly string[]
  readonly source: string
  readonly checked: string
}

const NAME_COLUMNS = 'substance\tckb\tar\tsource\tchecked'

export const namesToFile = (names: readonly SubstanceName[]): string =>
  `${[
    NAME_COLUMNS,
    ...names.map(({ substance, ckb, ar, source, checked }) =>
      [substance, ckb.join('|'), ar.join('|'), source, checked].join('\t'),
    ),
  ].join('\n')}\n`

const several = (cell = ''): string[] => cell.split('|').filter(Boolean)

export function namesFromFile(text: string): SubstanceName[] {
  return linesOf(text, NAME_COLUMNS).map(
    ([substance = '', ckb, ar, source = '', checked = '']) => ({
      substance,
      ckb: several(ckb),
      ar: several(ar),
      source,
      checked,
    }),
  )
}

function linesOf(text: string, columns: string): string[][] {
  const [head, ...lines] = text.replace(/\n$/u, '').split('\n')
  if (head !== columns) throw new Error(`Unexpected columns: ${head}`)
  return lines.map((line, index) => {
    const cells = line.split('\t')
    const isWhole = cells.length === columns.split('\t').length
    if (!isWhole || !cells[0] || !CHECK.test(cells.at(-1) ?? '')) {
      throw new Error(`Line ${index + 2} is broken: ${line}`)
    }
    return cells
  })
}
