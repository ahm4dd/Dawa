import { expect, it } from 'vitest'

import { withOpened } from './finding'

import type { Opened } from './finding'

const opened = (id: string, brand?: string): Opened => ({
  id,
  title: id,
  form: 'tablet',
  ...(brand && { brand }),
})

it('keeps the last five medicines, the newest first, and each only once', () => {
  let all: Opened[] = []
  for (const id of ['1', '2', '3', '4', '5', '6', '3']) all = withOpened(all, opened(id))
  expect(all.map(({ id }) => id)).toEqual(['3', '6', '5', '4', '2'])
})

it('keeps one medicine once, whichever of its lines was opened', () => {
  expect(withOpened([opened('1')], { ...opened('2'), title: '1' })).toHaveLength(1)
})

it('keeps a brand beside the medicine itself', () => {
  expect(withOpened([opened('1')], opened('1', 'Panadol'))).toHaveLength(2)
})
