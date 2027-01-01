import { Request } from '@/modules/discovery/domain/aggregates/request.js'

import type { CatalogueService, TypedNameKind, TypedNames } from '@/modules/catalogue/index.js'
import type { Facts, StoredRequest } from '@/modules/discovery/domain/aggregates/request.js'
import type { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import type { ActingAs } from '@/shared-kernel/acting-as.js'
import type { Audience, LiveNews } from '@/shared-kernel/live-news.js'
import type { ParameterSet, Parameters } from '@/shared-kernel/parameters.js'
import type { Random } from '@/shared-kernel/random.js'
import type { Time } from '@/shared-kernel/time.js'
import type { Transactions } from '@/shared-kernel/transactions.js'

export const DEFAULT_PARAMETERS: ParameterSet = {
  version: 1,
  requestOpenMinutes: 60,
  holdMinutes: 120,
  lines: 5,
  requestsPerDay: 5,
  openRequests: 2,
  sameAgainMinutes: 30,
  activeReservations: 3,
  notCollectedPerMonth: 3,
  pauseDays: 7,
  visibleAnswers: 5,
  historyDays: 90,
  confirmMinutes: 10,
  packs: 10,
  licenceWarningDays: 14,
  periodsPerDay: 3,
  reminderMinutes: 20,
  medicinesPerWeek: 15,
  wrongCodes: 5,
  afterFailedHoldMinutes: 20,
  reopenings: 3,
  ringAgainMinutes: 2,
  typedNames: 2,
  typedNameDays: 30,
  searchDays: 30,
}

export const fakeTransactions = (): Transactions => ({
  run: async (work) => work(),
})

export const fakeTime = (iso = '2027-01-09T12:00:00.000Z'): Time => ({
  now: async () => new Date(iso),
})

export const fakeRandom = (values: readonly number[] = [0, 1, 2, 3, 4]): Random => {
  let cursor = 0
  return {
    below: (limit) => {
      const next = values[cursor % values.length] ?? 0
      cursor += 1
      return next % limit
    },
  }
}

export const fakeParameters = (overrides: Partial<ParameterSet> = {}): Parameters => {
  const active: ParameterSet = { ...DEFAULT_PARAMETERS, ...overrides }
  return {
    current: async () => active,
    at: async () => active,
  }
}

export interface RecordedLiveNews extends LiveNews {
  readonly published: Audience[][]
}

export const fakeLiveNews = (): RecordedLiveNews => {
  const published: Audience[][] = []
  return {
    published,
    publish: async (audiences) => {
      published.push([...audiences])
    },
    publishToEveryone: async () => {},
  }
}

export interface RecordedActingAs extends ActingAs {
  readonly systemCalls: number
}

export const fakeActingAs = (): ActingAs & { readonly counts: { system: number } } => {
  const counts = { system: 0 }
  return {
    counts,
    asSystem: async (work) => {
      counts.system += 1
      return work()
    },
    asOperator: async (work) => work(),
  }
}

/** `steps` remembers what was locked, to compare it with the order of the locks (SAD §10.5). */
export const fakeCatalogue = (offered = true, steps: string[] = []): CatalogueService =>
  ({
    lockOffered: async (medicineIds: readonly string[], others: readonly string[] = []) => {
      steps.push(`lock ${[...medicineIds, ...others].join(' ')}`.trim())
      return offered
    },
  }) as unknown as CatalogueService

export const fakeTypedNames = (kind: TypedNameKind = 'free'): TypedNames =>
  ({ kindOf: async () => kind }) as unknown as TypedNames

export const fakeDirectory = ({
  askable = ['pharmacy-1', 'pharmacy-2'],
  active = true,
}: {
  readonly askable?: readonly string[]
  readonly active?: boolean
} = {}): PharmacyDirectory =>
  ({
    listAskable: async () => askable.map((id, index) => ({ id, number: index + 1 })),
    lockActive: async () => active,
  }) as unknown as PharmacyDirectory

export function makeRequest(
  stored: Partial<StoredRequest> = {},
  facts: Partial<Facts> = {},
): Request {
  const at = new Date('2027-01-09T12:00:00.000Z')
  return new Request(
    {
      id: 'request-1',
      patientId: 'patient-1',
      state: 'OPEN',
      closedByPatient: false,
      expiresAt: new Date('2027-01-09T13:00:00.000Z'),
      reopened: 0,
      paramVersion: 1,
      ...stored,
    },
    {
      isOver: false,
      at,
      hasFreeMedicine: true,
      hasActiveReservation: false,
      wasReserved: false,
      ...facts,
    },
  )
}
