import { expect, it } from 'vitest'

import { runningOf } from './running'

import type { Activity } from './request-state'

const NOW = new Date()
const inMinutes = (minutes: number): string =>
  new Date(NOW.getTime() + minutes * 60_000).toISOString()
const called = (number: number) => ({ ckb: `P${number}`, ar: '', en: '' })
const pharmacy = (number: number) => ({
  id: `p${number}`,
  number,
  name: called(number),
  address: { ckb: '', ar: '', en: '' },
  openings: [{ from: null, until: null }],
  phone: '',
})
const MEDICINE = {
  medicine: {
    id: 'm',
    name: '',
    strength: '',
    form: 'tablet' as const,
    officialForm: '',
    route: '',
  },
  packs: 1,
}
const line = (id: string) => ({ id, medicine: null, typed: null, packs: 1 })
const offer = (number: number, ...ids: string[]) => ({
  pharmacy: pharmacy(number),
  lines: ids.map((id) => ({
    id,
    answeredAt: inMinutes(-9),
    answer: 'available' as const,
    offered: null,
  })),
})
type Reservation = Activity['reservations'][number]
const reserved = (
  number: number,
  state: Reservation['state'],
  minutes: number,
  ...lineIds: string[]
): Reservation => ({
  id: `s${number}`,
  requestId: 'r',
  lineIds,
  medicines: lineIds.map(() => ({ ...MEDICINE, isKeptBack: false })),
  state,
  pharmacy: pharmacy(number),
  pickupCode: state === 'confirmed' ? `CODE${number}` : null,
  reservedAt: inMinutes(-5),
  endsAt: inMinutes(minutes),
  remindAt: null,
  setAsideAt: null,
  collectedAt: null,
})

interface Parts {
  readonly request?: Partial<Activity['request']>
  readonly reservations?: readonly Reservation[]
  readonly ended?: Activity['ended']
}
const activityOf = (id: string, { request, reservations = [], ended = [] }: Parts): Activity => ({
  request: {
    id,
    reference: 'R-7KQ2M',
    lines: [line('a')],
    askedAt: inMinutes(-20),
    progress: { asked: 3, answered: 1 },
    offers: [],
    earlierOffers: [],
    answersUntil: inMinutes(60),
    expiresAt: inMinutes(90),
    closed: false,
    ended: false,
    ...request,
  },
  reservations,
  ended,
})

const waiting = activityOf('waiting', {})
const choose = activityOf('choose', { request: { offers: [offer(1, 'a')] } })
const pending = activityOf('pending', { reservations: [reserved(1, 'pending', 10, 'a')] })
const late = activityOf('late', { reservations: [reserved(1, 'confirmed', 80, 'a')] })
const soon = activityOf('soon', { reservations: [reserved(2, 'confirmed', 20, 'a')] })
const collected = activityOf('collected', { reservations: [reserved(1, 'collected', 20, 'a')] })
const closed = activityOf('closed', { request: { closed: true } })
const calledOff = activityOf('called-off', {
  ended: [
    {
      id: 'e',
      requestId: 'r',
      lineIds: ['a'],
      pharmacy: { id: 'p2', number: 2, name: called(2) },
      state: 'called-off',
      reservedAt: inMinutes(-30),
      setAsideAt: inMinutes(-20),
      endedAt: inMinutes(-10),
    },
  ],
})

const shown = (...all: Activity[]): string[] =>
  runningOf(all, NOW, (key) => key).map(
    ({ activity, step, code }) => `${activity.request.id}: ${step}${code ? ` ${code}` : ''}`,
  )

it('shows the most urgent first', () => {
  expect(shown(waiting, pending, late, collected, choose, soon, closed)).toEqual([
    'soon: confirmed CODE2',
    'late: confirmed CODE1',
    'choose: choose',
    'pending: pending',
    'waiting: waiting',
  ])
})

it('says where not to go before everything else, and what is possible instead', () => {
  expect(shown(soon, calledOff)).toEqual([
    'called-off: stopped',
    'soon: confirmed CODE2',
    'called-off: waiting',
  ])
})

it('shows each reservation of a request for itself, and what is still free', () => {
  const several = activityOf('several', {
    request: { lines: [line('a'), line('b'), line('c')], offers: [offer(1, 'a', 'b', 'c')] },
    reservations: [reserved(1, 'confirmed', 50, 'a'), reserved(2, 'confirmed', 20, 'b')],
  })
  const all = runningOf([several], NOW, (key) => key)
  expect(all.map(({ code, lines }) => [code, lines.map(({ id }) => id)])).toEqual([
    ['CODE2', ['b']],
    ['CODE1', ['a']],
    [null, ['c']],
  ])
  expect(new Set(all.map(({ key }) => key)).size).toBe(3)
})

it('NFR-USE-05 says how long it is still possible', () => {
  const until = Object.fromEntries(
    runningOf([waiting, choose, pending, soon, calledOff], NOW, (key) => key).map(
      ({ activity, step, until: end }) => [`${activity.request.id} ${step}`, end],
    ),
  )
  expect(until).toEqual({
    'waiting waiting': inMinutes(90),
    'choose choose': inMinutes(90),
    'pending pending': inMinutes(10),
    'soon confirmed': inMinutes(20),
    // To stay away has no end.
    'called-off stopped': null,
    'called-off waiting': inMinutes(90),
  })
})

it('does not offer a choice while everybody who has it is closed', () => {
  const shut = activityOf('shut', {
    request: { offers: [{ ...offer(1, 'a'), pharmacy: { ...pharmacy(1), openings: [] } }] },
  })
  const can = runningOf([shut, choose], NOW, (key) => key).map(({ canChoose }) => canChoose)
  expect(can).toEqual([false, true])
})

it('offers no choice where nobody can reserve, because the name is not in the list', () => {
  const has = offer(1, 'a')
  const lines = has.lines.map((each) => ({ ...each, answer: 'unlisted' as const }))
  const only = activityOf('only', { request: { offers: [{ ...has, lines }] } })
  const [found] = runningOf([only], NOW, (key) => key)
  expect([found?.step, found?.canChoose]).toEqual(['choose', false])
})

it('also says what nobody has, if something else of the request is running', () => {
  const both = { lines: [line('a'), line('b')], progress: { asked: 3, answered: 3 } }
  const half = activityOf('half', {
    request: both,
    reservations: [reserved(1, 'confirmed', 50, 'a')],
  })
  expect(shown(half)).toEqual(['half: confirmed CODE1', 'half: none'])
  // Alone it is not running any more.
  expect(shown(activityOf('nobody', { request: both }))).toEqual([])
})

it('shows nothing of what is over', () => {
  expect(shown(collected, closed)).toEqual([])
})
