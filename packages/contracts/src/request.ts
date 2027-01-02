import { medicine } from './medicine.ts'
import { namedPharmacy, pharmacyDetails } from './pharmacy.ts'
import { z } from './zod.ts'

/** The end of the range of `P-23`. The server knows the limit in force. */
export const packs = z.int().min(1).max(50)

/**
 * A medicine of the list. In small letters, as the database writes an ID: two texts of one medicine
 * must be the same, or a limit could be avoided with capitals (FR-ABU-003).
 */
export const medicineId = z.uuid().toLowerCase()

/** The end of the range of `P-05`. The server knows the limit in force. */
export const MOST_LINES = 10

/** `P-70`: the longest name, strength and form that a patient can type. */
export const TYPED_LENGTHS = { name: 80, strength: 30, form: 30 } as const

/** Signs that only say in which direction to read. Nobody sees them, and pasted text has them. */
const DIRECTIONS = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/gu
const typedText = () => z.string().overwrite((text) => text.replaceAll(DIRECTIONS, '').trim())

const typedPart = (most: number) =>
  typedText()
    .max(most)
    .transform((text) => text || null)
    .nullable()

/** A medicine that is not in the list, in the words of the patient (FR-REQ-017). */
const typedBody = z.strictObject({
  name: typedText().min(2).max(TYPED_LENGTHS.name),
  /** Null or empty if the patient does not know it. */
  strength: typedPart(TYPED_LENGTHS.strength),
  form: typedPart(TYPED_LENGTHS.form),
})

/** One request for several medicines (FR-REQ-001), each from the list or typed (FR-REQ-002). */
export const askBody = z.strictObject({
  lines: z
    .array(
      z.union([z.strictObject({ medicineId, packs }), z.strictObject({ typed: typedBody, packs })]),
    )
    .min(1)
    .max(MOST_LINES),
})
export type AskBody = z.infer<typeof askBody>

export const created = z.strictObject({ id: z.uuid() })
export type Created = z.infer<typeof created>

/** What people can say on the phone, such as `R-7KQ2M` (FR-REQ-011). */
const reference = z.string()

export const typedName = z.strictObject({
  name: z.string(),
  strength: z.string().nullable(),
  form: z.string().nullable(),
})
export type TypedName = z.infer<typeof typedName>

/** One medicine of a request, in the order of the patient. */
export const requestLine = z.strictObject({
  id: z.uuid(),
  /** Null for a typed name. */
  medicine: medicine.nullable(),
  /**
   * What the patient has typed. It does not say which medicine it is (DR-13). Null for a medicine
   * of the list. If both are null, the typed text was deleted after `P-69` days.
   */
  typed: typedName.nullable(),
  packs,
})
export type RequestLine = z.infer<typeof requestLine>

export const lineIds = z.array(z.uuid()).min(1).max(MOST_LINES)

/** Which medicine a pharmacy has, and how many packs of it. */
const offeredMedicine = z.strictObject({ medicine, packs })
export type OfferedMedicine = z.infer<typeof offeredMedicine>

/**
 * Without it: what runs and the newest of what is over. With it: at most 50 older ones (FR-ACC-020),
 * and fewer mean that there are no more. It is the ID of a request of the same patient.
 */
export const historyPart = z.strictObject({ before: z.uuid().optional() })
export type HistoryPart = z.infer<typeof historyPart>

/** What the patient sees. Only positive answers name a pharmacy. */
export const patientRequest = z.strictObject({
  id: z.uuid(),
  reference,
  lines: z.array(requestLine),
  askedAt: z.iso.datetime(),
  progress: z.strictObject({ asked: z.int(), answered: z.int() }),
  /** The best first, and at most `P-11` pharmacies (FR-RSP-022, FR-RSP-024). */
  offers: z.array(
    z.strictObject({
      pharmacy: pharmacyDetails,
      /** The medicines that it has. */
      lines: z
        .array(
          z.strictObject({
            id: z.uuid(),
            answeredAt: z.iso.datetime(),
            /**
             * `partial`: fewer packs than the patient asked for, and the patient must accept that.
             * `alternative`: a pharmacist takes a typed name for this medicine, and the patient must
             * accept it. `unlisted`: the pharmacy has it, but it cannot be reserved (FR-RSP-014).
             */
            answer: z.enum(['available', 'partial', 'alternative', 'unlisted']),
            /** Null if it is `unlisted`. */
            offered: offeredMedicine.nullable(),
          }),
        )
        .min(1),
    }),
  ),
  /** What the patient has seen before and cannot choose now. */
  earlierOffers: z.array(
    z.strictObject({
      pharmacy: namedPharmacy,
      lineId: z.uuid(),
      answeredAt: z.iso.datetime(),
      /** The pharmacy took it back (FR-RSP-013). Null if better offers have taken its place. */
      withdrawnAt: z.iso.datetime().nullable(),
    }),
  ),
  /** Pharmacies can answer until then. */
  answersUntil: z.iso.datetime(),
  /** The patient can reserve until then. Later than `answersUntil` after a failed hold. */
  expiresAt: z.iso.datetime(),
  /** The patient has closed it: no more answers or reservations. */
  closed: z.boolean(),
  /** Its time is over, and nothing is reserved any more. */
  ended: z.boolean(),
})
export const patientRequestList = z.array(patientRequest)
export type PatientRequest = z.infer<typeof patientRequest>

/** `not-askable`: "cannot be asked for here". The patient sees it as not available (FR-RSP-014). */
export const answer = z.enum([
  'available',
  'partial',
  'alternative',
  'unlisted',
  'unavailable',
  'not-askable',
])
export type Answer = z.infer<typeof answer>
/** A listed medicine is there, there in part, or not there. A typed name takes the other answers and "unavailable". */
const lineAnswer = z.discriminatedUnion('answer', [
  z.strictObject({ lineId: z.uuid(), answer: answer.exclude(['partial', 'alternative']) }),
  /** At least one pack, and fewer than the patient asked for (FR-RSP-002). */
  z.strictObject({ lineId: z.uuid(), answer: z.literal('partial'), packs }),
  z.strictObject({
    lineId: z.uuid(),
    answer: z.literal('alternative'),
    /** The medicine of the list that the pharmacist takes the typed name for. */
    medicineId,
    packs,
  }),
])
export type LineAnswer = z.infer<typeof lineAnswer>
/** For the whole request at once: one answer for each of its medicines. */
export const answerBody = z.strictObject({ answers: z.array(lineAnswer).min(1).max(MOST_LINES) })
export type AnswerBody = z.infer<typeof answerBody>
/** Corrects the answer for one medicine (FR-RSP-011). */
export const changeBody = lineAnswer

/** What a pharmacy sees. INV-03: strict, so nothing about the patient can be added by accident. */
export const pharmacyRequest = z.strictObject({
  id: z.uuid(),
  reference,
  /** All of them have an answer, or none. */
  lines: z.array(
    requestLine.extend({
      answer: answer.nullable(),
      /** What this pharmacy has offered. Null without a positive answer. */
      offered: offeredMedicine.nullable(),
    }),
  ),
  askedAt: z.iso.datetime(),
  answerUntil: z.iso.datetime(),
  /** The same for every pharmacy that was asked. Says nothing about reservations (FR-REQ-043). */
  closed: z.boolean(),
})
export const pharmacyRequestList = z.array(pharmacyRequest)
export type PharmacyRequest = z.infer<typeof pharmacyRequest>

/** How a pharmacy has answered. With a text it is about the medicine that was found (FR-RSP-015). */
export const ownAnswer = z.enum(['had', 'had-not', 'none'])
export type OwnAnswer = z.infer<typeof ownAnswer>

/** Which closed requests staff look for. In the body, because somebody could type a name. */
export const earlierSearch = z.strictObject({
  /** A medicine, or a whole reference with or without "R-". */
  text: z.string().trim().min(2).max(60).optional(),
  answer: ownAnswer.optional(),
  /** The last one that they have. It must be one of this pharmacy. */
  before: z.uuid().optional(),
})
export type EarlierSearch = z.infer<typeof earlierSearch>

export const earlierRequests = z.strictObject({
  /** At most 50, the newest first. Fewer mean that there are no more. */
  requests: pharmacyRequestList,
  /** Nothing has this name, so these are medicines with a similar one. */
  areSimilar: z.boolean(),
  /** `P-71`: how far back this looks. */
  days: z.int(),
  /** `P-69`: how long names that patients have typed can be found. */
  typedDays: z.int(),
})
export type EarlierRequests = z.infer<typeof earlierRequests>
