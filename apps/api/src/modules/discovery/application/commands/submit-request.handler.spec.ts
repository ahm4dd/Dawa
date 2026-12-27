import { describe, expect, it } from 'vitest'

import {
  fakeCatalogue,
  fakeDirectory,
  fakeLiveNews,
  fakeParameters,
  fakeRandom,
  fakeTime,
  fakeTransactions,
} from '@/modules/discovery/application/testing/discovery-fakes.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { READABLE } from '@/shared-kernel/readable-code.js'

import { SubmitRequestHandler } from './submit-request.handler.js'

import type {
  NewRequest,
  RequestRepository,
} from '@/modules/discovery/application/ports/request.repository.js'

function makeHandler({
  openImpl,
  offered = true,
  askable = ['pharmacy-1', 'pharmacy-2'],
}: {
  readonly openImpl?: (input: NewRequest) => Promise<string | undefined>
  readonly offered?: boolean
  readonly askable?: readonly string[]
} = {}) {
  const opened: NewRequest[] = []
  const live = fakeLiveNews()
  const requests = {
    open: async (input: NewRequest) => {
      opened.push(input)
      if (openImpl) return openImpl(input)
      return 'request-1'
    },
  } as unknown as RequestRepository
  const handler = new SubmitRequestHandler(
    requests,
    fakeCatalogue(offered),
    fakeDirectory({ askable }),
    fakeTransactions(),
    live,
    fakeParameters(),
    fakeTime('2027-01-09T12:00:00.000Z'),
    fakeRandom([0, 1, 2, 3, 4]),
  )
  return { handler, opened, live }
}

describe('FR-REQ-001 SubmitRequestHandler', () => {
  it('opens a request with deterministic reference, deadline, and notifies patient and pharmacies', async () => {
    const { handler, opened, live } = makeHandler()
    const id = await handler.execute('patient-1', [{ medicineId: 'med-1', packs: 2 }])

    expect(id).toBe('request-1')
    expect(opened).toEqual([
      {
        patientId: 'patient-1',
        publicRef: `R-${READABLE.slice(0, 5)}`,
        wanted: [{ medicineId: 'med-1', packs: 2 }],
        pharmacyIds: ['pharmacy-1', 'pharmacy-2'],
        submittedAt: new Date('2027-01-09T12:00:00.000Z'),
        expiresAt: new Date('2027-01-09T13:00:00.000Z'),
        paramVersion: 1,
      },
    ])
    expect(live.published).toEqual([
      ['patient:patient-1', 'pharmacy:pharmacy-1', 'pharmacy:pharmacy-2'],
    ])
  })

  it('FR-REQ-003 rejects duplicate medicines and excessive packs before touching repositories', async () => {
    const { handler, opened } = makeHandler()
    await expect(
      handler.execute('patient-1', [
        { medicineId: 'med-1', packs: 1 },
        { medicineId: 'med-1', packs: 2 },
      ]),
    ).rejects.toMatchObject({ code: 'medicine-twice' })
    await expect(
      handler.execute('patient-1', [{ medicineId: 'med-1', packs: 11 }]),
    ).rejects.toMatchObject({ code: 'too-many-packs' })
    expect(opened).toEqual([])
  })

  it('rejects unlisted medicines with not-found', async () => {
    const { handler } = makeHandler({ offered: false })
    await expect(
      handler.execute('patient-1', [{ medicineId: 'med-unknown', packs: 1 }]),
    ).rejects.toMatchObject({ code: 'not-found' })
  })

  it('FR-REQ-024 refuses cleanly without publishing when no eligible pharmacy is available', async () => {
    const { handler, opened, live } = makeHandler({ askable: [] })
    await expect(
      handler.execute('patient-1', [{ medicineId: 'med-1', packs: 1 }]),
    ).rejects.toMatchObject({ code: 'no-pharmacy-available' })
    expect(opened).toEqual([])
    expect(live.published).toEqual([])
  })

  it('FR-REQ-011 retries colliding public references and throws if all attempts collide', async () => {
    let calls = 0
    const { handler } = makeHandler({
      openImpl: async () => {
        calls += 1
        return calls < 3 ? undefined : 'request-after-retry'
      },
    })
    await expect(handler.execute('patient-1', [{ medicineId: 'med-1', packs: 1 }])).resolves.toBe(
      'request-after-retry',
    )
    expect(calls).toBe(3)

    const { handler: failing } = makeHandler({ openImpl: async () => undefined })
    await expect(failing.execute('patient-1', [{ medicineId: 'med-1', packs: 1 }])).rejects.toThrow(
      'No free reference found',
    )
    expect(DomainError).toBeDefined()
  })
})
