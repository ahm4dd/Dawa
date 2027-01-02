import { describe, expect, it } from 'vitest'

import { happeningsOf, packsIn, remindersOf, topicOf } from './happenings'

import type { Activity } from './request-state'

const at = (minute: number): string => `2026-12-26T10:0${minute}:00.000Z`
const called = (number: number) => ({ ckb: `P${number}`, ar: '', en: '' })
const pharmacy = (number: number) => ({
  id: `p${number}`,
  number,
  name: called(number),
  address: { ckb: '', ar: '', en: '' },
  openings: [{ from: null, until: null }],
  phone: '',
})
const line = (id: string) => ({
  id,
  medicine: {
    id: `m-${id}`,
    name: 'Metformin',
    strength: '500 mg',
    form: 'tablet' as const,
    officialForm: '',
    route: '',
  },
  typed: null,
  packs: 1,
})
const offer = (number: number, minute: number, ...lineIds: string[]) => ({
  pharmacy: pharmacy(number),
  lines: lineIds.map((id) => ({
    id,
    answeredAt: at(minute),
    answer: 'available' as const,
    offered: null,
  })),
})
const earlier = (number: number, minute: number, lineId: string, withdrawn: number | null) => ({
  pharmacy: { id: `p${number}`, number, name: called(number) },
  lineId,
  answeredAt: at(minute),
  withdrawnAt: withdrawn === null ? null : at(withdrawn),
})
const request: Activity['request'] = {
  id: 'r',
  reference: 'R-7KQ2M',
  lines: [line('a')],
  askedAt: at(0),
  progress: { asked: 3, answered: 3 },
  offers: [offer(2, 1, 'a'), offer(3, 4, 'a')],
  earlierOffers: [],
  answersUntil: '2999-01-01T00:00:00.000Z',
  expiresAt: '2999-01-01T00:00:00.000Z',
  closed: false,
  ended: false,
}
const story = (activity: Activity): string[] =>
  happeningsOf(activity).map(({ kind, pharmacy: number }) => [kind, number].join(' ').trim())

const held = (id: string, number: number, ...lineIds: string[]) => ({
  id,
  requestId: 'r',
  lineIds,
  medicines: [],
  pharmacy: pharmacy(number),
  state: 'pending' as const,
  pickupCode: null,
  reservedAt: at(5),
  setAsideAt: null,
  endsAt: null,
  remindAt: null,
  collectedAt: null,
})

const tell = (activity: Activity): string[] =>
  happeningsOf(activity).map(({ kind, pharmacy: number, lineIds }) =>
    [kind, number, lineIds.join('')].filter(Boolean).join(' '),
  )

describe('happeningsOf', () => {
  it('tells the steps in the order in which they happened', () => {
    const declined = {
      id: 'e',
      requestId: 'r',
      lineIds: ['a'],
      pharmacy: { id: 'p2', number: 2, name: called(2) },
      state: 'declined' as const,
      reservedAt: at(2),
      setAsideAt: null,
      endedAt: at(3),
    }
    const reservation = {
      id: 'v',
      requestId: 'r',
      lineIds: ['a'],
      medicines: [],
      pharmacy: pharmacy(3),
      state: 'collected' as const,
      pickupCode: null,
      reservedAt: at(5),
      setAsideAt: at(6),
      endsAt: null,
      remindAt: null,
      collectedAt: at(7),
    }
    const changed = {
      ...request,
      offers: [offer(3, 4, 'a')],
      earlierOffers: [earlier(2, 1, 'a', 3)],
    }
    expect(story({ request: changed, reservations: [reservation], ended: [declined] })).toEqual([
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
    const earlierOffers = [earlier(1, 1, 'a', 2)]
    const changed = { ...request, offers: [], earlierOffers, progress: { asked: 3, answered: 1 } }
    expect(story({ request: changed, reservations: [], ended: [] })).toEqual([
      'asked',
      'offer 1',
      'withdrawn 1',
    ])
  })

  it('FR-RSP-013 a new number or medicine is a change, and nothing that was taken back', () => {
    const changed = {
      ...request,
      offers: [offer(1, 3, 'a')],
      earlierOffers: [earlier(1, 1, 'a', 2), earlier(1, 2, 'a', 3)],
    }
    expect(story({ request: changed, reservations: [], ended: [] })).toEqual([
      'asked',
      'offer 1',
      'changed 1',
      'changed 1',
    ])
    // Changed, and then taken back, while others have not answered yet.
    const over = {
      ...changed,
      offers: [],
      earlierOffers: [...changed.earlierOffers, earlier(1, 3, 'a', 4)],
      progress: { asked: 3, answered: 1 },
    }
    expect(story({ request: over, reservations: [], ended: [] })).toEqual([
      'asked',
      'offer 1',
      'changed 1',
      'changed 1',
      'withdrawn 1',
    ])
  })

  it('FR-RSP-009 INV-11 never names a pharmacy that does not have the medicine', () => {
    const nobody = { ...request, offers: [] }
    expect(story({ request: nobody, reservations: [], ended: [] })).toEqual(['asked', 'none'])
  })

  it('FR-REQ-042 ends when its time is over', () => {
    const over = { ...request, ended: true, expiresAt: at(9) }
    expect(story({ request: over, reservations: [], ended: [] }).at(-1)).toBe('ended')
  })

  it('FR-REQ-045 does not wait for pharmacies that can no longer answer', () => {
    const late = {
      ...request,
      offers: [],
      progress: { asked: 3, answered: 1 },
      answersUntil: at(9),
    }
    expect(story({ request: late, reservations: [], ended: [] }).at(-1)).toBe('none')
  })

  it('FR-ADM-004 names a pharmacy that has stopped, also after the end', () => {
    const stopped = {
      id: 'e',
      requestId: 'r',
      lineIds: ['a'],
      pharmacy: { id: 'p2', number: 2, name: called(2) },
      state: 'stopped' as const,
      reservedAt: at(2),
      setAsideAt: at(3),
      endedAt: at(5),
    }
    const over = { ...request, offers: [], ended: true, expiresAt: at(9) }
    expect(story({ request: over, reservations: [], ended: [stopped] })).toEqual([
      'asked',
      'reserved 2',
      'ready 2',
      'stopped 2',
      'ended',
    ])
  })

  it('ends with the closing of the request', () => {
    const closed = { ...request, closed: true }
    expect(story({ request: closed, reservations: [], ended: [] }).at(-1)).toBe('closed')
  })

  describe('several medicines', () => {
    const three = { ...request, lines: [line('a'), line('b'), line('c')], offers: [] }
    it('FR-NOT-020 "nobody has it" hides neither an offer nor a code for another medicine', () => {
      const activity = {
        request: { ...three, offers: [offer(2, 1, 'b')] },
        reservations: [{ ...held('v', 1, 'a'), setAsideAt: at(6) }],
        ended: [],
      }
      const topics = happeningsOf(activity).map((each) => [each.kind, topicOf(each, activity)])
      expect(Object.fromEntries(topics)).toMatchObject({
        offer: 'r offers',
        ready: 'r at 1',
        none: 'r rest',
      })
      const nobody = { request: three, reservations: [], ended: [] }
      expect(
        happeningsOf(nobody)
          .map((each) => topicOf(each, nobody))
          .at(-1),
      ).toBe('r offers')
    })

    it('FR-REQ-042 the end of the time stands before what happened after it', () => {
      const activity = {
        request: { ...three, offers: [offer(2, 1, 'b')], expiresAt: at(6) },
        reservations: [{ ...held('v', 1, 'a'), setAsideAt: at(8) }],
        ended: [],
      }
      expect(tell(activity).slice(-2)).toEqual(['ended bc', 'ready 1 a'])
    })

    it('one answer of a pharmacy is one event, in the order of the patient', () => {
      const answered = { ...three, offers: [offer(2, 1, 'c', 'a')] }
      expect(tell({ request: answered, reservations: [], ended: [] })).toEqual([
        'asked abc',
        'offer 2 ac',
        'none b',
      ])
    })

    it('two pharmacies hold different medicines', () => {
      const answered = { ...three, offers: [offer(1, 1, 'a', 'b'), offer(2, 2, 'c')] }
      const reservations = [held('v', 1, 'a', 'b'), held('w', 2, 'c')]
      expect(tell({ request: answered, reservations, ended: [] })).toEqual([
        'asked abc',
        'offer 1 ab',
        'offer 2 c',
        'reserved 1 ab',
        'reserved 2 c',
      ])
    })

    it('a better offer that takes the place of another one takes nothing back', () => {
      const changed = { ...three, earlierOffers: [earlier(1, 1, 'a', null)] }
      expect(tell({ request: changed, reservations: [], ended: [] })).toEqual([
        'asked abc',
        'offer 1 a',
        'none abc',
      ])
    })

    it('FR-RSP-013 a refusal explains only the medicines that it was about', () => {
      const changed = {
        ...three,
        earlierOffers: [earlier(1, 1, 'a', 6), earlier(1, 1, 'b', 6)],
      }
      const { pickupCode, collectedAt, ...refused } = held('e', 1, 'a')
      const ended = [{ ...refused, state: 'declined' as const, endedAt: at(6) }]
      expect([pickupCode, collectedAt]).toEqual([null, null])
      expect(tell({ request: changed, reservations: [], ended })).toEqual([
        'asked abc',
        'offer 1 ab',
        'reserved 1 a',
        'withdrawn 1 b',
        'declined 1 a',
        'none abc',
      ])
    })
  })
})

describe('packsIn: a notice says only a number that somebody has said', () => {
  const asked = { ...line('a'), packs: 3 }
  const two = { medicine: asked.medicine, packs: 2, isKeptBack: false }
  const some = offer(2, 1, 'a')
  const activity: Activity = {
    request: {
      ...request,
      lines: [line('b'), asked],
      offers: [
        {
          ...some,
          lines: some.lines.map((each) => ({ ...each, answer: 'partial' as const, offered: two })),
        },
        offer(3, 4, 'a'),
      ],
    },
    // The one medicine that this is about is not the first one in the bag.
    reservations: [
      { ...held('v', 2, 'b', 'a'), medicines: [{ ...two, packs: 1, isKeptBack: false }, two] },
    ],
    ended: [],
  }

  it.each([
    ['offer', 2, 2],
    ['changed', 2, 2],
    ['offer', 3, 3],
    ['offer', 1, undefined],
    ['reserved', 2, 2],
    ['ready', 2, 2],
    ['ready', 3, undefined],
    ['asked', undefined, 3],
    ['none', undefined, 3],
    ['withdrawn', 2, undefined],
    ['declined', 2, undefined],
    ['called-off', 2, undefined],
  ] as const)('%s at %s: %s', (kind, number, expected) => {
    const about = number === undefined ? { kind } : { kind, pharmacy: number }
    expect(packsIn(about, activity, asked)).toBe(expected)
  })

  it('FR-RES-003 says no number for a typed name, whose medicine it does not name', () => {
    const name = {
      ...asked,
      medicine: null,
      typed: { name: 'Zorvaqil', strength: null, form: null },
    }
    expect(packsIn({ kind: 'offer', pharmacy: 2 }, activity, name)).toBeUndefined()
    expect(packsIn({ kind: 'reserved', pharmacy: 2 }, activity, name)).toBeUndefined()
    expect(packsIn({ kind: 'asked' }, activity, name)).toBe(3)
  })
})

describe('the end of a reservation', () => {
  it('CR-40 says "collected" only of what the patient took home', () => {
    const { medicine } = line('a')
    const collected = {
      ...held('v', 2, 'a', 'b'),
      state: 'collected' as const,
      collectedAt: at(7),
      medicines: [
        { medicine, packs: 1, isKeptBack: true },
        { medicine, packs: 1, isKeptBack: false },
      ],
    }
    const both = { ...request, lines: [line('a'), line('b')], offers: [] }
    expect(tell({ request: both, reservations: [collected], ended: [] })).toContain('collected 2 b')
  })

  it.each(['lapsed', 'expired'] as const)('%s: the offer of the pharmacy stays', (state) => {
    const end = {
      id: 'e',
      requestId: 'r',
      lineIds: ['a'],
      pharmacy: { id: 'p2', number: 2, name: called(2) },
      state,
      reservedAt: at(5),
      setAsideAt: null,
      endedAt: at(7),
    }
    expect(story({ request, reservations: [], ended: [end] })).toEqual([
      'asked',
      'offer 2',
      'offer 3',
      'reserved 2',
      `${state} 2`,
    ])
  })

  it('FR-RES-014 is announced from the time of the reminder until the end', () => {
    const waiting = { ...held('v', 2, 'a'), remindAt: at(6), endsAt: at(8) }
    const due = (minute: number, reservation = waiting): number =>
      remindersOf({ request, reservations: [reservation], ended: [] }, new Date(at(minute))).length
    expect([5, 6, 7, 8].map((minute) => due(minute))).toEqual([0, 1, 1, 0])
    expect(due(7, { ...waiting, remindAt: at(9) })).toBe(0)
  })
})
