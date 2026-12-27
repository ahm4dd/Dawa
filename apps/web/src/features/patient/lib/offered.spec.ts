import { describe, expect, it } from 'vitest'

import { acceptedIn, changedBy, chosenOf, hasNews, toRead } from './offered'

import type { OfferedLine } from './offered'

const medicine = (id: string) => ({
  id,
  name: id,
  strength: '',
  form: 'tablet' as const,
  officialForm: '',
  route: '',
})
/** Three packs of it were asked for. */
const listed = (id: string, packs = 3): OfferedLine => ({
  id,
  medicine: medicine(`m-${id}`),
  typed: null,
  packs: 3,
  isReserved: false,
  ...(packs === 3
    ? { answer: 'available', offered: null }
    : { answer: 'partial', offered: { medicine: medicine(`m-${id}`), packs } }),
})
const typed = (id: string, meant: string): OfferedLine => ({
  id,
  medicine: null,
  typed: { name: 'Zorvaqil', strength: null, form: null },
  packs: 3,
  isReserved: false,
  answer: 'alternative',
  offered: { medicine: medicine(meant), packs: 3 },
})
const ids = (lines: readonly OfferedLine[]): string[] => lines.map(({ id }) => id)

describe('FR-RES-003 what the patient reserves is what they have read', () => {
  it.each([
    ['fewer packs', listed('a', 2), listed('a', 1), true],
    ['fewer packs than all', listed('a'), listed('a', 2), true],
    ['more packs', listed('a', 1), listed('a', 2), true],
    ['all packs after all', listed('a', 2), listed('a'), true],
    ['another medicine for a typed name', typed('a', 'x'), typed('a', 'y'), true],
    ['the same again', listed('a', 2), listed('a', 2), false],
  ])('of one medicine, with %s: %s', (_, before, after, expected) => {
    expect(hasNews([after], toRead([before], 1), 1)).toBe(expected)
  })

  it.each([
    [listed('a', 2), listed('a')],
    [listed('a'), listed('a', 2)],
    [listed('a', 2), listed('a', 1)],
  ])('of several medicines, one that was taken out stays out', (before, after) => {
    const changed = changedBy([before, listed('b')], ['b'])
    expect(ids(chosenOf([before, listed('b')], changed, 2))).toEqual(['b'])
    expect(ids(chosenOf([after, listed('b')], changed, 2))).toEqual(['b'])
    expect(hasNews([after, listed('b')], toRead([before, listed('b')], 2), 2)).toBe(true)
  })

  it('a tick for a chosen medicine does not count for the next one, so nobody has to ask', () => {
    const before = [typed('a', 'x'), listed('b')]
    const after = [typed('a', 'y'), listed('b')]
    expect(ids(chosenOf(before, [], 2))).toEqual(['b'])
    const changed = changedBy(before, ['a', 'b'])
    expect(ids(chosenOf(before, changed, 2))).toEqual(['a', 'b'])
    expect(ids(chosenOf(after, changed, 2))).toEqual(['b'])
    expect(hasNews(after, toRead(before, 2), 2)).toBe(false)
  })

  it('asks for nothing when a medicine is gone, or one comes exactly as asked for', () => {
    const read = toRead([listed('a'), listed('b')], 3)
    expect(hasNews([listed('b')], read, 3)).toBe(false)
    expect(hasNews([listed('a'), listed('b'), listed('c')], read, 3)).toBe(false)
    expect(hasNews([listed('a'), listed('b'), listed('c', 1)], read, 3)).toBe(true)
  })

  it('names only what is not as asked for', () => {
    expect(acceptedIn([listed('a'), listed('b', 1), typed('c', 'x')])).toEqual([
      { lineId: 'b', medicineId: 'm-b', packs: 1 },
      { lineId: 'c', medicineId: 'x', packs: 3 },
    ])
  })
})
