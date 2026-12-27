import { expect, it } from 'vitest'

import { questionOf, without, withWanted } from './wanted'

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
