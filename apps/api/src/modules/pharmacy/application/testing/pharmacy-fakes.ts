import type { HoursRepository } from '@/modules/pharmacy/application/ports/hours.repository.js'
import type { OpenReservations } from '@/modules/pharmacy/application/ports/open-reservations.js'
import type { PharmacyReader } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import type {
  NewPharmacy,
  PharmacyRepository,
} from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
import type { Pharmacy } from '@/modules/pharmacy/domain/aggregates/pharmacy.js'
import type { PharmacyState } from '@/modules/pharmacy/domain/policies/licence.js'

/** `steps` remembers what was done, and in which order. */
export const fakeReader = ({
  state,
  days = 0,
}: {
  /** Without one, there is no such pharmacy. */
  readonly state?: PharmacyState
  readonly days?: number
}): PharmacyReader =>
  ({
    findOwn: async () => state && { standing: { state, reason: null, daysLeft: 100 } },
    daysUntil: async () => days,
  }) as unknown as PharmacyReader

export const fakeHours = (steps: string[], differs = true): HoursRepository =>
  ({
    change: async (pharmacyId: string, _: unknown, changedBy: string) => {
      steps.push(`hours of ${pharmacyId} by ${changedBy}`)
      return differs
    },
  }) as unknown as HoursRepository

export const fakePharmacies = (
  steps: string[],
  differs = true,
  pharmacy?: Pharmacy,
): PharmacyRepository =>
  ({
    changeDetails: async (pharmacyId: string) => {
      steps.push(`details of ${pharmacyId}`)
      return differs
    },
    register: async ({ papers }: NewPharmacy, decidedBy: string) => {
      steps.push(`register ${papers.legalName} by ${decidedBy}`)
      return { id: 'pharmacy-2', number: 2 }
    },
    loadById: async () => pharmacy,
    save: async ({ id, standing }: Pharmacy) => {
      steps.push(`save ${id} as ${standing.state}`)
      return differs
    },
  }) as unknown as PharmacyRepository

export const fakeReservations = (steps: string[]): OpenReservations => ({
  endAt: async (pharmacyId) => {
    steps.push(`end reservations of ${pharmacyId}`)
    return 2
  },
  tellPatients: async (pharmacyId) => {
    steps.push(`tell patients of ${pharmacyId}`)
  },
})
