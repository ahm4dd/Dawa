import { medicine } from './medicine.ts'
import { pharmacyDetails, pharmacyRef } from './pharmacy.ts'
import { z } from './zod.ts'

/** The end of the range of `P-23`. The server knows the limit in force. */
export const packs = z.int().min(1).max(50)

/** The prototype asks for one medicine at a time (SRS Appendix F.1). */
export const askBody = z.strictObject({ medicineId: z.uuid(), packs })
export type AskBody = z.infer<typeof askBody>

export const created = z.strictObject({ id: z.uuid() })
export type Created = z.infer<typeof created>

/** What the patient sees. Only positive answers name a pharmacy. */
export const patientRequest = z.strictObject({
  id: z.uuid(),
  medicine,
  packs,
  askedAt: z.iso.datetime(),
  progress: z.strictObject({ asked: z.int(), answered: z.int() }),
  offers: z.array(z.strictObject({ pharmacy: pharmacyDetails, answeredAt: z.iso.datetime() })),
  /** Offers that a pharmacy took back. The patient has already seen them (FR-RSP-013). */
  withdrawn: z.array(
    z.strictObject({
      pharmacy: pharmacyRef,
      answeredAt: z.iso.datetime(),
      withdrawnAt: z.iso.datetime(),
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

export const answer = z.enum(['available', 'unavailable'])
export type Answer = z.infer<typeof answer>
export const answerBody = z.strictObject({ answer })
export type AnswerBody = z.infer<typeof answerBody>

/** What a pharmacy sees. INV-03: strict, so nothing about the patient can be added by accident. */
export const pharmacyRequest = z.strictObject({
  id: z.uuid(),
  medicine,
  packs,
  askedAt: z.iso.datetime(),
  answer: answer.nullable(),
  answerUntil: z.iso.datetime(),
  /** The same for every pharmacy that was asked. Says nothing about reservations (FR-REQ-043). */
  closed: z.boolean(),
})
export const pharmacyRequestList = z.array(pharmacyRequest)
export type PharmacyRequest = z.infer<typeof pharmacyRequest>
