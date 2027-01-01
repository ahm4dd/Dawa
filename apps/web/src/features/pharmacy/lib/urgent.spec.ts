import { describe, expect, it } from 'vitest'

import { mostUrgentFirst } from './urgent'

interface Item {
  readonly name: string
  readonly until: string | null
}

const until = (item: Item): string | null => item.until
const names = (items: readonly Item[]): string => items.map(({ name }) => name).join(' ')

describe('mostUrgentFirst', () => {
  it('puts first what ends first, and last what has no end', () => {
    const items = [
      { name: 'never', until: null },
      { name: 'late', until: '2027-01-01T12:00:00.000Z' },
      { name: 'soon', until: '2027-01-01T09:00:00.000Z' },
    ]
    expect(names(mostUrgentFirst(items, until))).toBe('soon late never')
    expect(names(items)).toBe('never late soon')
  })

  it('keeps the order of what ends at the same time', () => {
    const at = '2027-01-01T12:00:00.000Z'
    const items = [
      { name: 'one', until: at },
      { name: 'two', until: at },
    ]
    expect(names(mostUrgentFirst(items, until))).toBe('one two')
  })
})
