import { nameOfPharmacy } from '@/lib/pharmacy-name'

import {
  areAllClosed,
  describeStep,
  DO_NOT_GO_TEXTS,
  doNotGoTo,
  isFree,
  lineStep,
  openOffers,
} from './request-state'

import type { Activity, Step } from './request-state'
import type { Texts } from '@/lib/i18n'
import type { RequestLine } from '@dawa/contracts'

/** One thing that a patient has to do, or waits for. A request can have several. */
export interface Running {
  readonly key: string
  readonly activity: Activity
  readonly step: (typeof BY_URGENCY)[number]
  readonly text: string
  /** The medicines that it is about. */
  readonly lines: readonly RequestLine[]
  /** How long it is still possible (NFR-USE-05). */
  readonly until: string | null
  readonly code: string | null
  readonly canChoose: boolean
}

/** Nobody may go to the wrong place, and what waits at a counter does not wait for long. */
const BY_URGENCY = [
  'stopped',
  'confirmed',
  'choose',
  'pending',
  'waiting',
  'none',
] as const satisfies readonly (Step | 'stopped')[]

const NOTHING = { until: null, code: null, canChoose: false } as const

/** A medicine that the pharmacy knows only by its name cannot be reserved (FR-RSP-014). */
function canReserve(activity: Activity, now: Date): boolean {
  const offers = openOffers(activity).filter(({ lines }) =>
    lines.some(({ answer }) => answer !== 'unlisted'),
  )
  return offers.length > 0 && !areAllClosed(offers, now)
}

function partsOf(activity: Activity, now: Date, t: Texts['t']): Running[] {
  const { request, reservations } = activity
  const { lines } = request
  const places = doNotGoTo(activity).map(({ id, name, why, lineIds }): Running => {
    const pharmacy = nameOfPharmacy({ name })
    return {
      ...NOTHING,
      key: `${request.id} not to ${id}`,
      activity,
      step: 'stopped',
      text: t(DO_NOT_GO_TEXTS[why], { pharmacy }),
      lines: lines.filter((line) => lineIds.includes(line.id)),
    }
  })
  // Two reservations have two codes and two pharmacies.
  const held = reservations.flatMap(({ id, state, lineIds, endsAt, pickupCode }): Running[] => {
    if (state === 'collected') return []
    const there = lines.filter((line) => lineIds.includes(line.id))
    return [
      {
        ...NOTHING,
        key: id,
        activity,
        step: state,
        text: describeStep(activity, state, there, now, t),
        lines: there,
        until: endsAt,
        code: pickupCode,
      },
    ]
  })
  const free = (['choose', 'waiting', 'none'] as const).flatMap((step): Running[] => {
    const there = lines.filter(({ id }) => isFree(activity, id) && lineStep(activity, id) === step)
    if (there.length === 0) return []
    return [
      {
        ...NOTHING,
        key: `${request.id} ${step}`,
        activity,
        step,
        text: describeStep(activity, step, there, now, t),
        lines: there,
        until: step === 'none' ? null : request.expiresAt,
        canChoose: step === 'choose' && canReserve(activity, now),
      },
    ]
  })
  // What nobody has is only worth a word beside something that still runs.
  const all = [...places, ...held, ...free]
  return all.every(({ step }) => step === 'none') ? [] : all
}

/** Everything that is running, the most urgent first. Nothing for what is over. */
export const runningOf = (activities: readonly Activity[], now: Date, t: Texts['t']): Running[] =>
  activities
    .flatMap((activity) => partsOf(activity, now, t))
    .toSorted(
      (one, two) =>
        BY_URGENCY.indexOf(one.step) - BY_URGENCY.indexOf(two.step) ||
        // What must be collected sooner. Otherwise the newest stays first.
        (one.step === 'confirmed' ? (one.until ?? '').localeCompare(two.until ?? '') : 0),
    )
