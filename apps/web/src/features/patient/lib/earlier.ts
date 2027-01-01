import type { Activity } from './request-state'

/** Which of the earlier requests somebody wants to see. */
export const EARLIER_KINDS = ['all', 'collected', 'not'] as const

export interface EarlierSearch {
  readonly text: string
  readonly kind: (typeof EARLIER_KINDS)[number]
  /** How many are shown, so that the way back leads to the same place. */
  readonly rows: number
}

/** More rows than anybody reads at once would only make an old phone slow. */
export const ROWS_AT_ONCE = 50
export const NOTHING_SEARCHED: EarlierSearch = { text: '', kind: 'all', rows: ROWS_AT_ONCE }

/** Each request once. The first list is asked for after every change, so it knows more. */
export function withOlder(live: readonly Activity[], older: readonly Activity[]): Activity[] {
  const known = new Set(live.map(({ request }) => request.id))
  return [...live, ...older.filter(({ request }) => !known.has(request.id))]
}

/**
 * Letters that keyboards write differently, or that an Arabic one does not have, and that a reader
 * takes for the same. As `catalogue.same_letters` in the database.
 */
const SAME_LETTERS = new Map(
  Object.entries({
    ا: 'أإآ',
    ب: 'پ',
    ج: 'چ',
    ز: 'ژ',
    ف: 'ڤ',
    ي: 'ئىێی',
    ک: 'كگ',
    ه: 'ةەھ',
    و: 'ؤۆ',
    ر: 'ڕ',
    ل: 'ڵ',
  }).flatMap(([letter, others]) => [...others].map((other) => [other, letter] as const)),
)

const OTHERS = new RegExp(`[${[...SAME_LETTERS.keys()].join('')}]`, 'gu')
const DIGITS = /[٠-٩۰-۹]/gu
const MARKS = /[\p{Mn}\u0640\u200C\u200D]/gu

/** The words of a text. Letters and digits stand apart: "500mg" is also "500 mg". */
function wordsOf(text: string): string[] {
  const simple = text
    .normalize('NFKC')
    .replaceAll(OTHERS, (letter) => SAME_LETTERS.get(letter) ?? letter)
    .normalize('NFKD')
    .replaceAll(MARKS, '')
    .replaceAll(DIGITS, (digit) => String((digit.codePointAt(0) ?? 0) % 16))
    .toLowerCase()
  return simple.match(/\d+|\p{L}+/gu) ?? []
}

/** A part of a word is enough. A number has to be the whole one: pharmacy 1 is not pharmacy 12. */
const isIn = (words: readonly string[], wanted: string): boolean =>
  /^\d/u.test(wanted) ? words.includes(wanted) : words.some((word) => word.includes(wanted))

/**
 * What a request can be found by: its medicines, also those that a pharmacy offered or gave, its
 * pharmacies and its reference. Only real texts: the words for a typed name whose text was deleted
 * would find all of them.
 */
function textsOf(
  { request, reservations, ended }: Activity,
  nameOfPharmacy: (number: number) => string,
): string[] {
  const offered = request.offers.flatMap(({ lines }) =>
    lines.flatMap((line) => line.offered?.medicine ?? []),
  )
  const medicines = [
    ...request.lines.flatMap(({ medicine, typed }) => medicine ?? typed ?? []),
    ...offered,
    ...reservations.flatMap((each) => each.medicines.map(({ medicine }) => medicine)),
  ]
  const pharmacies = [...request.offers, ...request.earlierOffers, ...reservations, ...ended].map(
    ({ pharmacy }) => nameOfPharmacy(pharmacy.number),
  )
  return [
    request.reference,
    ...medicines.map(({ name, strength }) => [name, strength].join(' ')),
    ...pharmacies,
  ]
}

/** Whether the patient reserved something there. An offer alone does not count. */
export const wasAt = ({ reservations, ended }: Activity, pharmacyId: string): boolean =>
  [...reservations, ...ended].some(({ pharmacy }) => pharmacy.id === pharmacyId)

const isCollected = ({ reservations }: Activity): boolean =>
  reservations.some(({ state }) => state === 'collected')

/**
 * The requests in which one text has all the words: "pharmacy 2" finds no request of pharmacy 1 for
 * 2 medicines. This happens on the phone. What somebody looks for says a lot about them, so the
 * server never hears it.
 */
export function searched(
  all: readonly Activity[],
  { text, kind }: Pick<EarlierSearch, 'text' | 'kind'>,
  nameOfPharmacy: (number: number) => string,
): Activity[] {
  const wanted = wordsOf(text)
  return all.filter(
    (each) =>
      (kind === 'all' || isCollected(each) === (kind === 'collected')) &&
      (wanted.length === 0 ||
        textsOf(each, nameOfPharmacy).some((known) => {
          const words = wordsOf(known)
          return wanted.every((word) => isIn(words, word))
        })),
  )
}
