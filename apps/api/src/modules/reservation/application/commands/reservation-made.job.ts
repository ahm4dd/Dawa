import type { Job } from '@/shared-kernel/jobs.js'

/** A patient has reserved, and the pharmacy has to set it aside. */
export const RESERVATION_MADE: Job<{
  readonly reservationId: string
  readonly pharmacyId: string
}> = { name: 'reservation-made' }
