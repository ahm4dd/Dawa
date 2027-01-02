import { describe, expect, it } from 'vitest'

import { questionOf, stillWanted, withEarlier, without, withWanted } from './wanted'

const wanted = (id: string, packs: number) => ({
  medicine: { id, name: '', strength: '', form: 'tablet' as const, officialForm: '', route: '' },
  packs,
})

const typed = (name: string, packs: number) => ({
  medicine: null,
  typed: { name, strength: '20 mg', form: null },
  packs,
})

it('FR-REQ-003 the same medicine again changes its number and keeps its place', () => {
  const list = [wanted('a', 1), wanted('b', 2)]
  expect(withWanted(list, wanted('a', 3))).toEqual([wanted('a', 3), wanted('b', 2)])
  expect(withWanted(list, wanted('c', 1))).toHaveLength(3)
})

it('FR-REQ-017 a typed name has one row, however its letters are written', () => {
  const list = [wanted('a', 1), typed('Zorvaqil', 1)]
  expect(withWanted(list, typed('ZORVAQIL', 3))).toEqual([wanted('a', 1), typed('ZORVAQIL', 3)])
  expect(without(list, typed('zorvaqil', 9))).toEqual([wanted('a', 1)])
  expect(questionOf(list)).toEqual({
    lines: [
      { medicineId: 'a', packs: 1 },
      { typed: { name: 'Zorvaqil', strength: '20 mg', form: null }, packs: 1 },
    ],
  })
})

describe('FR-REQ-017 which line of the question an error means', () => {
  const list = [typed('Zorvaqil', 1), wanted('a', 1), typed('Salbutamol', 2)]
  const question = questionOf(list)

  it('finds a name and a medicine of the list, also at the first place', () => {
    expect(stillWanted(list, question, 0)).toBe(list[0])
    expect(stillWanted(list, question, 1)).toBe(list[1])
  })

  it('finds it after other rows have gone and the number is another one', () => {
    const now = [typed('Salbutamol', 5)]
    expect(stillWanted(now, question, 2)).toBe(now[0])
  })

  it('tells what was taken off the list from what no line was named for', () => {
    expect(stillWanted([], question, 2)).toBeNull()
    expect(stillWanted(list, question, undefined)).toBeUndefined()
    expect(stillWanted(list, question, 9)).toBeUndefined()
    expect(stillWanted(list, undefined, 0)).toBeUndefined()
  })
})

const line = (each: ReturnType<typeof wanted> | ReturnType<typeof typed>) => ({
  id: 'x',
  typed: null,
  ...each,
})

describe('FR-REQ-015 the medicines of an earlier request', () => {
  const deleted = { id: 'y', medicine: null, typed: null, packs: 1 }

  it('come back with their numbers', () => {
    const lines = [line(wanted('a', 2)), line(typed('Zorvaqil', 3))]
    expect(withEarlier([], lines, new Set(['a']))).toEqual({
      list: [wanted('a', 2), typed('Zorvaqil', 3)],
      leftOut: 0,
    })
  })

  it('without those that are gone, or whose typed name was deleted', () => {
    const lines = [line(wanted('a', 2)), line(wanted('b', 1)), deleted]
    expect(withEarlier([], lines, new Set(['b']))).toEqual({ list: [wanted('b', 1)], leftOut: 2 })
  })

  it('add to what is chosen already, and change nothing there', () => {
    const list = [wanted('c', 1), wanted('a', 5)]
    const lines = [line(wanted('a', 2)), line(wanted('b', 1))]
    expect(withEarlier(list, lines, new Set(['a', 'b']))).toEqual({
      list: [...list, wanted('b', 1)],
      leftOut: 0,
    })
  })
})
