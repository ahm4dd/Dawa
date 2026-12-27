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
  ؤ: 'و',
  ۆ: 'و',
  ڕ: 'ر',
  ڵ: 'ل',
  ڤ: 'ف',
}

/** One spelling for everything that should count as the same. */
export function simplify(text: string): string {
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
 * nearly. `names` and `text` are simplified in the same way.
 */
export function controlledIn(
  names: readonly string[],
  text: string,
): 'named' | 'nearly named' | undefined {
  const typed = wordsOf(text.replaceAll('/', ' '))
  const inWords = ` ${typed.join(' ')} `
  const together = typed.join('')
  if (names.some((name) => inWords.includes(` ${name} `) || name.replaceAll(' ', '') === together))
    return 'named'
  const long = [...typed, together].filter((word) => word.length >= LONG)
  const isNear = names.some((name) => {
    const whole = name.replaceAll(' ', '')
    return long.some((word) =>
      Math.abs(whole.length - word.length) <= 1
        ? nearlyStartsWith(whole, word) || nearlyStartsWith(word, whole)
        : // An unfinished word. People rarely get the first letter wrong.
          whole[0] === word[0] && nearlyStartsWith(whole, word),
    )
  })
  return isNear ? 'nearly named' : undefined
}

export interface Searchable {
  readonly name: string
  readonly strength: string
  readonly officialForm: string
  /** How people write the name or a part of it, also in Kurdish and Arabic. */
  readonly spellings: readonly string[]
  readonly brands: readonly string[]
}

/** "500 mg" and "500mg" are the same. */
const joined = (text: string): string => text.replaceAll(/(\d)\s+(?=[a-z])/giu, '$1')

/** What was typed, as single words. */
export const wordsOf = (text: string): string[] => simplify(joined(text)).split(' ').filter(Boolean)

const allWords = (texts: readonly string[]): string[] => [
  ...new Set(texts.flatMap((text) => wordsOf(text))),
]

/** The words that a search may find, for the index in the database. */
export function searchKey(
  medicine: Pick<Searchable, 'name' | 'strength' | 'officialForm'>,
): string {
  return allWords([medicine.name, medicine.strength, medicine.officialForm]).join(' ')
}

/** From here on, a word fits only with a mistake. */
const WITH_MISTAKE = 2

interface Fit {
  /** How badly it fits; 0 is the best. */
  readonly total: number
  readonly isSimilar: boolean
  /** A typed word is only a part inside of another word: "valum" in durvalumab. */
  readonly isInside: boolean
  /** The brand that was typed, if it was one. */
  readonly brand?: string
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
  for (const word of typed) {
    const inName = distance(words, word) ?? Infinity
    // A name counts more than a form. A number belongs to a strength, wherever it is written.
    const inOthers = (distance(others, word) ?? Infinity) + (/^\d/u.test(word) ? 0 : 1)
    const best = Math.min(inName, inOthers)
    if (best === Infinity) return undefined
    total += best
    isInside ||= inName === 1 && inOthers > 1
    isSimilar ||= inName >= WITH_MISTAKE && inOthers > WITH_MISTAKE
  }
  // Among equals: the whole name, then one that begins with all that was typed, then with its
  // first word. Between those the medicine with fewer ingredients, and then the shorter name.
  const starts = names.map((name) => simplify(name))
  const all = typed.join(' ')
  const begins = (text = ''): boolean => starts.some((name) => name.startsWith(text))
  const order = starts.includes(all) ? 0 : begins(all) ? 0.25 : begins(typed[0]) ? 0.5 : 0.75
  const [first = ''] = names
  const mixture = Math.min(first.split('+').length - 1, 2) / 10
  const length = Math.min(wordsOf(first).length, 40) / 1000
  return { total: total + order + mixture + length, isSimilar, isInside }
}

/**
 * The best name of the medicine for what was typed. All words must belong to the same name:
 * "Panadol Cold" is not Panadol only because another brand of paracetamol is called "Cold".
 */
function bestFit(medicine: Searchable, typed: readonly string[]): Fit | undefined {
  const others = allWords([medicine.strength, medicine.officialForm])
  const own = fitOf([medicine.name, ...medicine.spellings], others, typed)
  const brands = medicine.brands.flatMap((brand) => {
    const fit = fitOf([brand], others, typed)
    return fit ? [{ ...fit, brand }] : []
  })
  return [...(own ? [own] : []), ...brands].toSorted((a, b) => a.total - b.total)[0]
}

export interface Ranked<T> {
  /** The best first, otherwise in the order they came in. */
  readonly medicines: readonly (T & { readonly brand?: string })[]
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
  const fitting = medicines
    .flatMap((medicine) => {
      const fit = bestFit(medicine, typed)
      return fit && !(mustBegin && (fit.isSimilar || fit.isInside)) ? [{ medicine, fit }] : []
    })
    .toSorted((a, b) => a.fit.total - b.fit.total)
  const exact = fitting.filter(({ fit }) => !fit.isSimilar)
  const areSimilar = exact.length === 0 && fitting.length > 0
  return {
    areSimilar,
    medicines: (areSimilar ? fitting : exact).map(({ medicine, fit: { brand } }) => ({
      ...medicine,
      ...(brand !== undefined && { brand }),
    })),
  }
}
