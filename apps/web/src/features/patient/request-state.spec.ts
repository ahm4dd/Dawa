import { describe, expect, it } from 'vitest'

import { opensInTime, statusOf, stoppedAt } from './request-state'

import type { Activity } from './happenings'

const pharmacy = (number: number) => ({
  id: `p${number}`,
  number,
  address: { ckb: '', ar: '', en: '' },
  openings: [{ from: null, until: null }],
  phone: '',
})
const minutesAgo = (minutes: number): string =>
  new Date(Date.now() - minutes * 60_000).toISOString()
const offer = (number: number) => ({ pharmacy: pharmacy(number), answeredAt: minutesAgo(9) })

/** The patient had a code for pharmacy 2, which then stopped. */
const stopped = (minutes: number, request: Partial<Activity['request']> = {}): Activity => ({
  request: {
    id: 'r',
    medicine: { id: 'm', name: '', strength: '', form: 'tablet', officialForm: '', route: '' },
    packs: 1,
    askedAt: minutesAgo(minutes + 10),
    progress: { asked: 3, answered: 2 },
    offers: [offer(1)],
    withdrawn: [],
    answersUntil: '2999-01-01T00:00:00.000Z',
    expiresAt: '2999-01-01T00:00:00.000Z',
    closed: false,
    ended: false,
    ...request,
  },
  reservation: undefined,
  ended: [
    {
      id: 'e',
      requestId: 'r',
      pharmacy: { id: 'p2', number: 2 },
      state: 'stopped',
      reservedAt: minutesAgo(minutes + 5),
      setAsideAt: minutesAgo(minutes + 4),
      endedAt: minutesAgo(minutes),
    },
  ],
})
const status = (activity: Activity): string => statusOf(activity, new Date(), (key) => key)

const offered = (offers: Activity['request']['offers']): string =>
  status({ ...stopped(1, { offers }), ended: [] })

it('FR-RSP-025 says when everybody who has it is closed', () => {
  const closed = { ...offer(1), pharmacy: { ...pharmacy(1), openings: [] } }
  expect(offered([closed])).toBe('status.allClosed')
  expect(offered([closed, offer(2)])).toBe('status.offers')
})

it.each([
  [30, true],
  [90, false],
])('waiting makes sense if one opens in %i minutes: %s', (minutes, expected) => {
  const from = minutesAgo(-minutes)
  const closed = { ...offer(1), pharmacy: { ...pharmacy(1), openings: [{ from, until: null }] } }
  const { request } = stopped(1, { offers: [closed], expiresAt: minutesAgo(-60) })
  expect(opensInTime(request, new Date())).toBe(expected)
})

describe('FR-ADM-004 where the patient must not go', () => {
  it.each<[string, Partial<Activity['request']>]>([
    ['another pharmacy has it', {}],
    ['nobody else has it', { offers: [] }],
    ['the time is over', { offers: [], ended: true }],
    ['the patient has closed it', { offers: [], closed: true }],
  ])('is said before everything else, when %s', (_, request) => {
    expect(stoppedAt(stopped(1, request))?.number).toBe(2)
    expect(status(stopped(1, request))).toBe('patient.stopped')
  })

  it('is still said to whoever opens the app the next morning', () => {
    const overnight = stopped(8 * 60, { offers: [], ended: true })
    expect(status(overnight)).toBe('patient.stopped')
  })

  it('is not said any more when the pharmacy is back, or after a day', () => {
    expect(stoppedAt(stopped(1, { offers: [offer(1), offer(2)] }))).toBeUndefined()
    expect(stoppedAt(stopped(25 * 60))).toBeUndefined()
  })

  it('is not said once something else is reserved', () => {
    const reservation = {
      id: 'v',
      requestId: 'r',
      pharmacy: pharmacy(1),
      state: 'pending' as const,
      pickupCode: null,
      reservedAt: minutesAgo(0),
      setAsideAt: null,
      collectedAt: null,
    }
    expect(stoppedAt({ ...stopped(1), reservation })).toBeUndefined()
  })
})
