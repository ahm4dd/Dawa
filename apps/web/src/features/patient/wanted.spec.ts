import { expect, it } from 'vitest'

import { withWanted } from './wanted'

const wanted = (id: string, packs: number) => ({
  medicine: { id, name: '', strength: '', form: 'tablet' as const, officialForm: '', route: '' },
  packs,
})

it('FR-REQ-003 the same medicine again changes its number and keeps its place', () => {
  const list = [wanted('a', 1), wanted('b', 2)]
  expect(withWanted(list, wanted('a', 3))).toEqual([wanted('a', 3), wanted('b', 2)])
  expect(withWanted(list, wanted('c', 1))).toHaveLength(3)
})
