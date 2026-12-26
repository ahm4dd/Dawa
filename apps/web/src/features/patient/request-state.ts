import type { Texts } from '@/lib/i18n'
import type { PatientRequest, PatientReservation } from '@dawa/contracts'

export type Step = 'waiting' | 'choose' | 'none' | 'closed' | 'ended' | PatientReservation['state']

/** Where a request stands, for the patient. */
export function stepOf(
  { progress, offers, closed, ended, answersUntil }: PatientRequest,
  reservation: PatientReservation | undefined,
): Step {
  if (reservation) return reservation.state
  if (closed) return 'closed'
  if (ended) return 'ended'
  if (offers.length > 0) return 'choose'
  // After a failed hold the patient has more time, but the pharmacies do not (FR-REQ-045).
  const isAnswerable = Date.parse(answersUntil) > Date.now()
  return isAnswerable && progress.answered < progress.asked ? 'waiting' : 'none'
}

/** Nobody can answer or reserve any more. */
export const isOver = (step: Step): step is 'closed' | 'ended' =>
  step === 'closed' || step === 'ended'

export const isRunning = (step: Step): boolean =>
  step !== 'none' && !isOver(step) && step !== 'collected'

interface Standing {
  readonly request: PatientRequest
  readonly reservation: PatientReservation | undefined
}

/** The same in one line, with the name of the pharmacy where one matters. */
export function statusOf({ request, reservation }: Standing, t: Texts['t']): string {
  const [first] = request.offers
  const named = reservation?.pharmacy ?? first?.pharmacy
  const pharmacy = t('pharmacy.name', { number: named?.number ?? 0 })
  const step = stepOf(request, reservation)
  switch (step) {
    case 'waiting':
      return t('patient.answers', request.progress)
    case 'choose':
      return request.offers.length === 1
        ? t('event.offer', { pharmacy })
        : t('status.offers', { count: request.offers.length })
    case 'pending':
      return t('status.pending', { pharmacy })
    case 'confirmed':
      return t('status.ready', { pharmacy })
    case 'collected':
      return t('event.collected', { pharmacy })
    case 'none':
      return t('patient.none')
    case 'closed':
      return t('patient.closed')
    case 'ended':
      return t('patient.ended')
  }
}
