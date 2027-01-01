import { describe, expect, it } from 'vitest'

import {
  fakeCatalogue,
  fakeDirectory,
  fakeTypedNames,
} from '@/modules/discovery/application/testing/discovery-fakes.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { READABLE } from '@/shared-kernel/readable-code.js'
import {
  fakeJobs,
  fakeLiveNews,
  fakeParameters,
  fakeRandom,
  fakeTime,
  fakeTransactions,
} from '@/shared-kernel/testing/kernel-fakes.js'

import { SubmitRequestHandler } from './submit-request.handler.js'

import type { TypedNameKind } from '@/modules/catalogue/index.js'
import type {
  NewRequest,
  RequestRepository,
} from '@/modules/discovery/application/ports/request.repository.js'
import type { WantedMedicine } from '@/modules/discovery/domain/aggregates/request.js'
import type { History } from '@dawa/abuse-policy'

function makeHandler({
  openImpl,
  offered = true,
  kind = 'free',
  askable = ['pharmacy-1', 'pharmacy-2'],
  history = {},
}: {
  readonly history?: Partial<History>
  readonly openImpl?: (input: NewRequest) => Promise<string | undefined>
  readonly offered?: boolean
  readonly kind?: TypedNameKind
  readonly askable?: readonly string[]
} = {}) {
  const opened: NewRequest[] = []
  const live = fakeLiveNews()
  const locked: string[] = []
  const jobs = fakeJobs()
  const requests = {
    lockPatient: async (patientId: string) => {
      locked.push(patientId)
    },
    historyOf: async () => ({ requests: [], notCollected: [], ...history }),
    keysOf: async (wanted: readonly WantedMedicine[]) =>
      wanted.map((each) => ('medicineId' in each ? each.medicineId : each.typed.name)),
    open: async (input: NewRequest) => {
      opened.push(input)
      if (openImpl) return openImpl(input)
      return 'request-1'
    },
  } as unknown as RequestRepository
  const handler = new SubmitRequestHandler(
    requests,
    fakeCatalogue(offered),
    fakeTypedNames(kind),
    fakeDirectory({ askable }),
    fakeTransactions(),
    live,
    fakeParameters(),
    fakeTime('2027-01-09T12:00:00.000Z'),
    fakeRandom([0, 1, 2, 3, 4]),
    jobs,
  )
  return { handler, opened, live, locked, jobs }
}

describe('FR-REQ-001 SubmitRequestHandler', () => {
  it('FR-NOT-001 each pharmacy that was asked gets its alert, with IDs only', async () => {
    const { handler, jobs } = makeHandler()
    await handler.execute('patient-1', [{ medicineId: 'med-1', packs: 2 }])
    expect(jobs.added).toEqual([
      { name: 'request-sent', data: { requestId: 'request-1', pharmacyId: 'pharmacy-1' } },
      { name: 'request-sent', data: { requestId: 'request-1', pharmacyId: 'pharmacy-2' } },
    ])
  })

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

  it('FR-REQ-017 asks for a typed name', async () => {
    const typed = { name: 'Zorvaqil', strength: null, form: null }
    const { handler, opened } = makeHandler()
    await handler.execute('patient-1', [{ typed, packs: 1 }])
    expect(opened[0]?.wanted).toEqual([{ typed, packs: 1 }])
  })

  it.each([
    ['controlled', 'name-controlled'],
    ['nearly-controlled', 'name-nearly-controlled'],
    ['listed', 'name-listed'],
    ['recalled', 'name-recalled'],
  ] as const)('INV-09 FR-REQ-017 refuses a name that is %s', async (kind, code) => {
    const { handler, opened, live } = makeHandler({ kind })
    const typed = { name: 'Zorvaqil', strength: null, form: null }
    const refusal = handler.execute('patient-1', [{ typed, packs: 1 }])
    await expect(refusal).rejects.toMatchObject({ code, help: { line: 0 } })
    // The name says something about a patient, so no detail repeats it.
    await expect(refusal).rejects.not.toThrow(/zorvaqil/iu)
    expect(opened).toEqual([])
    expect(live.published).toEqual([])
  })

  it('FR-ABU-003 locks the patient, and says when the same is possible again', async () => {
    const submittedAt = new Date('2027-01-09T11:50:00.000Z')
    const requests = [{ id: 'request-0', submittedAt, isOpen: false, medicines: ['med-1'] }]
    const { handler, opened, live, locked } = makeHandler({ history: { requests } })
    await expect(
      handler.execute('patient-1', [{ medicineId: 'med-1', packs: 1 }]),
    ).rejects.toMatchObject({
      code: 'asked-already',
      help: { until: new Date('2027-01-09T12:20:00.000Z'), requestId: 'request-0' },
    })
    expect(locked).toEqual(['patient-1'])
    expect(opened).toEqual([])
    expect(live.published).toEqual([])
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
