import { isKeptBack, isOver, stepsOf } from './request-state'

import type { Activity, Step } from './request-state'
import type { NamedPharmacy, PatientReservation, RequestLine } from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'

export const HAPPENING_TEXTS = {
  'asked': 'event.asked',
  'offer': 'event.offer',
  'changed': 'event.changed',
  'withdrawn': 'event.withdrawn',
  'none': 'patient.none',
  'reserved': 'event.reserved',
  'ready': 'event.ready',
  'collected': 'event.collected',
  'declined': 'patient.declined',
  'lapsed': 'patient.lapsed',
  'expired': 'patient.expired',
  'called-off': 'event.calledOff',
  'refused': 'patient.refused',
  'cancelled': 'patient.cancelled',
  'stopped': 'event.stopped',
  'closed': 'patient.closed',
  'ended': 'patient.ended',
} as const satisfies Record<string, MessageKey>

export interface Happening {
  readonly key: string
  readonly kind: keyof typeof HAPPENING_TEXTS
  /** Null where the server does not say when. */
  readonly at: string | null
  /** Its number, which says which one it is. */
  readonly pharmacy?: number
  readonly name?: NamedPharmacy['name']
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
  /** A new answer takes the place of the one before at the same moment. */
  const isReplaced = (one: (typeof request.earlierOffers)[number]): boolean =>
    seen.some(
      ({ pharmacy, lineId, answeredAt }) =>
        pharmacy.id === one.pharmacy.id && lineId === one.lineId && answeredAt === one.withdrawnAt,
    )
  const replaced = request.earlierOffers.filter((one) => isReplaced(one))
  for (const { pharmacy, lineId, answeredAt } of seen) {
    const isChange = replaced.some(
      (one) =>
        one.pharmacy.id === pharmacy.id && one.lineId === lineId && one.withdrawnAt === answeredAt,
    )
    const kind = isChange ? 'changed' : 'offer'
    const key = `${request.id} ${kind} ${pharmacy.number} ${answeredAt}`
    add({ key, kind, at: answeredAt, pharmacy: pharmacy.number, name: pharmacy.name }, [lineId])
  }
  for (const one of request.earlierOffers) {
    // FR-RSP-013: only if the pharmacy does not have it any more.
    if (replaced.includes(one)) continue
    const { pharmacy, lineId, answeredAt, withdrawnAt } = one
    // Refusing a reservation takes back the offer too, and that is told below.
    const isRefusal = ended.some(
      (end) =>
        (end.state === 'declined' || end.state === 'called-off') &&
        end.pharmacy.id === pharmacy.id &&
        end.lineIds.includes(lineId) &&
        end.endedAt >= answeredAt,
    )
    if (isRefusal || withdrawnAt === null) continue
    const key = `${request.id} withdrawn ${pharmacy.number} ${withdrawnAt}`
    add(
      { key, kind: 'withdrawn', at: withdrawnAt, pharmacy: pharmacy.number, name: pharmacy.name },
      [lineId],
    )
  }
  for (const one of [...reservations, ...ended]) {
    const tell = (
      kind: Happening['kind'],
      at: string | null,
      lineIds: readonly string[] = one.lineIds,
    ): void => {
      const { number, name } = one.pharmacy
      if (at) add({ key: `${one.id} ${kind}`, kind, at, pharmacy: number, name }, lineIds)
    }
    tell('reserved', one.reservedAt)
    tell('ready', one.setAsideAt)
    if ('endedAt' in one) tell(one.state, one.endedAt)
    else {
      const taken = one.lineIds.filter((id) => !isKeptBack(one, id))
      tell('collected', one.collectedAt, taken)
    }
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
export function topicOf(
  { kind, pharmacy, lineIds }: Pick<Happening, 'kind' | 'pharmacy' | 'lineIds'>,
  { request }: Activity,
): string {
  const isAboutAll = lineIds.length === request.lines.length
  if (request.lines.length === 1) return request.id
  if (kind === 'offer' || kind === 'changed' || kind === 'withdrawn') return `${request.id} offers`
  if (kind === 'none' || kind === 'ended') return `${request.id} ${isAboutAll ? 'offers' : 'rest'}`
  return `${request.id} at ${pharmacy}`
}

/** A reservation that the patient should collect soon (FR-RES-014). */
export interface Reminder {
  readonly key: string
  readonly activity: Activity
  readonly reservation: PatientReservation
  readonly until: string
}

export const remindersOf = (activity: Activity, now: Date): Reminder[] =>
  activity.reservations.flatMap((reservation) => {
    const { id, remindAt, endsAt } = reservation
    const isDue = remindAt !== null && Date.parse(remindAt) <= now.getTime()
    return isDue && endsAt !== null && Date.parse(endsAt) > now.getTime()
      ? [{ key: `${id} reminder`, activity, reservation, until: endsAt }]
      : []
  })

/**
 * How many packs the news about one medicine is about. Nothing where nobody has said a number, as
 * for an answer that is taken back. Nothing also for a typed name: the packs are those of the
 * medicine that the pharmacist has chosen, which the notice does not name (FR-RES-003).
 */
export function packsIn(
  { kind, pharmacy }: Pick<Happening, 'kind' | 'pharmacy'>,
  { request, reservations }: Activity,
  { id, medicine, packs }: RequestLine,
): number | undefined {
  const isTyped = medicine === null
  switch (kind) {
    case 'offer':
    case 'changed': {
      const offer = request.offers.find((each) => each.pharmacy.number === pharmacy)
      const line = offer?.lines.find((each) => each.id === id)
      // Without a number of its own, the pharmacy has all that was asked for (FR-RSP-002).
      return line && !isTyped ? (line.offered?.packs ?? packs) : undefined
    }
    case 'reserved':
    case 'ready':
    case 'collected': {
      const holder = reservations.find(
        (each) => each.pharmacy.number === pharmacy && each.lineIds.includes(id),
      )
      return isTyped ? undefined : holder?.medicines[holder.lineIds.indexOf(id)]?.packs
    }
    case 'asked':
    case 'none':
    case 'ended':
      return packs
    default:
      return undefined
  }
}
