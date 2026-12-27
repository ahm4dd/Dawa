import { describe, expect, it } from 'vitest'

import {
  fakeActingAs,
  fakeLiveNews,
  fakeTransactions,
} from '@/modules/discovery/application/testing/discovery-fakes.js'

import { EndOverdueRequestsHandler } from './end-overdue-requests.handler.js'

import type { RequestRepository } from '@/modules/discovery/application/ports/request.repository.js'

describe('FR-REQ-042 EndOverdueRequestsHandler', () => {
  it('runs under system audit context and publishes updates for every ended request', async () => {
    const live = fakeLiveNews()
    const acting = fakeActingAs()
    const requests = {
      endOverdue: async () => [
        { patientId: 'patient-1', pharmacyIds: ['pharmacy-1', 'pharmacy-2'] },
        { patientId: 'patient-2', pharmacyIds: ['pharmacy-2'] },
      ],
    } as unknown as RequestRepository

    const handler = new EndOverdueRequestsHandler(requests, fakeTransactions(), live, acting)
    await handler.execute()

    expect(acting.counts.system).toBe(1)
    expect(live.published).toEqual([
      ['patient:patient-1', 'pharmacy:pharmacy-1', 'pharmacy:pharmacy-2'],
      ['patient:patient-2', 'pharmacy:pharmacy-2'],
    ])
  })
})
