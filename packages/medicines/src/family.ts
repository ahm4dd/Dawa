import {
  COUNTS_IN_BRACKETS,
  substancesOf,
  substancesOfLine,
  wordsOfSubstances,
} from './substances.ts'

import type { OfficialMedicine } from './official-list.ts'

/**
 * One medicine to a patient: all lines with the same substances, in every strength and form. Not
 * the equivalence group of FR-CAT-002, whose members also share strength, form and route.
 */
export interface Family {
  /** The same for all lines of one medicine, and for no other medicine. */
  readonly key: string
  /** What a page of this medicine is called. */
  readonly title: string
}

/** The source names these beside the substances, but they are not a part of the medicine. */
const AROUND = new Set(
  `ampoule bottle calender colour dosse flavour flavours for injectable metered pack patch preparation
  q s sachet solvent sterile sweetner teaspoonfull to water`.split(/\s+/u),
)

export const withoutWrapping = (substances: string): string => {
  const parts = substances
    .split(' + ')
    .filter((part) => !part.split(' ').every((word) => AROUND.has(word)))
  return parts.length > 0 ? parts.join(' + ') : substances
}

const simple = (name: string): string =>
  name
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}.]+/gu, ' ')
    .trim()

/** A plus between two ingredients, and not the one of "Na+ 15 mmol". */
const plusesIn = (text: string): number =>
  text.replaceAll(/\b(?:na|k|ca|mg)\s?\++/giu, ' ').split('+').length

/** Not a part of a name, so substances with one of them are no title. */
const NO_NAME = new Set([
  ...AROUND,
  ...'also approx dose in inhalar nasal of releasing same the up'.split(' '),
])
const isReadable = (key: string): boolean =>
  key.split(' ').every((word) => word === '+' || (/^[^\d]{2,}$/u.test(word) && !NO_NAME.has(word)))

const AMOUNTS =
  /\d[\d.,\s-]*(?:million\s*)?(?:%|mg|mcg|g|gm|iu|i\.u\.?|ml|units?)(?![a-z])(?:\s*[/\\]\s*[\d.]*\s*(?:ml|gm?|dose)\b)?(?:\s*w\/[wv])?/giu
/** "Fexofenadine Hydrochloride 180mg" without the amount. */
const withoutAmounts = (name: string): string =>
  name
    .replaceAll(AMOUNTS, ' ')
    .replaceAll(/\((?:eq|or|[\s/,.+])*\)/gu, ' ')
    .replaceAll(/\s+/gu, ' ')
    .replace(/(?:\s(?:or|per|up to)|[\s,/\\+(-])+$/iu, '')
    .trim()

/** "Decanoate" in a strength, where the name does not say it: an injection that works for weeks. */
const depotOf = (name: string, strength: string): string[] => {
  const inName = new Set(wordsOfSubstances(name))
  return [...new Set(wordsOfSubstances(strength))].filter(
    (word) => COUNTS_IN_BRACKETS.has(word) && !inName.has(word),
  )
}

/** Whether the name is only one part of what is inside, and the strength says the rest (H-01). */
export function isNamedByOnePart(medicine: OfficialMedicine): boolean {
  const { name, strength } = medicine
  if (name.includes('+')) return false
  const parts = withoutWrapping(substancesOfLine(name, strength) ?? '').split(' + ')
  return parts.length > 1 ? parts.includes(substancesOf(name) ?? '') : otherPart(medicine) !== ''
}

/**
 * The medicine to which each line belongs. A line whose strength is not understood stays with its
 * name only if nothing in it points to another substance: the agency lists "insulin degludec 100 IU
 * + 3.6 mg liraglutide" as "insulin degludec" (H-01).
 */
export function families(
  official: readonly OfficialMedicine[],
): (medicine: OfficialMedicine) => Family {
  const known = new Set(
    official.flatMap(({ name, strength }) =>
      wordsOfSubstances(substancesOfLine(name, strength) ?? ''),
    ),
  )
  const keyOf = ({ name, strength }: OfficialMedicine): string => {
    const said = substancesOfLine(name, strength)
    if (said) return withoutWrapping(said)
    const own = substancesOf(name)
    const inName = new Set(wordsOfSubstances(own ?? ''))
    const isAlone =
      plusesIn(strength) <= plusesIn(name) &&
      wordsOfSubstances(strength).every(
        (word) => inName.has(word) || !(known.has(word) || COUNTS_IN_BRACKETS.has(word)),
      )
    // The sign keeps it apart from the substances that are understood.
    if (own && isAlone) return withoutWrapping(own)
    return `= ${[simple(withoutAmounts(name) || name), ...depotOf(name, strength)].join(' ')}`
  }
  const keys = new Map(official.map((medicine) => [medicine, keyOf(medicine)]))
  const titles = new Map(
    [...Map.groupBy(official, (medicine) => keys.get(medicine) ?? '')].map(([key, lines]) => [
      key,
      titleOf(key, lines),
    ]),
  )
  return (medicine) => {
    const key = keys.get(medicine) ?? keyOf(medicine)
    return { key, title: titles.get(key) ?? medicine.name }
  }
}

/**
 * The usual name in the words of the agency, if it says exactly what is inside. Otherwise the
 * substances: the agency lists haloperidol decanoate as "Haloperidol".
 */
function titleOf(key: string, lines: readonly OfficialMedicine[]): string {
  const names = lines.map(({ name }) => withoutAmounts(name)).filter(Boolean)
  const exact = names.filter((name) => withoutWrapping(substancesOf(name) ?? '') === key)
  const isUnclear = key.startsWith('= ')
  const title =
    usual(exact.filter((name) => isTrueForAll(name, key, lines))) ??
    usual(exact) ??
    (!isUnclear && isReadable(key) ? key : (usual(names) ?? lines[0]?.name ?? key))
  const other = isUnclear ? usual(lines.map((line) => otherPart(line))) : undefined
  const [first] = lines
  const depot = isUnclear && first ? depotOf(first.name, first.strength) : []
  // A misspelling of the agency. Everything else stays as it is written.
  const whole = [title.replace(/^insluin/iu, 'insulin'), ...depot].join(' ')
  const spelled = [whole, other].filter(Boolean).join(' + ')
  return spelled.charAt(0).toUpperCase() + spelled.slice(1)
}

const letters = (text: string): string[] => text.toLowerCase().match(/\p{L}+/gu) ?? []

/** "Fenofibrate Micronized" would be wrong above a line that is not micronized. */
function isTrueForAll(name: string, key: string, lines: readonly OfficialMedicine[]): boolean {
  const substances = new Set(letters(key))
  const more = letters(name).filter((word) => !substances.has(word))
  return lines.every((line) => {
    const said = new Set(letters(`${line.name} ${line.strength}`))
    return more.every((word) => said.has(word))
  })
}

/**
 * What only the strength says: "liraglutide" for "insulin degludec 100 IU + 3.6 mg liraglutide\\ml".
 * The medicine must not be called like its first substance alone (H-01).
 */
function otherPart({ name, strength }: OfficialMedicine): string {
  const parts = strength.split('+')
  if (plusesIn(strength) !== plusesIn(name) + 1) return ''
  const [words = ''] = withoutAmounts(parts.at(-1) ?? '').split(/[()\\/]/u)
  return /solvent|water|lidocaine|\d/iu.test(words) ? '' : words.trim()
}

/** The most frequent one, and the shortest of those. */
function usual(names: readonly string[]): string | undefined {
  const [first] = [...Map.groupBy(names, simple)].toSorted(
    ([a, x], [b, y]) => y.length - x.length || a.length - b.length || a.localeCompare(b),
  )
  return first?.[1][0]
}
