import { Request } from '@/modules/discovery/domain/aggregates/request.js'

import type { CatalogueService, TypedNameKind, TypedNames } from '@/modules/catalogue/index.js'
import type { Facts, StoredRequest } from '@/modules/discovery/domain/aggregates/request.js'
import type { PharmacyDirectory } from '@/modules/pharmacy/index.js'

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
