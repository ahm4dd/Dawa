import { z } from './zod.ts'

const count = z.int().nonnegative()
/** Two fixed periods. With free dates, two that overlap would show a single hour. */
const inBoth = <Shape extends z.ZodType>(shape: Shape) =>
  z.strictObject({ week: shape, month: shape })

/**
 * How a pharmacy answers (FR-PHA-040). Everything belongs to the day on which the request came. It
 * names nobody and no medicine (INV-03), and never says that somebody else was faster (FR-REQ-043).
 */
export const requestNumbers = inBoth(
  z.strictObject({
    received: count,
    answered: count,
    /** Not answered yet, and it still can be. */
    waiting: count,
    /** From the request to the first answer, the middle one of all. Null without an answer. */
    secondsToAnswer: count.nullable(),
    /** One for each medicine: the answer that stands now. */
    answers: count,
    /** Of them, those with which the patient could reserve (BR-01). */
    positive: count,
  }),
)
export type RequestNumbers = z.infer<typeof requestNumbers>

/** What became of the reservations. Each is counted once, on the day it was made. */
export const reservationNumbers = inBoth(
  z.strictObject({
    made: count,
    /** Also if it ended in another way later. */
    setAside: count,
    /** Neither set aside nor declined yet, and it still can be. */
    waiting: count,
    /** Set aside, and nobody knows yet how it ends. */
    held: count,
    collected: count,
    declined: count,
    /** Neither set aside nor declined in time. */
    lapsed: count,
    /** Cancelled by the staff after it was set aside (BR-02). */
    calledOff: count,
    /** By the patient, at the counter, or because the pharmacy was stopped. Nobody's fault (BR-03). */
    otherwise: count,
  }),
)
export type ReservationNumbers = z.infer<typeof reservationNumbers>

/**
 * What happens in all of Dawa now, for administrators (FR-ADM-008). Counts only: no medicine, no
 * reference and no pharmacy (INV-03, INV-11).
 */
export const requestOverview = z.strictObject({
  /** Somebody waits for an answer, or has one and can still reserve. */
  open: count,
  /** Of them, those to which no pharmacy has said anything yet. */
  unanswered: count,
  /** In the last hour, one for each request and pharmacy. */
  askedLastHour: count,
})
export type RequestOverview = z.infer<typeof requestOverview>

/** Alerts about work in the last 24 hours (FR-NOT-011). Tests and checks do not count. */
export const alertOverview = z.strictObject({
  /** Without keys this server sends none at all. */
  isOn: z.boolean(),
  arrived: count,
  /**
   * The push service did not take them, or nobody tried. Not those that were not needed any more,
   * unless they were refused before.
   */
  failed: count,
  /** It did, but the device has not said in time that it showed them. */
  silent: count,
  /** The numbers of those that are open and where no device gets alerts, or nobody has one. */
  unreachedPharmacies: z.array(z.int()),
  /** Devices that get no alerts any more, until their owner switches them on again. */
  brokenDevices: count,
})
export type AlertOverview = z.infer<typeof alertOverview>
