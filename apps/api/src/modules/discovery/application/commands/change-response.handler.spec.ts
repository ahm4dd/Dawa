import { describe, expect, it } from 'vitest'

import {
  fakeCatalogue,
  fakeDirectory,
  makeRequest,
} from '@/modules/discovery/application/testing/discovery-fakes.js'
import { fakeLiveNews, fakeTransactions } from '@/shared-kernel/testing/kernel-fakes.js'

import { ChangeResponseHandler } from './change-response.handler.js'

import type {
  AnswerRepository,
  AskedRequest,
  CurrentAnswer,
  GivenAnswer,
} from '@/modules/discovery/application/ports/answer.repository.js'
import type { RequestRepository } from '@/modules/discovery/application/ports/request.repository.js'
import type { Request } from '@/modules/discovery/domain/aggregates/request.js'

const MEMBER = { accountId: 'staff-1', pharmacyId: 'pharmacy-1' }

const ASKED: AskedRequest = {
  requestId: 'request-1',
  patientId: 'patient-1',
  inTime: true,
  lines: [{ id: 'line-1', medicineId: 'med-1', packs: 1, typed: null }],
}

function makeHandler({
  asked = ASKED,
  request = makeRequest({ state: 'OPEN' }),
  held = false,
  current = 'AVAILABLE',
  active = true,
  offered = true,
}: {
  readonly asked?: AskedRequest | null
  readonly request?: Request | null
  readonly held?: boolean
  readonly current?: CurrentAnswer['status'] | null
  readonly active?: boolean
  readonly offered?: boolean
} = {}) {
  const replaced: GivenAnswer[] = []
  const steps: string[] = []
  const live = fakeLiveNews()
  const requests = {
    load: async () => {
      steps.push('lock the request')
      return request ?? undefined
    },
  } as unknown as RequestRepository
  const answers = {
    findAsked: async () => asked ?? undefined,
    isHeldAt: async () => held,
    current: async () => (current ? { status: current, medicineId: null, packs: null } : undefined),
    replace: async (_asked: AskedRequest, _member: unknown, next: readonly GivenAnswer[]) => {
      replaced.push(...next)
    },
  } as unknown as AnswerRepository
  const handler = new ChangeResponseHandler(
    requests,
    answers,
    fakeCatalogue(offered, steps),
    fakeDirectory({ active }),
    fakeTransactions(),
    live,
  )
  return { handler, replaced, live, steps }
}

describe('FR-RSP-011 ChangeResponseHandler', () => {
  it('replaces a changed answer and notifies patient and pharmacy', async () => {
    const { handler, replaced, live } = makeHandler({ current: 'AVAILABLE' })
    await handler.execute(MEMBER, 'broadcast-1', { lineId: 'line-1', status: 'UNAVAILABLE' })

    expect(replaced).toEqual([{ lineId: 'line-1', status: 'UNAVAILABLE' }])
    expect(live.published).toEqual([['patient:patient-1', 'pharmacy:pharmacy-1']])
  })

  it('SAD §10.5 locks the medicine that it offers before the request', async () => {
    const { handler, steps } = makeHandler({ current: 'UNAVAILABLE' })
    await handler.execute(MEMBER, 'broadcast-1', { lineId: 'line-1', status: 'AVAILABLE' })
    expect(steps).toEqual(['lock med-1', 'lock the request'])
  })

  it('treats repeating the same answer as a no-op without writing or notifying', async () => {
    const { handler, replaced, live } = makeHandler({ current: 'AVAILABLE' })
    await handler.execute(MEMBER, 'broadcast-1', { lineId: 'line-1', status: 'AVAILABLE' })

    expect(replaced).toEqual([])
    expect(live.published).toEqual([])
  })

  it('INV-07 rejects held lines, missing answers, unknown lines, and inactive pharmacies', async () => {
    const { handler: held } = makeHandler({ held: true })
    await expect(
      held.execute(MEMBER, 'broadcast-1', { lineId: 'line-1', status: 'UNAVAILABLE' }),
    ).rejects.toMatchObject({ code: 'wrong-state' })

    const { handler: unanswered } = makeHandler({ current: null })
    await expect(
      unanswered.execute(MEMBER, 'broadcast-1', { lineId: 'line-1', status: 'UNAVAILABLE' }),
    ).rejects.toMatchObject({ code: 'wrong-state' })

    const { handler: wrongLine } = makeHandler()
    await expect(
      wrongLine.execute(MEMBER, 'broadcast-1', { lineId: 'line-other', status: 'UNAVAILABLE' }),
    ).rejects.toMatchObject({ code: 'not-found' })

    const { handler: inactive } = makeHandler({ active: false })
    await expect(
      inactive.execute(MEMBER, 'broadcast-1', { lineId: 'line-1', status: 'UNAVAILABLE' }),
    ).rejects.toMatchObject({ code: 'pharmacy-not-active' })
  })
})
