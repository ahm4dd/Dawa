/**
 * Whether a patient may ask pharmacies once more (SRS §5.9). The server asks this before each
 * request, and the study of what a prober can learn uses the same function (ADR-0017). It knows
 * nothing of a database, of the time, or of who the patient is.
 */

const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * MINUTE_MS
/** The windows of FR-ABU-004 and FR-ABU-020, which are part of the rules and no parameters. */
const WEEK_MS = 7 * DAY_MS
const MONTH_MS = 30 * DAY_MS

export interface PastRequest {
  readonly id: string
  readonly submittedAt: Date
  /** It counts for `P-07`: `OPEN` or `SATISFIED`, and not opened again after a failed hold. */
  readonly isOpen: boolean
  /** One text for each medicine: the ID, or a typed name in the form in which names are compared. */
  readonly medicines: readonly string[]
}

export interface History {
  /** At least those of the last 7 days, and all that are open. */
  readonly requests: readonly PastRequest[]
  /** Medicines that were set aside and not collected, at least for the last 60 days. */
  readonly notCollected: readonly NotCollected[]
}

export interface NotCollected {
  /** When the time to collect them was over. */
  readonly at: Date
  /** `P-10b`, as it was when they were reserved. */
  readonly pauseDays: number
}

export interface Limits {
  /** `P-06`, in 24 hours. */
  readonly requestsPerDay: number
  /** `P-07`. */
  readonly openRequests: number
  /** `P-08`. */
  readonly sameAgainMinutes: number
  /** `P-53`, in 7 days. */
  readonly medicinesPerWeek: number
  /** `P-10a`, in 30 days. */
  readonly notCollectedPerMonth: number
}

export interface Refusal {
  readonly rule: 'FR-ABU-001' | 'FR-ABU-002' | 'FR-ABU-003' | 'FR-ABU-004' | 'FR-ABU-020'
  /** From then on no rule here stands against it. Without it, something has to end first. */
  readonly until?: Date
  /** The request in which the patient has just asked for the same (FR-ABU-003). */
  readonly requestId?: string
}

const after = (date: Date, ms: number): Date => new Date(date.getTime() + ms)
const oldestFirst = (a: Date, b: Date): number => a.getTime() - b.getTime()

/**
 * Nothing if the patient may ask. Otherwise the rule that says most about what to do now, and the time
 * when the last one of all that refuse ends: an earlier time would be a promise that is not kept.
 */
export function evaluateSubmission(
  history: History,
  wanted: readonly string[],
  limits: Limits,
  at: Date,
): Refusal | undefined {
  const refusals = [
    paused(history, limits, at),
    sameAgain(history, wanted, limits, at),
    tooManyOpen(history, limits),
    tooManyToday(history, limits, at),
    tooManyMedicines(history, wanted, limits, at),
  ].filter((refusal) => refusal !== undefined)
  const [first] = refusals
  if (!first) return undefined
  const { until: _, ...refusal } = first
  const ends = refusals.flatMap(({ until }) => (until ? [until] : []))
  const last = ends.toSorted(oldestFirst).at(-1)
  return { ...refusal, ...(last && ends.length === refusals.length && { until: last }) }
}

/** FR-ABU-020: too often, medicines were set aside for somebody who did not come. */
function paused(history: History, limits: Limits, at: Date): Refusal | undefined {
  const missed = history.notCollected.toSorted((a, b) => oldestFirst(a.at, b.at))
  // The last one that reached the limit. Those before it can lie outside of the 30 days by now.
  const last = missed.findLast(({ at: time }, index) => {
    const first = missed[index - limits.notCollectedPerMonth + 1]
    return first !== undefined && time.getTime() - first.at.getTime() < MONTH_MS
  })
  const until = last && after(last.at, last.pauseDays * DAY_MS)
  return until && until > at ? { rule: 'FR-ABU-020', until } : undefined
}

/** FR-ABU-003: exactly the same medicines. How many packs makes no difference. */
function sameAgain(
  { requests }: History,
  wanted: readonly string[],
  { sameAgainMinutes }: Limits,
  at: Date,
): Refusal | undefined {
  const question = new Set(wanted)
  const last = requests
    .filter(({ medicines }) => new Set(medicines).symmetricDifference(question).size === 0)
    .toSorted((a, b) => oldestFirst(a.submittedAt, b.submittedAt))
    .at(-1)
  if (!last) return undefined
  const until = after(last.submittedAt, sameAgainMinutes * MINUTE_MS)
  return until > at ? { rule: 'FR-ABU-003', until, requestId: last.id } : undefined
}

/** FR-ABU-002, INV-29. */
function tooManyOpen({ requests }: History, { openRequests }: Limits): Refusal | undefined {
  return requests.filter(({ isOpen }) => isOpen).length >= openRequests
    ? { rule: 'FR-ABU-002' }
    : undefined
}

/** FR-ABU-001. */
function tooManyToday(
  { requests }: History,
  { requestsPerDay }: Limits,
  at: Date,
): Refusal | undefined {
  const times = requests
    .map(({ submittedAt }) => submittedAt)
    .filter((time) => after(time, DAY_MS) > at)
    .toSorted(oldestFirst)
  // Once this one is a day old, there is room for one more.
  const oldest = times.at(-requestsPerDay)
  return times.length >= requestsPerDay && oldest
    ? { rule: 'FR-ABU-001', until: after(oldest, DAY_MS) }
    : undefined
}

/** FR-ABU-004: many different medicines are how somebody would find out what a rival has. */
function tooManyMedicines(
  { requests }: History,
  wanted: readonly string[],
  { medicinesPerWeek }: Limits,
  at: Date,
): Refusal | undefined {
  /** How many different ones there would be, if the patient asked at that moment. */
  const countAt = (moment: Date): number =>
    new Set([
      ...wanted,
      ...requests
        .filter(({ submittedAt }) => after(submittedAt, WEEK_MS) > moment)
        .flatMap(({ medicines }) => medicines),
    ]).size
  if (countAt(at) <= medicinesPerWeek) return undefined
  const until = requests
    .map(({ submittedAt }) => after(submittedAt, WEEK_MS))
    .filter((moment) => moment > at)
    .toSorted(oldestFirst)
    .find((moment) => countAt(moment) <= medicinesPerWeek)
  return { rule: 'FR-ABU-004', ...(until && { until }) }
}
