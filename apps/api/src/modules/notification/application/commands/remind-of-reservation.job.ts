import type { Job } from '@/shared-kernel/jobs.js'

/** The next time that a reservation is announced. `round` is a number. */
export const REMIND_OF_RESERVATION: Job<{
  readonly reservationId: string
  readonly pharmacyId: string
  readonly round: string
}> = { name: 'reservation-reminder' }
