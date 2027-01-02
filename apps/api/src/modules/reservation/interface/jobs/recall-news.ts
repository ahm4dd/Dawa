import { Injectable } from '@nestjs/common'

import { JobQueue } from '@/app/jobs/job-queue.js'
import { RECALL_RECORDED } from '@/modules/catalogue/index.js'
import { SpreadRecallHandler } from '@/modules/reservation/application/commands/spread-recall.handler.js'

/** It only reads and adds other jobs. After 1, 2, 4, 8 and 16 seconds. */
const RETRIES = { times: 5, seconds: 1 }

/** What the catalogue tells this module: that a medicine was recalled. */
@Injectable()
export class RecallNews {
  constructor(queue: JobQueue, spread: SpreadRecallHandler) {
    queue.register(RECALL_RECORDED, RETRIES, async ({ recallId }) => spread.execute(recallId))
  }
}
