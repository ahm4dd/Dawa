import { parameterList } from '@dawa/contracts'
import { expect, it } from 'vitest'

import { toParameterList } from './parameter-mappers.js'

const row = { id: 'P-03', value: 60, standard: 60, least: 30, most: 720, unit: 'min' }

it('FR-ADM-021 says whether a change counts at once', () => {
  const list = toParameterList({
    version: 3,
    rows: [
      { ...row, mode: 'FIXED' },
      { ...row, id: 'P-05', unit: 'count', mode: 'LIVE' },
    ],
  })
  expect(parameterList.parse(list).parameters.map(({ isLive }) => isLive)).toEqual([false, true])
})

it('a unit without words is a fault of ours, and names no value', () => {
  expect(() =>
    toParameterList({ version: 3, rows: [{ ...row, unit: 'weeks', mode: 'FIXED' }] }),
  ).toThrow('No page knows the unit of P-03')
})
