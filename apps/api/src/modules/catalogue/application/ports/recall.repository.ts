import type { MedicineCard, RecallNotice } from './catalogue.repository.js'

export interface NewRecall extends Omit<RecallNotice, 'id'> {
  readonly medicineId: string
  readonly by: string
  readonly at: Date
}

export interface StoredRecall extends RecallNotice {
  readonly medicine: MedicineCard
  readonly recordedAt: Date
  readonly endedAt: Date | null
}

/** What authorities have recalled (FR-ADM-040). The database keeps the medicine in step with it. */
export interface RecallInForce {
  readonly id: string
  readonly medicineId: string
  /** All packs of every brand. */
  readonly isWhole: boolean
}

export abstract class RecallRepository {
  /** Those in force, and the last ones that have ended. The newest first. */
  abstract list(): Promise<StoredRecall[]>
  /**
   * Waits for everybody who is using the medicine, and comes before every other lock (SAD §10.5).
   * False if there is no such medicine, or a controlled one, which nobody finds in Dawa (INV-09).
   */
  abstract lockMedicine(medicineId: string): Promise<boolean>
  /** Its ID. Undefined if the same packs are recalled already. */
  abstract record(recall: NewRecall): Promise<string | undefined>
  /** Which medicine it is about. That never changes. */
  abstract medicineOf(recallId: string): Promise<string | undefined>
  /**
   * The recalls in force for these medicines. Whoever wants to record one waits until the transaction
   * ends, but nobody else does.
   */
  abstract holdStill(medicineIds: readonly string[]): Promise<RecallInForce[]>
  /** Undefined if it has ended, or if there is none. */
  abstract medicineInForce(recallId: string): Promise<string | undefined>
  /** False if it has ended already. */
  abstract end(recall: { id: string; by: string; at: Date }): Promise<boolean>
}
