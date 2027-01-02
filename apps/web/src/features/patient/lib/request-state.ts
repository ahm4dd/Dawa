import { serverNow } from '@/lib/clock'
import { time } from '@/lib/format'
import { openingAt } from '@/lib/opening'
import { nameOfPharmacy } from '@/lib/pharmacy-name'

import type { Texts } from '@/lib/i18n'
import type {
  PatientEndedReservation,
  PatientRequest,
  PatientReservation,
  NamedPharmacy,
  RequestLine,
} from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'

/** One request with everything that belongs to it. */
export interface Activity {
  readonly request: PatientRequest
  /** Each holds some of the medicines, and no medicine is in two of them (INV-04). */
  readonly reservations: readonly PatientReservation[]
  /** Reservations that ended without collection, newest first. */
  readonly ended: readonly PatientEndedReservation[]
}

export type Step = 'waiting' | 'choose' | 'none' | 'closed' | 'ended' | PatientReservation['state']
type Offer = PatientRequest['offers'][number]

const holderOf = ({ reservations }: Activity, lineId: string): PatientReservation | undefined =>
  reservations.find(({ lineIds }) => lineIds.includes(lineId))

export const isFree = (activity: Activity, lineId: string): boolean =>
  holderOf(activity, lineId) === undefined

/** Where one medicine of a request stands, for the patient. */
export function lineStep(activity: Activity, lineId: string): Step {
  const { progress, offers, closed, ended, answersUntil, expiresAt } = activity.request
  const now = serverNow().getTime()
  const holder = holderOf(activity, lineId)
  if (holder) return holder.state
  if (closed) return 'closed'
  // While another medicine is still held, the request itself has not ended (FR-REQ-042).
  if (ended || Date.parse(expiresAt) <= now) return 'ended'
  if (offers.some(({ lines }) => lines.some(({ id }) => id === lineId))) return 'choose'
  // After a failed hold the patient has more time, but the pharmacies do not (FR-REQ-045).
  const isAnswerable = Date.parse(answersUntil) > now
  return isAnswerable && progress.answered < progress.asked ? 'waiting' : 'none'
}

/** In the order of the medicines. */
export const stepsOf = (activity: Activity): Step[] =>
  activity.request.lines.map(({ id }) => lineStep(activity, id))

/** What matters most to the patient comes first: a code that waits, and then a choice. */
const BY_WEIGHT = [
  'confirmed',
  'choose',
  'pending',
  'waiting',
  'collected',
  'none',
  'closed',
  'ended',
] as const satisfies readonly Step[]

/** Where the whole request stands. */
export function stepOf(activity: Activity): Step {
  const steps = new Set(stepsOf(activity))
  return BY_WEIGHT.find((step) => steps.has(step)) ?? 'none'
}

/**
 * How many packs of a medicine it is about: what is reserved, or else what was asked for. The
 * reservation can hold fewer (FR-RSP-002).
 */
export const packsOf = (activity: Activity, { id, packs }: RequestLine): number => {
  const holder = holderOf(activity, id)
  return holder?.medicines[holder.lineIds.indexOf(id)]?.packs ?? packs
}

/** All packs were recalled, so it stayed at the pharmacy, and the patient took only the others. */
export const isKeptBack = ({ lineIds, medicines }: PatientReservation, lineId: string): boolean =>
  medicines[lineIds.indexOf(lineId)]?.isKeptBack === true

/** What a reservation holds, in the order in which the patient asked. */
export const heldIn = (
  { lineIds, medicines }: PatientReservation,
  lines: readonly RequestLine[],
): PatientReservation['medicines'] =>
  lines.flatMap(({ id }) => medicines[lineIds.indexOf(id)] ?? [])

/** Nobody can answer or reserve any more. */
export const isOver = (step: Step): step is 'closed' | 'ended' =>
  step === 'closed' || step === 'ended'

export const isRunning = (step: Step): boolean =>
  step !== 'none' && !isOver(step) && step !== 'collected'

/** The pharmacies that have something which is not reserved yet, with only these medicines. */
export const openOffers = (activity: Activity): Offer[] =>
  activity.request.offers
    .map(({ pharmacy, lines }) => ({
      pharmacy,
      lines: lines.filter(({ id }) => isFree(activity, id)),
    }))
    .filter(({ lines }) => lines.length > 0)

/** Somebody has a medicine, but nobody can go there now (FR-RSP-025). */
export const areAllClosed = (offers: readonly Offer[], now: Date): boolean =>
  offers.length > 0 && offers.every(({ pharmacy }) => !openingAt(pharmacy.openings, now).isOpen)

/** Whether one of them opens while the request still runs. After that there is nothing to wait for. */
export const opensInTime = (offers: readonly Offer[], expiresAt: string, now: Date): boolean =>
  offers.some(({ pharmacy }) => {
    const { changesAt } = openingAt(pharmacy.openings, now)
    return changesAt !== null && Date.parse(changesAt) < Date.parse(expiresAt)
  })

/**
 * A licence ends at midnight, and the patient may open the app only the next morning or evening.
 * After that the history still says it.
 */
const WARNED_MS = 24 * 60 * 60_000

/** The last failed reservation of this medicine, if nobody holds it now. */
export const lastEnded = (
  activity: Activity,
  lineId: string,
): PatientEndedReservation | undefined =>
  isFree(activity, lineId)
    ? activity.ended.find(({ lineIds }) => lineIds.includes(lineId))
    : undefined

export const DO_NOT_GO_TEXTS = {
  'stopped': 'patient.stopped',
  'called-off': 'patient.calledOff',
} as const satisfies Partial<Record<PatientEndedReservation['state'], MessageKey>>
type Broken = keyof typeof DO_NOT_GO_TEXTS

export const isBroken = (state: string): state is Broken => state in DO_NOT_GO_TEXTS

export interface DoNotGo extends NamedPharmacy {
  readonly why: Broken
  /** The medicines that are not there for the patient. */
  readonly lineIds: readonly string[]
}

/**
 * The pharmacies where the patient must not go: they had a reservation, and have stopped
 * (FR-ADM-004) or cannot keep it (FR-RES-020). More important than everything else about the
 * request, also after it is over.
 */
export function doNotGoTo(activity: Activity): DoNotGo[] {
  const places = new Map<string, DoNotGo>()
  for (const { id } of activity.request.lines) {
    const last = lastEnded(activity, id)
    if (!last || !isBroken(last.state)) continue
    const { pharmacy, endedAt, state } = last
    const there = activity.request.offers.find((offer) => offer.pharmacy.id === pharmacy.id)
    // Whoever has stopped offers nothing. Whoever only cannot keep this one may still offer others,
    // so there only a new answer about this medicine counts.
    const isBack =
      state === 'stopped'
        ? there !== undefined
        : there?.lines.some((line) => line.id === id && line.answeredAt > endedAt) === true
    const isLongAgo = serverNow().getTime() - Date.parse(endedAt) > WARNED_MS
    if (isBack || isLongAgo) continue
    const known = places.get(pharmacy.id)
    places.set(pharmacy.id, {
      ...pharmacy,
      why: known?.why === 'stopped' ? 'stopped' : state,
      lineIds: [...(known?.lineIds ?? []), id],
    })
  }
  return [...places.values()]
}

/** Something is still to do or to know about it. Everything else is an earlier request. */
export const isNow = (activity: Activity): boolean =>
  doNotGoTo(activity).length > 0 || isRunning(stepOf(activity))

/** What these medicines, which all stand at the same step, wait for. */
export function describeStep(
  activity: Activity,
  step: Step,
  lines: readonly RequestLine[],
  now: Date,
  t: Texts['t'],
): string {
  const ids = new Set(lines.map(({ id }) => id))
  const offers = openOffers(activity).filter((offer) => offer.lines.some(({ id }) => ids.has(id)))
  const holder = activity.reservations.find((each) => each.lineIds.some((id) => ids.has(id)))
  const named = holder?.pharmacy ?? offers[0]?.pharmacy
  const pharmacy = named ? nameOfPharmacy(named) : ''
  switch (step) {
    case 'waiting':
      return t('patient.answers', activity.request.progress)
    case 'choose':
      if (areAllClosed(offers, now)) return t('status.allClosed')
      return offers.length === 1
        ? t('event.offer', { pharmacy })
        : t('status.offers', { count: offers.length })
    case 'pending':
      return t('status.pending', { pharmacy })
    case 'confirmed':
      return t('status.ready', { pharmacy, time: holder?.endsAt ? time(holder.endsAt) : '' })
    case 'collected':
      return holder && lines.every(({ id }) => isKeptBack(holder, id))
        ? t('recall.keptThere', { pharmacy })
        : t('event.collected', { pharmacy })
    case 'none':
      return t('patient.none')
    case 'closed':
      return t('patient.closed')
    case 'ended':
      return t('patient.ended')
  }
}

/** The request in one line, and the code of the pharmacy that this line names. */
export interface Status {
  readonly text: string
  readonly step: Step | 'stopped'
  readonly code: string | null
}

/** Where not to go comes before everything else. */
export function statusOf(activity: Activity, now: Date, t: Texts['t']): Status {
  const [first] = doNotGoTo(activity)
  if (!first) return progressOf(activity, now, t)
  const pharmacy = nameOfPharmacy(first)
  return { text: t(DO_NOT_GO_TEXTS[first.why], { pharmacy }), step: 'stopped', code: null }
}

/** How far it is, with the name of the pharmacy where one matters. */
export function progressOf(activity: Activity, now: Date, t: Texts['t']): Status {
  const { lines } = activity.request
  const step = stepOf(activity)
  // What stayed at the pharmacy was not collected (CR-40).
  const stayed = (id: string): boolean => activity.reservations.some((each) => isKeptBack(each, id))
  const there = lines.filter(({ id }) => lineStep(activity, id) === step && !stayed(id))
  // Two reservations stand at two pharmacies, and the text names only one.
  const holder = there[0] && holderOf(activity, there[0].id)
  const meant = holder ? there.filter(({ id }) => holder.lineIds.includes(id)) : there
  const status = describeStep(activity, step, meant, now, t)
  // Says so when it is not true for all medicines.
  const text =
    meant.length < lines.length
      ? t('status.some', { status, count: meant.length, all: lines.length })
      : status
  return { text, step, code: holder?.pickupCode ?? null }
}
