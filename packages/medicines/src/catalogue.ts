import { controlledCheck } from './controlled.ts'
import { kindOf } from './kind.ts'
import { isUsable } from './official-list.ts'

import type { MedicineKind } from './kind.ts'
import type { OfficialMedicine } from './official-list.ts'

/** Other ways to write an official name, for searching only. */
export interface Spelling {
  /** How the agency begins to write the ingredients, in one or more ways. */
  readonly names: readonly string[]
  readonly en: readonly string[]
  readonly ckb: readonly string[]
  readonly ar: readonly string[]
}

export type Spellings = Omit<Spelling, 'names'>

/** An official medicine with what the system adds to it. */
export interface CatalogueEntry extends OfficialMedicine {
  readonly kind: MedicineKind
  readonly controlled: boolean
  readonly spellings: Spellings
}

const NO_SPELLINGS: Spellings = { en: [], ckb: [], ar: [] }

const ingredients = (name: string): string[] =>
  name
    .toLowerCase()
    .split(/\+| and /u)
    .map((part) => `${part.replaceAll(/[^a-z\d]+/gu, ' ').trim()} `)

/** The same ingredients, in any order, and no others. */
function isSame(spelling: Spelling, official: string): boolean {
  const found = ingredients(official)
  return spelling.names
    .map((name) => ingredients(name))
    .some(
      (wanted) =>
        wanted.length === found.length &&
        wanted.every((start) => found.some((ingredient) => ingredient.startsWith(start))),
    )
}

/** The agency often repeats the name in the strength. Nothing else is shortened. */
function strengthOnly({ name, strength }: OfficialMedicine): string {
  if (strength === name) return ''
  if (!strength.toLowerCase().startsWith(`${name.toLowerCase()} `)) return strength
  const rest = strength.slice(name.length).trim()
  return /^\d/u.test(rest) ? rest : strength
}

export function buildCatalogue(
  official: readonly OfficialMedicine[],
  controlledNames: readonly string[],
  spellings: readonly Spelling[],
): CatalogueEntry[] {
  const isControlled = controlledCheck(controlledNames)
  const entries = official
    .filter((medicine) => isUsable(medicine))
    .map((medicine) => ({
      ...medicine,
      strength: strengthOnly(medicine),
      kind: kindOf(medicine),
      controlled: isControlled(medicine),
      spellings: spellings.find((spelling) => isSame(spelling, medicine.name)) ?? NO_SPELLINGS,
    }))
  // The agency lists some medicines more than once, with other codes. The first one stays.
  const key = ({ name, strength, route, form }: CatalogueEntry): string =>
    [name, strength, route, form].join('\t').toLowerCase().replaceAll(' ', '')
  const firsts = new Map(entries.toReversed().map((entry) => [key(entry), entry]))
  return entries.filter((entry) => firsts.get(key(entry)) === entry)
}
