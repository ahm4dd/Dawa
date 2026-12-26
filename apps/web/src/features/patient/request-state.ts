import { serverNow } from '@/lib/clock'
import { openingAt } from '@/lib/opening'

import type { Texts } from '@/lib/i18n'
import type {
  PatientEndedReservation,
  PatientRequest,
  PatientReservation,
  PharmacyRef,
} from '@dawa/contracts'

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
  const isAnswerable = Date.parse(answersUntil) > serverNow().getTime()
  return isAnswerable && progress.answered < progress.asked ? 'waiting' : 'none'
}

/** Nobody can answer or reserve any more. */
export const isOver = (step: Step): step is 'closed' | 'ended' =>
  step === 'closed' || step === 'ended'

export const isRunning = (step: Step): boolean =>
  step !== 'none' && !isOver(step) && step !== 'collected'

/** Somebody has the medicine, but nobody can go there now (FR-RSP-025). */
export const areAllClosed = ({ offers }: PatientRequest, now: Date): boolean =>
  offers.length > 0 && offers.every(({ pharmacy }) => !openingAt(pharmacy.openings, now).isOpen)

/** Whether one of them opens while the request still runs. After that there is nothing to wait for. */
export const opensInTime = ({ offers, expiresAt }: PatientRequest, now: Date): boolean =>
  offers.some(({ pharmacy }) => {
    const { changesAt } = openingAt(pharmacy.openings, now)
    return changesAt !== null && Date.parse(changesAt) < Date.parse(expiresAt)
  })

interface Standing {
  readonly request: PatientRequest
  readonly reservation: PatientReservation | undefined
  /** Newest first. */
  readonly ended: readonly PatientEndedReservation[]
}

/**
 * A licence ends at midnight, and the patient may open the app only the next morning or evening.
 * After that the history still says it.
 */
const WARNED_MS = 24 * 60 * 60_000

/**
 * The pharmacy where the patient must not go: it had the reservation and has stopped (FR-ADM-004).
 * More important than everything else about the request, also after the request is over.
 */
export function stoppedAt({ request, reservation, ended }: Standing): PharmacyRef | undefined {
  const [last] = ended
  if (reservation || last?.state !== 'stopped') return undefined
  const isBack = request.offers.some(({ pharmacy }) => pharmacy.id === last.pharmacy.id)
  const isLongAgo = serverNow().getTime() - Date.parse(last.endedAt) > WARNED_MS
  return isBack || isLongAgo ? undefined : last.pharmacy
}

/** The same in one line, with the name of the pharmacy where one matters. */
export function statusOf(standing: Standing, now: Date, t: Texts['t']): string {
  const { request, reservation } = standing
  const stopped = stoppedAt(standing)
  if (stopped) {
    return t('patient.stopped', { pharmacy: t('pharmacy.name', { number: stopped.number }) })
  }
  const [first] = request.offers
  const named = reservation?.pharmacy ?? first?.pharmacy
  const pharmacy = t('pharmacy.name', { number: named?.number ?? 0 })
  const step = stepOf(request, reservation)
  switch (step) {
    case 'waiting':
      return t('patient.answers', request.progress)
    case 'choose':
      if (areAllClosed(request, now)) return t('status.allClosed')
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
