import { describe, expect, it } from 'vitest'

import { makeRequest } from '@/modules/discovery/application/testing/discovery-fakes.js'
import { fakeLiveNews, fakeTransactions } from '@/shared-kernel/testing/kernel-fakes.js'

import { CloseRequestHandler } from './close-request.handler.js'

import type { RequestReader } from '@/modules/discovery/application/ports/request-reader.js'
import type { RequestRepository } from '@/modules/discovery/application/ports/request.repository.js'
import type { Request } from '@/modules/discovery/domain/aggregates/request.js'

function makeHandler(loaded: Request | undefined) {
  let saved = false
  const live = fakeLiveNews()
  const requests = {
    load: async () => loaded,
    save: async () => {
      saved = true
    },
  } as unknown as RequestRepository
  const reader = {
    askedPharmacies: async () => ['pharmacy-1', 'pharmacy-2'],
  } as unknown as RequestReader
  const handler = new CloseRequestHandler(requests, reader, fakeTransactions(), live)
  return { handler, live, wasSaved: () => saved }
}

describe('FR-REQ-040 CloseRequestHandler', () => {
  it('closes an open request, saves it, and notifies patient and asked pharmacies', async () => {
    const request = makeRequest({ state: 'OPEN' })
    const { handler, live, wasSaved } = makeHandler(request)

    await handler.execute('patient-1', 'request-1')

    expect(request.state).toBe('CLOSED')
    expect(wasSaved()).toBe(true)
    expect(live.published).toEqual([
      ['patient:patient-1', 'pharmacy:pharmacy-1', 'pharmacy:pharmacy-2'],
    ])
  })

  it('rejects unknown requests with not-found', async () => {
    const { handler, live, wasSaved } = makeHandler(undefined)
    await expect(handler.execute('patient-1', 'missing')).rejects.toMatchObject({
      code: 'not-found',
    })
    expect(wasSaved()).toBe(false)
    expect(live.published).toEqual([])
  })

  it('refuses closing when all medicines are already reserved without saving or notifying', async () => {
    const request = makeRequest({ state: 'SATISFIED' }, { hasFreeMedicine: false })
    const { handler, live, wasSaved } = makeHandler(request)

    await expect(handler.execute('patient-1', 'request-1')).rejects.toMatchObject({
      code: 'already-reserved',
    })
    expect(wasSaved()).toBe(false)
    expect(live.published).toEqual([])
  })
})
