import { describe, expect, it } from 'vitest'

import { DEFAULT_PARAMETERS, fakeTime } from '@/shared-kernel/testing/kernel-fakes.js'

import { AlertReachQuery } from './alert-reach.js'

import type { AlertReach } from './alert-reach.js'
import type { PushGateway } from '@/modules/notification/application/ports/push-gateway.js'
import type { PharmacyAlerts } from '@/modules/pharmacy/index.js'

const NOW = '2027-01-09T12:00:00.000Z'
const ago = (minutes: number): Date => new Date(Date.parse(NOW) - minutes * 60_000)

interface Facts {
  /** In minutes. Null: closed. */
  readonly openFor?: number | null
  /** How long ago its newest check was written. Null: none was. */
  readonly checked?: number | null
  readonly serverKey?: string | null
  /** For each person with a device: does one of them work? */
  readonly works?: readonly boolean[]
  readonly workingHours?: number
}

/** One pharmacy, number 7. */
function queryOf({
  openFor = 60,
  checked = openFor,
  serverKey = 'key',
  works = [],
  workingHours = 24,
}: Facts): AlertReachQuery {
  const owners = new Map(works.map((each, index) => [`person ${index}`, each]))
  const pharmacies: Partial<PharmacyAlerts> = {
    listOpen: async () =>
      openFor === null ? [] : [{ id: 'one', number: 7, since: ago(openFor), until: ago(-60) }],
    staffOfEach: async () => new Map([['one', ['without a device', ...owners.keys()]]]),
  }
  const values = { ...DEFAULT_PARAMETERS, workingHours }
  return new AlertReachQuery(
    pharmacies as PharmacyAlerts,
    {
      listOwners: async () => owners,
      listChecks: async () => new Map(checked === null ? [] : [['one', ago(checked)]]),
    },
    { serverKey } as PushGateway,
    { current: async () => values, at: async () => values },
    fakeTime(NOW),
  )
}

describe('FR-PHA-037 whether alerts reach an open pharmacy', () => {
  const cases: [string, Facts, AlertReach][] = [
    ['no device gets any', { works: [false, false] }, 'silent'],
    ['one of two does', { works: [false, true] }, 'works'],
    ['nobody has a device', {}, 'none'],
    ['it is closed', { works: [false], openFor: null }, 'unknown'],
    ['it has just opened, without a device', { openFor: 0 }, 'none'],
    ['the check can still come back', { works: [false], openFor: 9 }, 'unknown'],
    ['the check had its time', { works: [false], openFor: 10 }, 'silent'],
    ['the server was away at the opening', { works: [false], checked: 9 }, 'unknown'],
    [
      'the server was away, and the late check had its time',
      { works: [false], checked: 10 },
      'silent',
    ],
    ['no check was written at all', { works: [false], checked: null }, 'silent'],
    ['this server sends none', { works: [false], serverKey: null }, 'unknown'],
    // The proof of the first check has just become too old, and the second is on its way.
    [
      'P-61 is 12 hours',
      { works: [false], openFor: 12 * 60 + 9, checked: 12 * 60, workingHours: 12 },
      'unknown',
    ],
    [
      'P-61 is 12 hours, and later',
      { works: [false], openFor: 12 * 60 + 10, checked: 12 * 60, workingHours: 12 },
      'silent',
    ],
  ]
  it.each(cases)('%s', async (_what, facts, reach) => {
    const query = queryOf(facts)
    expect(await query.at('one')).toBe(reach)
    expect(await query.listUnreached()).toEqual(reach === 'silent' || reach === 'none' ? [7] : [])
  })
})
