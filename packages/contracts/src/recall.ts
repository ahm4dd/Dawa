import { medicine, recallNotice } from './medicine.ts'
import { z } from './zod.ts'

/** What an administrator has recorded (FR-ADM-040). The audit record says who it was. */
export const recall = recallNotice.extend({
  id: z.uuid(),
  medicine,
  recordedAt: z.iso.datetime(),
  /** Null while it is in force. */
  endedAt: z.iso.datetime().nullable(),
})
export type Recall = z.infer<typeof recall>
/** Those in force first, then the last 50 that have ended. */
export const recalls = z.array(recall)

const text = (least: number, most: number) => z.string().trim().min(least).max(most)

/** Brand and batch both null: all packs. It has to be said, so neither may be missing. */
export const recordRecallBody = z.strictObject({
  medicineId: z.uuid(),
  brand: text(1, 60).nullable(),
  /** In Latin letters, as on the pack. */
  batch: text(1, 30).nullable(),
  authority: text(2, 80),
  reference: text(1, 60),
  issuedOn: z.iso.date(),
})
export type RecordRecallBody = z.infer<typeof recordRecallBody>
