import type { PatientRequest, RequestLine, ReserveInput } from '@dawa/contracts'

type Offered = PatientRequest['offers'][number]['lines'][number]

export interface OfferedLine extends RequestLine, Pick<Offered, 'answer' | 'offered'> {
  /** Reserved already, here or elsewhere, so it cannot be chosen (FR-RSP-026). */
  readonly isReserved: boolean
}

/** A pharmacist says which medicine a typed name means, and the patient has to agree (FR-RES-003). */
export const isMeant = ({ answer, offered }: OfferedLine): boolean =>
  answer === 'alternative' && offered !== null

/** The pharmacy has it, but fewer packs than the patient asked for (FR-RSP-002). */
export const isFewer = ({ answer, offered }: OfferedLine): boolean =>
  answer === 'partial' && offered !== null

/** What the patient accepts although it is not what was asked for, exactly as the page shows it. */
export const acceptedIn = (lines: readonly OfferedLine[]): ReserveInput['accepted'] =>
  lines.flatMap(({ id, answer, offered }) =>
    (answer === 'alternative' || answer === 'partial') && offered
      ? [{ lineId: id, medicineId: offered.medicine.id, packs: offered.packs }]
      : [],
  )

/** Exactly what a pharmacy offers for one medicine. */
const contentOf = ({ id, packs, offered }: OfferedLine): string =>
  [id, offered?.medicine.id, offered?.packs ?? packs].join(' ')

/**
 * What a tick of the patient belongs to. A tick for a medicine that the pharmacist has chosen is for
 * that one only. A medicine of the list stays the same medicine, however many packs there are.
 */
const tickOf = (line: OfferedLine): string => (isMeant(line) ? contentOf(line) : line.id)

/**
 * What would be reserved. `changed` is what the patient has done with the ticks: a medicine of the
 * list is taken unless somebody takes it out, also if the list changes. What a pharmacist has chosen
 * is taken only if somebody ticks it. Of one medicine there is nothing to choose.
 */
export const chosenOf = (
  free: readonly OfferedLine[],
  changed: readonly string[],
  asked: number,
): readonly OfferedLine[] =>
  asked > 1 ? free.filter((line) => isMeant(line) === changed.includes(tickOf(line))) : free

/** The same list of changes, from the ticks that are set now. */
export const changedBy = (free: readonly OfferedLine[], ticked: readonly string[]): string[] =>
  free.filter((line) => isMeant(line) === ticked.includes(line.id)).map((line) => tickOf(line))

/** What is taken without a tick of the patient, so a change of it has to be read again. */
export const toRead = (free: readonly OfferedLine[], asked: number): string[] =>
  free.filter((line) => asked === 1 || !isMeant(line)).map((line) => contentOf(line))

/**
 * Whether the patient has something new to read before they can reserve (FR-RES-003): something else
 * or another number than they have read, in both directions, or something that is not as they asked.
 */
export const hasNews = (
  free: readonly OfferedLine[],
  read: readonly string[],
  asked: number,
): boolean =>
  free.some((line) => {
    if (asked > 1 && isMeant(line)) return false
    if (read.includes(contentOf(line))) return false
    return isMeant(line) || isFewer(line) || read.some((each) => each.startsWith(`${line.id} `))
  })
