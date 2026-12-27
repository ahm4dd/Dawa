import { isOver, stepsOf } from './request-state'

import type { Activity, Step } from './request-state'
import type { MessageKey } from '@dawa/i18n'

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
  stopped: 'event.stopped',
  closed: 'patient.closed',
  ended: 'patient.ended',
} as const satisfies Record<string, MessageKey>

export interface Happening {
  readonly key: string
  readonly kind: keyof typeof HAPPENING_TEXTS
  /** Null where the server does not say when. */
  readonly at: string | null
  readonly pharmacy?: number
  /** The medicines that it is about, in the order of the request. */
  readonly lineIds: readonly string[]
}

const isLast = (step: Step): step is 'none' | 'closed' | 'ended' => step === 'none' || isOver(step)

/**
 * The story of a request, oldest first. A pharmacy without the medicine is only counted and never
 * named (FR-RSP-009), so that nobody can collect what a pharmacy does not have (INV-11).
 */
export function happeningsOf(activity: Activity): Happening[] {
  const { request, reservations, ended } = activity
  const order = request.lines.map(({ id }) => id)
  const all = new Map<string, Happening>()
  /** What one pharmacy does with several medicines at one moment is one event. */
  const add = (happening: Omit<Happening, 'lineIds'>, lineIds: readonly string[]): void => {
    const known = new Set([...(all.get(happening.key)?.lineIds ?? []), ...lineIds])
    all.set(happening.key, { ...happening, lineIds: order.filter((id) => known.has(id)) })
  }
  add({ key: request.id, kind: 'asked', at: request.askedAt }, order)

  const seen = [
    ...request.offers.flatMap(({ pharmacy, lines }) =>
      lines.map(({ id, answeredAt }) => ({ pharmacy, lineId: id, answeredAt })),
    ),
    ...request.earlierOffers,
  ]
  for (const { pharmacy, lineId, answeredAt } of seen) {
    const key = `${request.id} offer ${pharmacy.number} ${answeredAt}`
    add({ key, kind: 'offer', at: answeredAt, pharmacy: pharmacy.number }, [lineId])
  }
  for (const { pharmacy, lineId, answeredAt, withdrawnAt } of request.earlierOffers) {
    // Refusing a reservation takes back the offer too, and that is told below.
    const isRefusal = ended.some(
      (one) =>
        one.state === 'declined' &&
        one.pharmacy.id === pharmacy.id &&
        one.lineIds.includes(lineId) &&
        one.endedAt >= answeredAt,
    )
    if (isRefusal || withdrawnAt === null) continue
    const key = `${request.id} withdrawn ${pharmacy.number} ${withdrawnAt}`
    add({ key, kind: 'withdrawn', at: withdrawnAt, pharmacy: pharmacy.number }, [lineId])
  }
  for (const one of [...reservations, ...ended]) {
    const tell = (kind: Happening['kind'], at: string | null): void => {
      if (at)
        add({ key: `${one.id} ${kind}`, kind, at, pharmacy: one.pharmacy.number }, one.lineIds)
    }
    tell('reserved', one.reservedAt)
    tell('ready', one.setAsideAt)
    if ('endedAt' in one) tell(one.state, one.endedAt)
    else tell('collected', one.collectedAt)
  }
  const steps = stepsOf(activity)
  const last = steps.find((step) => isLast(step))
  const about = order.filter((_, index) => steps[index] === last)
  // Not always the newest: what is reserved goes on after the time of the request. A request that
  // got more time can end again (FR-REQ-045).
  if (last === 'ended') {
    const at = request.expiresAt
    add({ key: `${request.id} ended ${at}`, kind: last, at }, about)
  }
  const timed = [...all.values()].toSorted(
    (one, two) => Date.parse(one.at ?? '') - Date.parse(two.at ?? ''),
  )
  if (!last || last === 'ended') return timed
  return [...timed, { key: `${request.id} ${last}`, kind: last, at: null, lineIds: about }]
}

/**
 * Later news about a request says more than earlier news about the same thing. Of several medicines,
 * one can wait at a counter while nobody has another, and neither may hide the other.
 */
export function topicOf({ kind, pharmacy, lineIds }: Happening, { request }: Activity): string {
  const isAboutAll = lineIds.length === request.lines.length
  if (request.lines.length === 1) return request.id
  if (kind === 'offer' || kind === 'withdrawn') return `${request.id} offers`
  if (kind === 'none' || kind === 'ended') return `${request.id} ${isAboutAll ? 'offers' : 'rest'}`
  return `${request.id} at ${pharmacy}`
}
