import { describe, expect, it } from 'vitest'

import {
  describeStep,
  openOffers,
  heldIn,
  opensInTime,
  packsOf,
  progressOf,
  statusOf,
  stepOf,
  stepsOf,
  doNotGoTo,
} from './request-state'

import type { Activity } from './request-state'

const called = (number: number) => ({ ckb: `P${number}`, ar: '', en: '' })
const pharmacy = (number: number) => ({
  id: `p${number}`,
  number,
  name: called(number),
  address: { ckb: '', ar: '', en: '' },
  openings: [{ from: null, until: null }],
  phone: '',
})
const minutesAgo = (minutes: number): string =>
  new Date(Date.now() - minutes * 60_000).toISOString()
const offer = (number: number, ...ids: string[]) => ({
  pharmacy: pharmacy(number),
  lines: (ids.length > 0 ? ids : ['a']).map((id) => ({
    id,
    answeredAt: minutesAgo(9),
    answer: 'available' as const,
    offered: null,
  })),
})
const line = (id: string) => ({
  id,
  medicine: {
    id: `m-${id}`,
    name: '',
    strength: '',
    form: 'tablet' as const,
    officialForm: '',
    route: '',
  },
  typed: null,
  packs: 1,
})

/** The patient had a code for pharmacy 2, which then stopped. */
const stopped = (minutes: number, request: Partial<Activity['request']> = {}): Activity => ({
  request: {
    id: 'r',
    reference: 'R-7KQ2M',
    lines: [line('a')],
    askedAt: minutesAgo(minutes + 10),
    progress: { asked: 3, answered: 2 },
    offers: [offer(1)],
    earlierOffers: [],
    answersUntil: '2999-01-01T00:00:00.000Z',
    expiresAt: '2999-01-01T00:00:00.000Z',
    closed: false,
    ended: false,
    ...request,
  },
  reservations: [],
  ended: [
    {
      id: 'e',
      requestId: 'r',
      lineIds: ['a'],
      pharmacy: { id: 'p2', number: 2, name: called(2) },
      state: 'stopped',
      reservedAt: minutesAgo(minutes + 5),
      setAsideAt: minutesAgo(minutes + 4),
      endedAt: minutesAgo(minutes),
    },
  ],
})
const status = (activity: Activity): string => statusOf(activity, new Date(), (key) => key).text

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
  expect(opensInTime(request.offers, request.expiresAt, new Date())).toBe(expected)
})

/** The same, but pharmacy 2 only cannot keep this medicine. */
const calledOff = (request: Partial<Activity['request']>): Activity => {
  const activity = stopped(1, request)
  const ended = activity.ended.map((one) => ({ ...one, state: 'called-off' as const }))
  return { ...activity, ended }
}

describe('FR-ADM-004 where the patient must not go', () => {
  it.each<[string, Partial<Activity['request']>]>([
    ['another pharmacy has it', {}],
    ['nobody else has it', { offers: [] }],
    ['the time is over', { offers: [], ended: true }],
    ['the patient has closed it', { offers: [], closed: true }],
  ])('is said before everything else, when %s', (_, request) => {
    expect(doNotGoTo(stopped(1, request))).toEqual([
      { id: 'p2', number: 2, name: called(2), why: 'stopped', lineIds: ['a'] },
    ])
    expect(status(stopped(1, request))).toBe('patient.stopped')
  })

  it('FR-RES-020 also when the pharmacy cannot keep what it has set aside', () => {
    const activity = stopped(1)
    const ended = activity.ended.map((one) => ({ ...one, state: 'called-off' as const }))
    expect(status({ ...activity, ended })).toBe('patient.calledOff')
    // Before it was set aside nobody was on the way. There, the other pharmacy matters.
    const declined = activity.ended.map((one) => ({ ...one, state: 'declined' as const }))
    expect(status({ ...activity, ended: declined })).toBe('event.offer')
  })

  it('FR-RES-020 also if the pharmacy still has other medicines, or answered before', () => {
    const lines = [line('a'), line('b')]
    const warned = [{ id: 'p2', number: 2, name: called(2), why: 'called-off', lineIds: ['a'] }]
    // It has the other medicine.
    expect(doNotGoTo(calledOff({ lines, offers: [offer(2, 'b')] }))).toEqual(warned)
    // The request was closed before, so its answers stay as they were.
    const closed = { lines, offers: [offer(2, 'a', 'b')], closed: true }
    expect(doNotGoTo(calledOff(closed))).toEqual(warned)
    // It has found one after all.
    const again = offer(2, 'a')
    const since = again.lines.map((each) => ({ ...each, answeredAt: minutesAgo(0) }))
    expect(doNotGoTo(calledOff({ offers: [{ ...again, lines: since }] }))).toEqual([])
  })

  it('is still said to whoever opens the app the next morning', () => {
    const overnight = stopped(8 * 60, { offers: [], ended: true })
    expect(status(overnight)).toBe('patient.stopped')
  })

  it('is not said any more when the pharmacy is back, or after a day', () => {
    expect(doNotGoTo(stopped(1, { offers: [offer(1), offer(2)] }))).toEqual([])
    expect(doNotGoTo(stopped(25 * 60))).toEqual([])
  })

  it('is not said once something else is reserved', () => {
    const reservation = {
      id: 'v',
      requestId: 'r',
      lineIds: ['a'],
      medicines: [],
      pharmacy: pharmacy(1),
      state: 'pending' as const,
      pickupCode: null,
      reservedAt: minutesAgo(0),
      setAsideAt: null,
      endsAt: null,
      remindAt: null,
      collectedAt: null,
    }
    expect(doNotGoTo({ ...stopped(1), reservations: [reservation] })).toEqual([])
  })
})

const held = (
  id: string,
  number: number,
  state: 'pending' | 'confirmed' | 'collected',
  ...lineIds: string[]
) => ({
  id,
  requestId: 'r',
  lineIds,
  medicines: [],
  pharmacy: pharmacy(number),
  state,
  pickupCode: null,
  reservedAt: minutesAgo(3),
  setAsideAt: null,
  endsAt: null,
  remindAt: null,
  collectedAt: null,
})

const end = (id: string, number: number, lineId: string) => ({
  id,
  requestId: 'r',
  lineIds: [lineId],
  pharmacy: { id: `p${number}`, number, name: called(number) },
  state: 'stopped' as const,
  reservedAt: minutesAgo(5),
  setAsideAt: null,
  endedAt: minutesAgo(1),
})

const three = (
  request: Partial<Activity['request']>,
  ...reservations: Activity['reservations']
) => ({
  ...stopped(1, { lines: [line('a'), line('b'), line('c')], ...request }),
  reservations,
  ended: [],
})

const ready = (id: string, number: number, lineId: string) => ({
  ...held(id, number, 'confirmed', lineId),
  pickupCode: `CODE${number}`,
})
const asKey = (key: string): string => key
/** Only the pharmacy that a text names, without the signs around a Latin name. */
const names = (_key: string, values?: Record<string, unknown>): string =>
  `${values?.['pharmacy'] ?? values?.['status']}`.replaceAll(/[\u2068\u2069]/gu, '')

describe('several medicines stand at different places', () => {
  it('FR-REQ-041 each has its own step, and the code comes before a choice', () => {
    const activity = three(
      { offers: [offer(1, 'a', 'b')], progress: { asked: 3, answered: 3 } },
      held('v', 1, 'confirmed', 'a'),
    )
    expect(stepsOf(activity)).toEqual(['confirmed', 'choose', 'none'])
    expect(stepOf(activity)).toBe('confirmed')
    const { text } = statusOf(activity, new Date(), (key, values) =>
      key === 'status.some' ? `${values?.['status']} ${values?.['count']}/${values?.['all']}` : key,
    )
    expect(text).toBe('status.ready 1/3')
  })

  it('FR-RSP-026 offers only what is not reserved', () => {
    const activity = three(
      { offers: [offer(1, 'a', 'b'), offer(2, 'a')] },
      held('v', 2, 'pending', 'a'),
    )
    expect(
      openOffers(activity).map((each) => [each.pharmacy.number, each.lines.map(({ id }) => id)]),
    ).toEqual([[1, ['b']]])
  })

  it('FR-REQ-042 when the time is over, nothing can be chosen, but the reservation stands', () => {
    const offers = [offer(1, 'a', 'b')]
    const activity = three({ offers, expiresAt: minutesAgo(1) }, held('v', 1, 'pending', 'a'))
    expect(stepsOf(activity)).toEqual(['pending', 'ended', 'ended'])
    expect(stepOf(activity)).toBe('pending')
    // FR-REQ-045: the pharmacy could not hold it, so there is more time.
    const again = three({ offers, expiresAt: minutesAgo(-20), answersUntil: minutesAgo(1) })
    expect(stepsOf(again)).toEqual(['choose', 'choose', 'none'])
  })

  it('FR-RES-011 the code belongs to the pharmacy that is named', () => {
    // The newest reservation comes first.
    const activity = three({}, ready('w', 2, 'b'), ready('v', 1, 'a'))
    expect(statusOf(activity, new Date(), names)).toMatchObject({ text: 'P1', code: 'CODE1' })
  })

  it('FR-ADM-004 no code beside the name of a pharmacy that has stopped', () => {
    const activity = { ...three({ offers: [] }, ready('v', 1, 'a')), ended: [end('x', 2, 'b')] }
    expect(statusOf(activity, new Date(), asKey)).toMatchObject({ step: 'stopped', code: null })
    expect(progressOf(activity, new Date(), asKey)).toMatchObject({
      step: 'confirmed',
      code: 'CODE1',
    })
  })

  it('FR-REQ-040 a closed request keeps what is reserved', () => {
    const activity = three({ closed: true, offers: [] }, held('v', 1, 'pending', 'a'))
    expect(stepsOf(activity)).toEqual(['pending', 'closed', 'closed'])
    expect(stepOf(activity)).toBe('pending')
  })

  it('FR-ADM-004 warns of every pharmacy that has stopped, also beside a reservation', () => {
    const activity = {
      ...three({ offers: [] }, held('v', 1, 'confirmed', 'a')),
      ended: [end('x', 2, 'b'), end('y', 3, 'c')],
    }
    expect(doNotGoTo(activity).map(({ number }) => number)).toEqual([2, 3])
  })
})

/** Of how many medicines a text is true. */
const counted = (key: string, values?: Record<string, unknown>): string =>
  key === 'status.some' ? `${values?.['count']}/${values?.['all']}` : key

it('CR-40 says which medicine stayed at the pharmacy, and which one was collected', () => {
  const NOW = new Date('2027-01-02T09:00:00Z')
  const lines = [line('a'), line('b')]
  const medicines = lines.map(({ id, medicine }) => ({
    medicine,
    packs: 1,
    isKeptBack: id === 'a',
  }))
  const reservation = { ...held('v', 1, 'collected', 'a', 'b'), medicines }
  const activity = { ...stopped(1, { lines, offers: [] }), ended: [], reservations: [reservation] }
  const texts = lines.map((each) => describeStep(activity, 'collected', [each], NOW, asKey))
  expect(texts).toEqual(['recall.keptThere', 'event.collected'])
  // The list of requests says it too: one of two was collected.
  expect(statusOf(activity, NOW, counted)).toMatchObject({ text: '1/2', step: 'collected' })
})

it('FR-RSP-002 shows the packs that are reserved, and not those that were asked for', () => {
  const lines = [
    { ...line('a'), packs: 3 },
    { ...line('b'), packs: 3 },
    { ...line('c'), packs: 3 },
  ]
  const [a, b, c] = lines as [(typeof lines)[0], (typeof lines)[0], (typeof lines)[0]]
  const reserved: Activity['reservations'][number] = {
    id: 'v',
    requestId: 'r',
    lineIds: ['b', 'a'],
    medicines: [
      { medicine: b.medicine, packs: 1, isKeptBack: false },
      { medicine: a.medicine, packs: 2, isKeptBack: false },
    ],
    pharmacy: pharmacy(1),
    state: 'pending',
    pickupCode: null,
    reservedAt: minutesAgo(1),
    setAsideAt: null,
    endsAt: null,
    remindAt: null,
    collectedAt: null,
  }
  // Also if the offer itself is not shown any more (P-11).
  const activity = { ...stopped(1, { lines, offers: [] }), ended: [], reservations: [reserved] }
  expect([a, b, c].map((each) => packsOf(activity, each))).toEqual([2, 1, 3])
  expect(heldIn(reserved, lines).map(({ packs }) => packs)).toEqual([2, 1])
})
