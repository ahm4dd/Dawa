import { isOver, stepOf } from './request-state'

import type { PatientEndedReservation, PatientRequest, PatientReservation } from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'

/** One request with everything that belongs to it. */
export interface Activity {
  readonly request: PatientRequest
  readonly reservation: PatientReservation | undefined
  /** Reservations that ended without collection, newest first. */
  readonly ended: readonly PatientEndedReservation[]
}

export const HAPPENING_TEXTS = {
  asked: 'event.asked',
  offer: 'event.offer',
  withdrawn: 'event.withdrawn',
  none: 'patient.none',
  reserved: 'event.reserved',
  ready: 'event.ready',
  collected: 'event.collected',
  declined: 'patient.declined',
  cancelled: 'patient.cancelled',
  stopped: 'patient.stopped',
  closed: 'patient.closed',
  ended: 'patient.ended',
} as const satisfies Record<string, MessageKey>

export interface Happening {
  readonly key: string
  readonly kind: keyof typeof HAPPENING_TEXTS
  /** Null where the server does not say when. */
  readonly at: string | null
  readonly pharmacy?: number
}

/**
 * The story of a request, oldest first. A pharmacy without the medicine is only counted and never
 * named (FR-RSP-009), so that nobody can collect what a pharmacy does not have (INV-11).
 */
export function happeningsOf({ request, reservation, ended }: Activity): Happening[] {
  const all: Happening[] = [{ key: request.id, kind: 'asked', at: request.askedAt }]
  for (const { pharmacy, answeredAt } of [...request.offers, ...request.withdrawn]) {
    const key = `${request.id} offer ${pharmacy.number} ${answeredAt}`
    all.push({ key, kind: 'offer', at: answeredAt, pharmacy: pharmacy.number })
  }
  for (const { pharmacy, answeredAt, withdrawnAt } of request.withdrawn) {
    // Refusing a reservation takes back the offer too, and that is told below.
    const isRefusal = ended.some(
      (one) =>
        one.state === 'declined' && one.pharmacy.id === pharmacy.id && one.endedAt >= answeredAt,
    )
    if (isRefusal) continue
    const key = `${request.id} withdrawn ${pharmacy.number} ${withdrawnAt}`
    all.push({ key, kind: 'withdrawn', at: withdrawnAt, pharmacy: pharmacy.number })
  }
  const reservations = reservation ? [reservation, ...ended] : ended
  for (const one of reservations) {
    const add = (kind: Happening['kind'], at: string | null): void => {
      if (at) all.push({ key: `${one.id} ${kind}`, kind, at, pharmacy: one.pharmacy.number })
    }
    add('reserved', one.reservedAt)
    add('ready', one.setAsideAt)
    if ('endedAt' in one) add(one.state, one.endedAt)
    else add('collected', one.collectedAt)
  }
  const timed = all.toSorted((one, two) => Date.parse(one.at ?? '') - Date.parse(two.at ?? ''))
  const step = stepOf(request, reservation)
  return step === 'none' || isOver(step)
    ? [
        ...timed,
        {
          key: `${request.id} ${step}`,
          kind: step,
          at: step === 'ended' ? request.expiresAt : null,
        },
      ]
    : timed
}
