import { readFileSync } from 'node:fs'

import { buildCatalogue } from './catalogue.ts'
import { fromFile } from './official-list.ts'

import type { CatalogueEntry, Spelling } from './catalogue.ts'

export { medicineKinds } from './kind.ts'

export type { CatalogueEntry } from './catalogue.ts'
export type { MedicineKind } from './kind.ts'

const read = (name: string): string =>
  readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8')

const several = (cell = ''): string[] => cell.split('|').filter(Boolean)

const readSpellings = (): Spelling[] =>
  read('spellings.tsv')
    .trimEnd()
    .split('\n')
    .slice(1)
    .map((line) => {
      const [names, en, ckb, ar] = line.split('\t')
      return { names: several(names), en: several(en), ckb: several(ckb), ar: several(ar) }
    })

/** Every medicine on the official list, ready for the catalogue. */
export const readCatalogue = (): CatalogueEntry[] =>
  buildCatalogue(
    fromFile(read('official.tsv')),
    read('controlled.txt').trimEnd().split('\n'),
    readSpellings(),
  )

/** Where the list comes from and when it was read. */
export const readSource = (): { readonly source: string; readonly readOn: string } =>
  JSON.parse(read('official.json')) as { source: string; readOn: string }
