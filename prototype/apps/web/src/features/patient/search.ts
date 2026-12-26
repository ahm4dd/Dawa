import type { ListedMedicine } from '@dawa/contracts'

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
const LONG = 5

/** 0 is the best. Undefined means that the word does not fit. */
function distance(words: readonly string[], typed: string): number | undefined {
  if (words.some((word) => word.startsWith(typed))) return 0
  if (typed.length > 2 && words.some((word) => word.includes(typed))) return 1
  if (typed.length >= LONG && words.some((word) => nearlyStartsWith(word, typed))) return 2
  return undefined
}

/** The medicines that fit what was typed, the best first, otherwise in their usual order. */
export function search(medicines: readonly ListedMedicine[], text: string): ListedMedicine[] {
  const typed = simplify(text).split(' ').filter(Boolean)
  return medicines
    .flatMap((medicine) => {
      const { name, strength, spellings } = medicine
      const words = [name, strength, ...spellings.ckb, ...spellings.ar]
        .flatMap((each) => simplify(each).split(' '))
        .filter(Boolean)
      const distances = typed.map((word) => distance(words, word))
      if (distances.includes(undefined)) return []
      return [{ medicine, total: distances.reduce<number>((sum, each) => sum + (each ?? 0), 0) }]
    })
    .toSorted((a, b) => a.total - b.total)
    .map(({ medicine }) => medicine)
}
