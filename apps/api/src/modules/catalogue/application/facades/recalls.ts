import { Injectable } from '@nestjs/common'

import { RecallRepository } from '@/modules/catalogue/application/ports/recall.repository.js'

import type { RecallInForce } from '@/modules/catalogue/application/ports/recall.repository.js'

/** What the module of reservations has to know of recalls. It remembers nothing. */
@Injectable()
export class Recalls {
  constructor(private readonly recalls: RecallRepository) {}

  /**
   * The recalls in force for these medicines. No other one is recorded until the transaction ends, so
   * this comes before the lock of a request (SAD §10.5).
   */
  async holdStill(medicineIds: readonly string[]): Promise<RecallInForce[]> {
    return this.recalls.holdStill(medicineIds)
  }

  /** What was recalled. Undefined if the recall has ended. */
  async medicineOf(recallId: string): Promise<string | undefined> {
    return this.recalls.medicineInForce(recallId)
  }
}
