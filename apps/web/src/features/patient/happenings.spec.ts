import { describe, expect, it } from 'vitest'

import { happeningsOf } from './happenings'

import type { Activity } from './happenings'

const at = (minute: number): string => `2026-12-26T10:0${minute}:00.000Z`
const pharmacy = (number: number) => ({
  id: `p${number}`,
  number,
  address: { ckb: '', ar: '', en: '' },
  hours: { opens: '08:00', closes: '22:00' },
  phone: '',
})
const request: Activity['request'] = {
  id: 'r',
  medicine: {
    id: 'm',
    name: 'Metformin',
    strength: '500 mg',
    form: 'tablet',
    officialForm: '',
    route: '',
  },
  packs: 1,
  askedAt: at(0),
  progress: { asked: 3, answered: 3 },
  offers: [
    { pharmacy: pharmacy(2), answeredAt: at(1) },
    { pharmacy: pharmacy(3), answeredAt: at(4) },
  ],
  withdrawn: [],
  answersUntil: '2999-01-01T00:00:00.000Z',
  expiresAt: '2999-01-01T00:00:00.000Z',
  closed: false,
  ended: false,
}
const story = (activity: Activity): string[] =>
  happeningsOf(activity).map(({ kind, pharmacy: number }) => [kind, number].join(' ').trim())

describe('happeningsOf', () => {
  it('tells the steps in the order in which they happened', () => {
    const declined = {
      id: 'e',
      requestId: 'r',
      pharmacy: { id: 'p2', number: 2 },
      state: 'declined' as const,
      reservedAt: at(2),
      setAsideAt: null,
      endedAt: at(3),
    }
    const reservation = {
      id: 'v',
      requestId: 'r',
      pharmacy: pharmacy(3),
      state: 'collected' as const,
      pickupCode: null,
      reservedAt: at(5),
      setAsideAt: at(6),
      collectedAt: at(7),
    }
    const [refused, other] = request.offers
    const changed = {
      ...request,
      offers: other ? [other] : [],
      withdrawn: refused ? [{ ...refused, withdrawnAt: at(3) }] : [],
    }
    expect(story({ request: changed, reservation, ended: [declined] })).toEqual([
      'asked',
      'offer 2',
      'reserved 2',
      'declined 2',
      'offer 3',
      'reserved 3',
      'ready 3',
      'collected 3',
    ])
  })

  it('FR-RSP-013 says when a pharmacy takes back its offer', () => {
    const withdrawn = [{ pharmacy: pharmacy(1), answeredAt: at(1), withdrawnAt: at(2) }]
    const changed = { ...request, offers: [], withdrawn, progress: { asked: 3, answered: 1 } }
    expect(story({ request: changed, reservation: undefined, ended: [] })).toEqual([
      'asked',
      'offer 1',
      'withdrawn 1',
    ])
  })

  it('FR-RSP-009 INV-11 never names a pharmacy that does not have the medicine', () => {
    const nobody = { ...request, offers: [] }
    expect(story({ request: nobody, reservation: undefined, ended: [] })).toEqual(['asked', 'none'])
  })

  it('FR-REQ-042 ends when its time is over', () => {
    const over = { ...request, ended: true, expiresAt: at(9) }
    expect(story({ request: over, reservation: undefined, ended: [] }).at(-1)).toBe('ended')
  })

  it('FR-REQ-045 does not wait for pharmacies that can no longer answer', () => {
    const late = {
      ...request,
      offers: [],
      progress: { asked: 3, answered: 1 },
      answersUntil: at(9),
    }
    expect(story({ request: late, reservation: undefined, ended: [] }).at(-1)).toBe('none')
  })

  it('FR-ADM-004 names a pharmacy that has stopped, also after the end', () => {
    const stopped = {
      id: 'e',
      requestId: 'r',
      pharmacy: { id: 'p2', number: 2 },
      state: 'stopped' as const,
      reservedAt: at(2),
      setAsideAt: at(3),
      endedAt: at(5),
    }
    const over = { ...request, offers: [], ended: true, expiresAt: at(9) }
    expect(story({ request: over, reservation: undefined, ended: [stopped] })).toEqual([
      'asked',
      'reserved 2',
      'ready 2',
      'stopped 2',
      'ended',
    ])
  })

  it('ends with the closing of the request', () => {
    const closed = { ...request, closed: true }
    expect(story({ request: closed, reservation: undefined, ended: [] }).at(-1)).toBe('closed')
  })
})
