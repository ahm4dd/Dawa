import { describe, expect, it } from 'vitest'

import {
  fakeCatalogue,
  fakeDirectory,
} from '@/modules/discovery/application/testing/discovery-fakes.js'
import { fakeLiveNews, fakeTransactions } from '@/shared-kernel/testing/kernel-fakes.js'

import { RespondToBroadcastHandler } from './respond-to-broadcast.handler.js'

import type {
  AnswerRepository,
  AskedRequest,
  GivenAnswer,
} from '@/modules/discovery/application/ports/answer.repository.js'
import type { RequestState } from '@/modules/discovery/domain/aggregates/request.js'

const MEMBER = { accountId: 'staff-1', pharmacyId: 'pharmacy-1' }

const ASKED: AskedRequest & { readonly state: RequestState } = {
  requestId: 'request-1',
  patientId: 'patient-1',
  state: 'OPEN',
  inTime: true,
  lines: [
    { id: 'line-1', medicineId: 'med-1', packs: 1, typed: null },
    { id: 'line-2', medicineId: 'med-2', packs: 2, typed: null },
  ],
}

function makeHandler({
  asked = ASKED,
  active = true,
  added = true,
  offered = true,
}: {
  readonly asked?: (AskedRequest & { readonly state: RequestState }) | null
  readonly active?: boolean
  readonly added?: boolean
  readonly offered?: boolean
} = {}) {
  const recorded: GivenAnswer[][] = []
  const steps: string[] = []
  const live = fakeLiveNews()
  const answers = {
    findAsked: async () => asked ?? undefined,
    shareAsked: async () => {
      steps.push('lock the request')
      return asked ?? undefined
    },
    add: async (_asked: AskedRequest, _member: unknown, given: readonly GivenAnswer[]) => {
      recorded.push([...given])
      return added
    },
  } as unknown as AnswerRepository
  const handler = new RespondToBroadcastHandler(
    answers,
    fakeCatalogue(offered, steps),
    fakeDirectory({ active }),
    fakeTransactions(),
    live,
  )
  return { handler, recorded, live, steps }
}

describe('FR-RSP-001 RespondToBroadcastHandler', () => {
  it('stores complete answers for active pharmacies and notifies patient and pharmacy', async () => {
    const { handler, recorded, live } = makeHandler()
    const given: GivenAnswer[] = [
      { lineId: 'line-1', status: 'AVAILABLE' },
      { lineId: 'line-2', status: 'UNAVAILABLE' },
    ]
    await handler.execute(MEMBER, 'broadcast-1', given)

    expect(recorded).toEqual([given])
    expect(live.published).toEqual([['patient:patient-1', 'pharmacy:pharmacy-1']])
  })

  it('SAD §10.5 locks the medicines that it offers before the request', async () => {
    const { handler, steps } = makeHandler()
    await handler.execute(MEMBER, 'broadcast-1', [
      { lineId: 'line-1', status: 'UNAVAILABLE' },
      { lineId: 'line-2', status: 'PARTIAL', packs: 1 },
    ])
    expect(steps).toEqual(['lock med-2', 'lock the request'])
  })

  it('FR-RSP-010 rejects broadcasts that were not sent to this pharmacy', async () => {
    const { handler } = makeHandler({ asked: null })
    await expect(handler.execute(MEMBER, 'broadcast-1', [])).rejects.toMatchObject({
      code: 'not-found',
    })
  })

  it('rejects partial answers and expired/closed requests', async () => {
    const { handler } = makeHandler()
    await expect(
      handler.execute(MEMBER, 'broadcast-1', [{ lineId: 'line-1', status: 'AVAILABLE' }]),
    ).rejects.toMatchObject({ code: 'request-invalid' })

    const { handler: expired } = makeHandler({ asked: { ...ASKED, inTime: false } })
    await expect(
      expired.execute(MEMBER, 'broadcast-1', [{ lineId: 'line-1', status: 'AVAILABLE' }]),
    ).rejects.toMatchObject({ code: 'wrong-state' })
  })

  it('INV-21 and INV-05 reject inactive pharmacies and duplicate answers without publishing', async () => {
    const given: GivenAnswer[] = [
      { lineId: 'line-1', status: 'AVAILABLE' },
      { lineId: 'line-2', status: 'AVAILABLE' },
    ]
    const { handler: inactive, live: inactiveLive } = makeHandler({ active: false })
    await expect(inactive.execute(MEMBER, 'broadcast-1', given)).rejects.toMatchObject({
      code: 'pharmacy-not-active',
    })
    expect(inactiveLive.published).toEqual([])

    const { handler: duplicate, live: dupLive } = makeHandler({ added: false })
    await expect(duplicate.execute(MEMBER, 'broadcast-1', given)).rejects.toMatchObject({
      code: 'already-answered',
    })
    expect(dupLive.published).toEqual([])
  })

  it('FR-RSP-014 takes a medicine of the list for a typed name, and only for that', async () => {
    const typed = { name: 'Zorvaqil', strength: null, form: null }
    const asked = { ...ASKED, lines: [{ id: 'line-1', medicineId: null, packs: 1, typed }] }
    const chosen: GivenAnswer = {
      lineId: 'line-1',
      status: 'ALTERNATIVE',
      medicineId: 'med-9',
      packs: 1,
    }
    const { handler, recorded } = makeHandler({ asked })
    await handler.execute(MEMBER, 'broadcast-1', [chosen])
    expect(recorded).toEqual([[chosen]])

    const { handler: blocked, recorded: nothing } = makeHandler({ asked, offered: false })
    await expect(blocked.execute(MEMBER, 'broadcast-1', [chosen])).rejects.toMatchObject({
      code: 'not-found',
    })
    // "We have it" says nothing when nobody knows which medicine was meant.
    await expect(
      handler.execute(MEMBER, 'broadcast-1', [{ lineId: 'line-1', status: 'AVAILABLE' }]),
    ).rejects.toMatchObject({ code: 'request-invalid' })
    expect(nothing).toEqual([])
  })
})
