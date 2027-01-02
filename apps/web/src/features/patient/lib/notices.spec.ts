import { describe, expect, it } from 'vitest'

import { doNotGoKey, pageOf, saysSame } from './notices'
import { progressOf, statusOf } from './request-state'

import type { Activity } from './request-state'

const at = '2999-01-01T00:00:00.000Z'
const minutesAgo = (minutes: number): string =>
  new Date(Date.now() - minutes * 60_000).toISOString()
const line = (id: string) => ({
  id,
  medicine: {
    id: `m-${id}`,
    name: id,
    strength: '',
    form: 'tablet' as const,
    officialForm: '',
    route: '',
  },
  typed: null,
  packs: 1,
})
const request: Activity['request'] = {
  id: 'r',
  reference: 'R-7KQ2M',
  lines: [line('a'), line('b')],
  askedAt: minutesAgo(20),
  progress: { asked: 3, answered: 0 },
  offers: [],
  earlierOffers: [],
  answersUntil: at,
  expiresAt: at,
  closed: false,
  ended: false,
}
const waiting: Activity = { request, reservations: [], ended: [] }
const called = (number: number) => ({ ckb: `P${number}`, ar: '', en: '' })

/** Pharmacy 1 has stopped with one medicine, and maybe pharmacy 3 with the other one. */
const failedAt = (number: number, lineId: string): Activity['ended'][number] => ({
  id: `e${number}`,
  requestId: 'r',
  lineIds: [lineId],
  pharmacy: { id: `p${number}`, number, name: called(number) },
  state: 'stopped',
  reservedAt: minutesAgo(9),
  setAsideAt: minutesAgo(8),
  endedAt: minutesAgo(1),
})
const stopped: Activity = { ...waiting, ended: [failedAt(1, 'a'), failedAt(3, 'b')] }
/** Pharmacy 1 has stopped, and the other medicine waits at pharmacy 2. */
const held: Activity = {
  request,
  reservations: [
    {
      id: 'v',
      requestId: 'r',
      lineIds: ['b'],
      medicines: [{ medicine: line('b').medicine, packs: 1, isKeptBack: false }],
      pharmacy: {
        id: 'p2',
        number: 2,
        name: called(2),
        address: { ckb: '', ar: '', en: '' },
        openings: [{ from: null, until: null }],
        phone: '',
      },
      state: 'confirmed',
      pickupCode: 'ABC234',
      reservedAt: minutesAgo(9),
      setAsideAt: minutesAgo(8),
      endsAt: null,
      remindAt: null,
      collectedAt: null,
    },
  ],
  ended: [failedAt(1, 'a')],
}

/** One medicine, which waits at pharmacy 2. All news about it have the same key. */
const single: Activity = { ...held, request: { ...request, lines: [line('b')] }, ended: [] }

const to = pageOf(waiting)
const warning = (number: number) =>
  ({ key: doNotGoKey('r', number), tune: 'problem', to, stays: true }) as const
const offer = { key: 'r offers', tune: 'good', to } as const
const ready = (number: number) => ({ key: `r at ${number}`, tune: 'reserved', to }) as const
const text = (key: string): string => key
const progress = (activity: Activity) => progressOf(activity, new Date(), text)
const status = (activity: Activity) => statusOf(activity, new Date(), text)

describe('FR-ADM-004 FR-RES-020 the bar is away only while the notice says the same', () => {
  it.each([
    ['news about the request, while it waits', offer, waiting, progress, true],
    ['no notice', undefined, waiting, progress, false],
    [
      'news about another request',
      { ...offer, to: '/patient/activity/x' },
      waiting,
      progress,
      false,
    ],
    ['the same warning', warning(1), stopped, status, true],
    ['a warning about another pharmacy', warning(3), stopped, status, false],
    ['a new offer in front of the warning', offer, stopped, status, false],
    ['a warning, while a code waits elsewhere', warning(1), held, progress, false],
    ['a new offer, while a code waits', offer, held, progress, false],
    ['the notice that it is ready', ready(2), held, progress, true],
    [
      'something else about that pharmacy',
      { ...ready(2), tune: 'good' as const },
      held,
      progress,
      false,
    ],
    ['ready, for the only medicine', { ...ready(2), key: 'r' }, single, progress, true],
    ['an offer, while the only medicine waits', { ...offer, key: 'r' }, single, progress, false],
  ])('%s', (_, notice, activity, says, expected) => {
    expect(saysSame(notice, activity, says(activity))).toBe(expected)
  })
})
