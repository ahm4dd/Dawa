import type { Parameter } from '@dawa/contracts'

/** In the order of what happens, and the ones that belong together beside each other. */
export const LIMIT_GROUPS = {
  requests: [
    'P-03',
    'P-63',
    'P-66',
    'P-05',
    'P-23',
    'P-11',
    'P-06',
    'P-07',
    'P-08',
    'P-53',
    'P-68',
  ],
  reservations: ['P-22', 'P-67', 'P-04', 'P-44', 'P-09', 'P-10a', 'P-10b', 'P-27'],
  pharmacies: ['P-35', 'P-34', 'P-45'],
  data: ['P-18a', 'P-71', 'P-69'],
} as const

type Group = keyof typeof LIMIT_GROUPS
type Known = (typeof LIMIT_GROUPS)[Group][number]
const KNOWN: ReadonlySet<string> = new Set(Object.values(LIMIT_GROUPS).flat())
export const isKnown = (id: string): id is Known => KNOWN.has(id)

/** A lower value deletes what is older. The others only hide it, and a higher value shows it again. */
export const DELETES_WHEN_LOWER: ReadonlySet<string> = new Set<Known>(['P-69'])

interface Shown {
  readonly group: Group | 'other'
  readonly limits: readonly Parameter[]
}

/** A limit that only a newer server knows stands at the end, without a name, and is not lost. */
export function grouped(all: readonly Parameter[]): Shown[] {
  const groups: Shown[] = Object.entries(LIMIT_GROUPS).map(([group, ids]) => ({
    group: group as Group,
    limits: ids.flatMap((id) => all.find((each) => each.id === id) ?? []),
  }))
  const other = all.filter(({ id }) => !isKnown(id))
  return [...groups, { group: 'other' as const, limits: other }].filter(
    ({ limits }) => limits.length > 0,
  )
}

/** The digits of Arabic and Kurdish keyboards, both beginning with zero. */
const DIGITS = ['٠١٢٣٤٥٦٧٨٩', '۰۱۲۳۴۵۶۷۸۹']

/** What somebody has typed, or null if it is not a whole number. */
export function typedNumber(text: string): number | null {
  const plain = [...text.trim()]
    .map((letter) => {
      const row = DIGITS.find((digits) => digits.includes(letter))
      return row ? String(row.indexOf(letter)) : letter
    })
    .join('')
  return /^\d{1,6}$/u.test(plain) ? Number(plain) : null
}
