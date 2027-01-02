import type { HoursRepository } from '@/modules/pharmacy/application/ports/hours.repository.js'
import type { OpenReservations } from '@/modules/pharmacy/application/ports/open-reservations.js'
import type { PharmacyReader } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import type { PharmacyRepository } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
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

export const fakePharmacies = (steps: string[], differs = true): PharmacyRepository =>
  ({
    changeDetails: async (pharmacyId: string) => {
      steps.push(`details of ${pharmacyId}`)
      return differs
    },
  }) as unknown as PharmacyRepository

export const fakeReservations = (steps: string[]): OpenReservations => ({
  endAt: async () => 0,
  tellPatients: async (pharmacyId) => {
    steps.push(`tell patients of ${pharmacyId}`)
  },
})
