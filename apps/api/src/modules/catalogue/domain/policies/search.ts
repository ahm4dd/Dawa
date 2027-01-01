/** Letters that people use for each other in Arabic and Kurdish (FR-CAT-010, NFR-LOC-04). */
const SAME_LETTERS: Readonly<Record<string, string>> = {
  أ: 'ا',
  إ: 'ا',
  آ: 'ا',
  ئ: 'ا',
  ي: 'ی',
  ى: 'ی',
  ێ: 'ی',
  ك: 'ک',
  // Arabic writes Panadol as بانادول and Kurdish as پانادۆڵ.
  گ: 'ک',
  پ: 'ب',
  چ: 'ج',
  ژ: 'ز',
  ة: 'ه',
  ە: 'ه',
  ھ: 'ه',
  ؤ: 'و',
  ۆ: 'و',
  ڕ: 'ر',
  ڵ: 'ل',
  ڤ: 'ف',
  // Arabic and Persian digits: "٥٠٠" is 500.
  ...Object.fromEntries(
    [...'٠١٢٣٤٥٦٧٨٩', ...'۰۱۲۳۴۵۶۷۸۹'].map((digit, at) => [digit, `${at % 10}`]),
  ),
}

/** One spelling for everything that should count as the same. */
export function simplify(text: string): string {
  // Most names. The rest is slow, and one letter finds thousands of medicines (NFR-PERF-03).
  if (/^[ -~]*$/u.test(text))
    return text
      .toLowerCase()
      .replaceAll(/[^a-z\d./]+/gu, ' ')
      .trim()
  const letters = [...text.toLowerCase()].map((letter) => SAME_LETTERS[letter] ?? letter).join('')
  return letters
    .normalize('NFKD')
    .replaceAll(/[\p{M}\u0640\u200C\u200D]/gu, '')
    .replaceAll(/[^\p{L}\p{N}./]+/gu, ' ')
    .trim()
}

/** Whether `word` starts with `typed` after at most one mistake in a letter. */
function nearlyStartsWith(word: string, typed: string): boolean {
  let at = 0
  while (at < typed.length && word[at] === typed[at]) at += 1
  if (at === typed.length) return true
  const rest = typed.slice(at)
  return (
    word.startsWith(rest.slice(1), at + 1) || // wrong letter
    word.startsWith(rest, at + 1) || // missing letter
    word.startsWith(rest.slice(1), at) || // extra letter
    (rest.startsWith('f') && word.startsWith(`ph${rest.slice(1)}`, at)) || // "Glucofage"
    (rest.startsWith('ph') && word.startsWith(`f${rest.slice(2)}`, at))
  )
}

/** "phenobarbital" and "fenobarbital" begin with the same letter. */
const firstOf = (word: string): string | undefined => word.replace(/^ph/u, 'f')[0]

/**
 * For two words that differ by one letter in length at most. With another first letter and another
 * length there would be two mistakes: "forte" stands in many harmless names, and "nortem" is blocked.
 */
function isOneSlipAway(one: string, other: string): boolean {
  if (firstOf(one) !== firstOf(other) && one.length !== other.length) {
    return one.slice(1) === other || other.slice(1) === one
  }
  return nearlyStartsWith(one, other) || nearlyStartsWith(other, one)
}

/** From this length on, a word may have one mistake. */
export const LONG = 5

/** 0 is the best. Undefined means that the word does not fit. */
function distance(words: readonly string[], typed: string): number | undefined {
  if (words.some((word) => word.startsWith(typed))) return 0
  if (typed.length > 2 && words.some((word) => word.includes(typed))) return 1
  if (typed.length < LONG) return undefined
  const near = words.filter((word) => nearlyStartsWith(word, typed))
  if (near.length === 0) return undefined
  // People rarely get the first letter wrong.
  return near.some((word) => word[0] === typed[0]) ? 2 : 2.5
}

/**
 * Whether a text names a controlled medicine: with its whole name, anywhere in the text, or only
 * nearly. While somebody types, the beginning of a name is enough. `names` and `text` are simplified
 * in the same way. `harmless` words cannot be a slip of the pen: "vitamin" is one letter away from
 * "ketamine" in Arabic and Kurdish.
 */
export function controlledIn(
  names: readonly string[],
  text: string,
  {
    isFinished = false,
    harmless = new Set(),
  }: { readonly isFinished?: boolean; readonly harmless?: ReadonlySet<string> } = {},
): 'named' | 'nearly named' | undefined {
  const typed = wordsOf(text.replaceAll('/', ' '))
  const inWords = ` ${typed.join(' ')} `
  const together = typed.join('')
  if (names.some((name) => inWords.includes(` ${name} `) || name.replaceAll(' ', '') === together))
    return 'named'
  const doubtful = typed.filter((word) => !harmless.has(word))
  const long = [...doubtful, ...(doubtful.length > 0 ? [together] : [])].filter(
    (word) => word.length >= LONG,
  )
  const isNear = names.some((name) => {
    const whole = name.replaceAll(' ', '')
    return long.some((word) =>
      Math.abs(whole.length - word.length) <= 1
        ? isOneSlipAway(whole, word)
        : // An unfinished word. People rarely get the first letter wrong.
          !isFinished && whole[0] === word[0] && nearlyStartsWith(whole, word),
    )
  })
  return isNear ? 'nearly named' : undefined
}

export interface Searchable {
  /** The substances in their usual spelling: the agency also writes "insluin". */
  readonly family: string
  /** What is inside, where the official name does not say it. */
  readonly title: string
  readonly name: string
  readonly strength: string
  readonly officialForm: string
  /** How people write the name or a part of it, also in Kurdish and Arabic. */
  readonly spellings: readonly string[]
  /** The same for single parts of a mixture. */
  readonly ingredients: readonly string[]
  readonly brands: readonly string[]
}

/** "500 mg" and "500mg" are the same. */
const joined = (text: string): string => text.replaceAll(/(\d)\s+(?=[a-z])/giu, '$1')

/** What was typed, as single words. */
export const wordsOf = (text: string): string[] => simplify(joined(text)).split(' ').filter(Boolean)

/** What people write behind a name: units and forms, in three languages. */
const DETAILS = new Set(
  (
    'mg mcg µg g gram ml iu ملغ ملغم ملجم مجم مغ مل ملغرام غرام ملیگرام میلیگرام ملگم گرام ' +
    'tablet tablets tab tabs capsule capsules cap caps syrup ' +
    'أقراص قرص حبوب حبة كبسول كبسولة كبسولات شراب حەب کەپسول شەربەت'
  )
    .split(' ')
    .map((word) => simplify(word)),
)

/** "Metformin 500 mg tablets" is Metformin. For a name that somebody typed with its details. */
export const nameAlone = (text: string): string =>
  wordsOf(text)
    .filter((word) => /\p{L}/u.test(word) && !/\d/u.test(word) && !DETAILS.has(word))
    .join(' ')

interface SplitName {
  readonly simple: string
  readonly words: readonly string[]
}

/** More than all names of the list. Only a limit in case the list grows. */
const MOST_SPLIT = 100_000
const split = new Map<string, SplitName>()

/**
 * Each search looks at the same names, and one letter finds thousands of them (NFR-PERF-03). Only
 * for names of the list: what a person typed must not stay in the memory of the server.
 */
function splitName(name: string): SplitName {
  const known = split.get(name)
  if (known) return known
  const found = { simple: simplify(name), words: wordsOf(name) }
  if (split.size >= MOST_SPLIT) split.clear()
  split.set(name, found)
  return found
}

const allWords = (names: readonly string[]): string[] => [
  ...new Set(names.flatMap((name) => splitName(name).words)),
]

/** The words that a search may find, for the index in the database. */
export function searchKey(
  medicine: Pick<Searchable, 'name' | 'strength' | 'officialForm' | 'family'>,
): string {
  const { name, family, strength, officialForm } = medicine
  return allWords([name, family, strength, officialForm]).join(' ')
}

/** From here on, a word fits only with a mistake. */
const WITH_MISTAKE = 2

interface Fit {
  /** How badly it fits; 0 is the best. */
  readonly total: number
  readonly isSimilar: boolean
  /** A typed word is only a part inside of another word: "valum" in durvalumab. */
  readonly isInside: boolean
  /** A typed word is in the name, not only in the strength or the form. */
  readonly isNamed: boolean
}

/** Undefined if a typed word does not fit. `names` are the ways to write one single name. */
function fitOf(
  names: readonly string[],
  others: readonly string[],
  typed: readonly string[],
): Fit | undefined {
  const words = allWords(names)
  let total = 0
  let isSimilar = false
  let isInside = false
  let isNamed = false
  for (const word of typed) {
    const inName = distance(words, word) ?? Infinity
    // A name counts more than a form. A number belongs to a strength, wherever it is written.
    const inOthers = (distance(others, word) ?? Infinity) + (/^\d/u.test(word) ? 0 : 1)
    const best = Math.min(inName, inOthers)
    if (best === Infinity) return undefined
    total += best
    isNamed ||= inName !== Infinity
    isInside ||= inName === 1 && inOthers > 1
    isSimilar ||= inName >= WITH_MISTAKE && inOthers > WITH_MISTAKE
  }
  // Among equals: the whole name, then one that begins with all that was typed, then with its
  // first word. Then the shorter name.
  const starts = names.map((name) => splitName(name).simple)
  const all = typed.join(' ')
  const begins = (text = ''): boolean => starts.some((name) => name.startsWith(text))
  const order = starts.includes(all) ? 0 : begins(all) ? 0.25 : begins(typed[0]) ? 0.5 : 0.75
  const [first = ''] = names
  const length = Math.min(splitName(first).words.length, 40) / 1000
  return { total: total + order + length, isSimilar, isInside, isNamed }
}

/**
 * Between equals, the medicine with fewer ingredients. The agency also gives a mixture the name of
 * its first ingredient, and says the second one only in the strength (H-01).
 */
const mixtureOf = ({ title, strength }: Searchable): number =>
  Math.min(Math.max(title.split('+').length, strength.split('+').length) - 1, 2) / 10

/** How a medicine was found. */
export interface FoundBy {
  /** The brand that was typed, if it was one. */
  readonly brand?: string
  /** The Arabic or Kurdish name that was typed, if it was one. */
  readonly knownAs?: string
  /** The Arabic or Kurdish name of only one ingredient, if that was typed. */
  readonly ingredient?: string
}

/**
 * Every name of the medicine that fits what was typed. All words must belong to the same name:
 * "Panadol Cold" is not Panadol only because another brand of paracetamol is called "Cold".
 */
function fitsOf(medicine: Searchable, typed: readonly string[]): (Fit & FoundBy)[] {
  const others = allWords([medicine.strength, medicine.officialForm])
  const mixture = mixtureOf(medicine)
  const latin = [medicine.title, medicine.name, medicine.family]
  const { spellings, ingredients } = medicine
  const own = fitOf([...latin, ...spellings, ...ingredients], others, typed)
  const brands = medicine.brands.flatMap((brand) => {
    const fit = fitOf([brand], others, typed)
    return fit?.isNamed ? [{ ...fit, total: fit.total + mixture, brand }] : []
  })
  if (!own) return brands
  const isOther = spellings.length + ingredients.length > 0 && !fitOf(latin, others, typed)
  const bestOf = (names: readonly string[]): string | undefined =>
    names
      .flatMap((name) => {
        const fit = isOther ? fitOf([name], others, typed) : undefined
        return fit ? [{ name, total: fit.total }] : []
      })
      .toSorted((a, b) => a.total - b.total)[0]?.name
  const knownAs = bestOf(spellings)
  const ingredient = knownAs === undefined ? bestOf(ingredients) : undefined
  return [
    {
      ...own,
      total: own.total + mixture,
      ...(knownAs !== undefined && { knownAs }),
      ...(ingredient !== undefined && { ingredient }),
    },
    ...brands,
  ]
}

export interface Ranked<T> {
  /**
   * The best first, otherwise in the order they came in. A medicine is there once for each brand
   * that fits, because each is another box to the patient (FR-CAT-012).
   */
  readonly medicines: readonly (T & FoundBy)[]
  /** Nothing fits exactly, so these are only written in a similar way. */
  readonly areSimilar: boolean
}

/**
 * The medicines that fit what was typed. Similar names are often other medicines, so they are
 * never mixed with exact ones (H-01). `mustBegin` also leaves out similar names and those that only
 * hold a typed word somewhere inside.
 */
export function rank<T extends Searchable>(
  medicines: readonly T[],
  text: string,
  { mustBegin = false }: { readonly mustBegin?: boolean } = {},
): Ranked<T> {
  const typed = wordsOf(text)
  if (typed.length === 0) return { medicines, areSimilar: false }
  const families = Map.groupBy(medicines, ({ family }) => family)
  const linesOf = ({ family }: T): number => families.get(family)?.length ?? 0
  const fitting = medicines
    .flatMap((medicine) => fitsOf(medicine, typed).map((fit) => ({ medicine, fit })))
    .filter(({ fit }) => !(mustBegin && (fit.isSimilar || fit.isInside)))
    // Between equals, the medicine of which there is more.
    .toSorted((a, b) => a.fit.total - b.fit.total || linesOf(b.medicine) - linesOf(a.medicine))
  const exact = fitting.filter(({ fit }) => !fit.isSimilar)
  const areSimilar = exact.length === 0 && fitting.length > 0
  return {
    areSimilar,
    medicines: (areSimilar ? fitting : exact).map(
      ({ medicine, fit: { brand, knownAs, ingredient } }) => ({
        ...medicine,
        ...(brand !== undefined && { brand }),
        ...(knownAs !== undefined && { knownAs }),
        ...(ingredient !== undefined && { ingredient }),
      }),
    ),
  }
}

/** One row of the results, with its best line in front. */
export interface Row<T> {
  readonly best: T
  readonly lines: readonly T[]
}

/** Puts the lines of one medicine and one brand together, in the place of the best line. */
export function rowsOf<T extends FoundBy & { readonly family: string }>(
  found: readonly T[],
): Row<T>[] {
  const groups = Map.groupBy(found, ({ family, brand = '' }) => `${family}\t${brand}`)
  return [...groups.values()].flatMap((lines) => {
    const [best] = lines
    return best ? [{ best, lines }] : []
  })
}
