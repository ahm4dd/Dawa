import { expect, it } from 'vitest'

import { INVITATION_MINUTES, minutesAfter } from './deadlines.js'

it('counts in whole minutes, and an invitation lasts three days (P-36)', () => {
  const noon = new Date('2027-01-09T12:00:00Z')
  expect(minutesAfter(noon, 90)).toEqual(new Date('2027-01-09T13:30:00Z'))
  expect(minutesAfter(noon, INVITATION_MINUTES)).toEqual(new Date('2027-01-12T12:00:00Z'))
})
