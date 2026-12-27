import { controlledCheck } from './controlled.ts'
import { families, isNamedByOnePart, withoutWrapping } from './family.ts'
import { kindOf } from './kind.ts'
import { linesByProduct, productOf, sumOf } from './leads-to.ts'
import { isUsable } from './official-list.ts'
import { productKey } from './product.ts'
import { substancesOfLine } from './substances.ts'

import type { Family } from './family.ts'
import type { MedicineKind } from './kind.ts'
import type { Brand, SubstanceName } from './names.ts'
import type { OfficialMedicine } from './official-list.ts'

/** Other ways to write an official name, for searching only. */
export interface Spelling {
  /** How the agency begins to write the ingredients, in one or more ways. */
  readonly names: readonly string[]
  readonly en: readonly string[]
  readonly ckb: readonly string[]
  readonly ar: readonly string[]
}

/** A name that people use for a medicine of the official list, for searching only. */
export interface KnownName {
  readonly language: 'en' | 'ckb' | 'ar'
  /** `ingredient` names only one part of a mixture, and never the whole medicine (H-01). */
  readonly kind: 'spelling' | 'ingredient' | 'brand'
  readonly name: string
  /** Whether a pharmacist has confirmed it (NFR-SAF-03). */
  readonly checked: boolean
}

export interface Names {
  /** The spellings of the authors. Drafts. */
  readonly spellings: readonly Spelling[]
  /** Arabic and Kurdish names of single substances. */
  readonly substances: readonly SubstanceName[]
  readonly brands: readonly Brand[]
  /** Small differences matter for these, so their brands wait for a pharmacist (DR-06b, TBD-09). */
  readonly careful: readonly string[]
}

/** An official medicine with what the system adds to it. */
export interface CatalogueEntry extends OfficialMedicine {
  readonly kind: MedicineKind
  readonly controlled: boolean
  readonly family: Family
  readonly names: readonly KnownName[]
}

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
  names: Names,
): CatalogueEntry[] {
  const isControlled = controlledCheck(controlledNames)
  const namesOf = knownNames(official, names)
  const usable = official.filter((medicine) => isUsable(medicine))
  const familyOf = families(usable)
  const entries = usable.map((medicine) => ({
    ...medicine,
    strength: strengthOnly(medicine),
    kind: kindOf(medicine),
    controlled: isControlled(medicine),
    family: familyOf(medicine),
    names: namesOf(medicine),
  }))
  // The agency lists some medicines more than once, with other codes. The first one stays.
  const key = ({ name, strength, route, form }: CatalogueEntry): string =>
    [name, strength, route, form].join('\t').toLowerCase().replaceAll(' ', '')
  const firsts = new Map(entries.toReversed().map((entry) => [key(entry), entry]))
  return entries.filter((entry) => firsts.get(key(entry)) === entry)
}

/** Every other name of a medicine, each once. */
function knownNames(
  official: readonly OfficialMedicine[],
  { spellings, substances, brands, careful }: Names,
): (medicine: OfficialMedicine) => KnownName[] {
  const lines = linesByProduct(official.filter((medicine) => isUsable(medicine)))
  const bySubstance = new Map(substances.map((name) => [name.substance, name]))
  const byProduct = Map.groupBy(brands, (brand) => productKey(brand))
  const languages = ['ckb', 'ar'] as const

  return (medicine) => {
    const found: KnownName[] = []
    const spelled = spellings.find((spelling) => isSame(spelling, medicine.name))
    // The agency calls insulin glargine with lixisenatide only "insulin glargine" (H-01).
    const spelledKind = isNamedByOnePart(medicine) ? 'ingredient' : 'spelling'
    for (const language of ['en', ...languages] as const) {
      for (const name of spelled?.[language] ?? []) {
        found.push({ language, kind: spelledKind, name, checked: false })
      }
    }
    const product = productOf(medicine)
    if (!product) return found
    const parts = withoutWrapping(product.substances).split(' + ')
    const kind = parts.length > 1 ? 'ingredient' : 'spelling'
    for (const each of parts) {
      const known = bySubstance.get(each)
      for (const language of languages) {
        for (const name of known?.[language] ?? []) {
          found.push({ language, kind, name, checked: known?.checked !== '' })
        }
      }
    }
    const words = product.substances.split(' ')
    const sum = sumOf(lines.get(productKey(product)) ?? [])
    for (const { brand: name, lines: checkedLines, checked } of byProduct.get(
      productKey(product),
    ) ?? []) {
      // A check counts only for the lines that the person has seen.
      const isChecked = checked !== '' && checkedLines === sum
      if (isChecked || !careful.some((word) => words.includes(word))) {
        found.push({ language: 'en', kind: 'brand', name, checked: isChecked })
      }
    }
    return [...new Map(found.map((name) => [`${name.language} ${name.name}`, name])).values()]
  }
}

/**
 * The substances of the medicines that are blocked, in all languages. A substance that another
 * medicine contains without being blocked is not among them.
 */
export function namesOfControlled(
  catalogue: readonly CatalogueEntry[],
  substances: readonly SubstanceName[],
  isControlled: (medicine: Pick<OfficialMedicine, 'code' | 'name' | 'strength'>) => boolean,
): string[] {
  const contents = (entries: readonly CatalogueEntry[]): string[][] =>
    entries.flatMap((entry) => {
      const said = substancesOfLine(entry.name, entry.strength)
      return said ? [said.split(' + ')] : []
    })
  const free = new Set(contents(catalogue.filter(({ controlled }) => !controlled)).flat())
  const alone = contents(catalogue.filter(({ controlled }) => controlled))
    .filter(({ length }) => length === 1)
    .flat()
  const blocked = new Set(alone.filter((substance) => !free.has(substance)))
  const other = substances.filter(
    ({ substance }) =>
      blocked.has(substance) || isControlled({ code: '', name: substance, strength: '' }),
  )
  return [...blocked, ...other.flatMap(({ ar, ckb }) => [...ar, ...ckb])]
}
