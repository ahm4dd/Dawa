import type { PatientRequest, PatientReservation } from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'

export type Step = 'waiting' | 'choose' | 'none' | 'closed' | PatientReservation['state']

/** Where a request stands, for the patient. */
export function stepOf(
  { progress, offers, closed }: PatientRequest,
  reservation: PatientReservation | undefined,
): Step {
  if (reservation) return reservation.state
  if (closed) return 'closed'
  if (offers.length > 0) return 'choose'
  return progress.answered === progress.asked ? 'none' : 'waiting'
}

export const isRunning = (step: Step): boolean =>
  step !== 'none' && step !== 'closed' && step !== 'collected'

export const STEP_TEXTS = {
  waiting: 'patient.answers',
  choose: 'patient.choosePharmacy',
  none: 'patient.none',
  closed: 'patient.closed',
  pending: 'patient.pending',
  confirmed: 'patient.confirmed',
  collected: 'patient.collected',
} as const satisfies Record<Step, MessageKey>
