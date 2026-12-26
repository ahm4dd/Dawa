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

/** Whether `word` starts with `typed` after at most one wrong, missing or extra letter. */
function nearlyStartsWith(word: string, typed: string): boolean {
  let at = 0
  while (at < typed.length && word[at] === typed[at]) at += 1
  if (at === typed.length) return true
  const rest = typed.slice(at)
  return (
    word.startsWith(rest.slice(1), at + 1) || // wrong letter
    word.startsWith(rest, at + 1) || // missing letter
    word.startsWith(rest.slice(1), at) // extra letter
  )
}

/** From this length on, a word may have one mistake. */
export const LONG = 5

/** 0 is the best. Undefined means that the word does not fit. */
function distance(words: readonly string[], typed: string): number | undefined {
  if (words.some((word) => word.startsWith(typed))) return 0
  if (typed.length > 2 && words.some((word) => word.includes(typed))) return 1
  if (typed.length >= LONG && words.some((word) => nearlyStartsWith(word, typed))) return 2
  return undefined
}

export interface Searchable {
  readonly name: string
  readonly strength: string
  readonly officialForm: string
  /** How people write the name in Kurdish and Arabic. */
  readonly spellings: readonly string[]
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

/** How badly the medicine fits; 0 is the best. Undefined means that it does not fit. */
function misfit(medicine: Searchable, typed: readonly string[]): number | undefined {
  const names = allWords([medicine.name, ...medicine.spellings])
  const others = allWords([medicine.strength, medicine.officialForm])
  let total = 0
  for (const word of typed) {
    const inName = distance(names, word) ?? Infinity
    // A name counts more than a form. A number belongs to a strength, wherever it is written.
    const inOthers = (distance(others, word) ?? Infinity) + (/^\d/u.test(word) ? 0 : 1)
    const best = Math.min(inName, inOthers)
    if (best === Infinity) return undefined
    total += best
  }
  // Among equals: a name that begins with all that was typed, then with its first word, and then
  // one without other ingredients.
  const starts = [medicine.name, ...medicine.spellings].map((name) => simplify(name))
  const begins = (text = ''): boolean => starts.some((name) => name.startsWith(text))
  const order = begins(typed.join(' ')) ? 0 : begins(typed[0]) ? 0.25 : 0.5
  return total + order + Math.min(allWords([medicine.name]).length, 20) / 100
}

/** The medicines that fit what was typed, the best first, otherwise in the order they came in. */
export function rank<T extends Searchable>(medicines: readonly T[], text: string): T[] {
  const typed = wordsOf(text)
  if (typed.length === 0) return [...medicines]
  return medicines
    .flatMap((medicine) => {
      const total = misfit(medicine, typed)
      return total === undefined ? [] : [{ medicine, total }]
    })
    .toSorted((a, b) => a.total - b.total)
    .map(({ medicine }) => medicine)
}
