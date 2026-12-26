import { readFileSync } from 'node:fs'

import { buildCatalogue, namesOfControlled } from './catalogue.ts'
import { controlledCheck } from './controlled.ts'
import { brandsFromFile, namesFromFile } from './names.ts'
import { fromFile } from './official-list.ts'

import type { CatalogueEntry, Spelling } from './catalogue.ts'

export { medicineKinds } from './kind.ts'

export type { CatalogueEntry, KnownName } from './catalogue.ts'
export type { MedicineKind } from './kind.ts'

const read = (name: string): string =>
  readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8')

const linesOf = (name: string): string[] => read(name).trimEnd().split('\n')

const several = (cell = ''): string[] => cell.split('|').filter(Boolean)

const readSpellings = (): Spelling[] =>
  linesOf('spellings.tsv')
    .slice(1)
    .map((line) => {
      const [names, en, ckb, ar] = line.split('\t')
      return { names: several(names), en: several(en), ckb: several(ckb), ar: several(ar) }
    })

/** Every medicine on the official list, ready for the catalogue. */
export const readCatalogue = (): CatalogueEntry[] =>
  buildCatalogue(fromFile(read('official.tsv')), linesOf('controlled.txt'), {
    spellings: readSpellings(),
    substances: namesFromFile(read('names.tsv')),
    brands: brandsFromFile(read('brands.tsv')),
    careful: linesOf('careful.txt'),
  })

/** All names by which people may ask for a medicine that nobody can ask for here (INV-09). */
export const readControlledNames = (): string[] => [
  ...linesOf('controlled.txt'),
  ...linesOf('controlled-brands.txt'),
  // The registers of two countries miss some that everybody knows, such as Valium.
  ...linesOf('controlled-by-hand.tsv')
    .slice(1)
    .map((line) => line.split('\t')[0] ?? ''),
  ...namesOfControlled(
    readCatalogue(),
    namesFromFile(read('names.tsv')),
    controlledCheck(linesOf('controlled.txt')),
  ),
]

/** Where the list comes from and when it was read. */
export const readSource = (): { readonly source: string; readonly readOn: string } =>
  JSON.parse(read('official.json')) as { source: string; readOn: string }
