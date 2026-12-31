import { Injectable } from '@nestjs/common'

import { CatalogueService } from '@/modules/catalogue/index.js'
import { chosenIn, offeredIn } from '@/modules/discovery/application/commands/chosen-medicines.js'
import { AnswerRepository } from '@/modules/discovery/application/ports/answer.repository.js'
import { RequestRepository } from '@/modules/discovery/application/ports/request.repository.js'
import {
  assertAnswerCanChange,
  assertAnswerFits,
} from '@/modules/discovery/domain/policies/answers.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type {
  CurrentAnswer,
  GivenAnswer,
} from '@/modules/discovery/application/ports/answer.repository.js'
import type { Member } from '@/shared-kernel/actor.js'

const isSame = (current: CurrentAnswer, answer: GivenAnswer): boolean =>
  current.status === answer.status &&
  (!('packs' in answer) || current.packs === answer.packs) &&
  (answer.status !== 'ALTERNATIVE' || current.medicineId === answer.medicineId)

/** The pharmacy corrects its answer for one medicine (FR-RSP-011). */
@Injectable()
export class ChangeResponseHandler {
  constructor(
    private readonly requests: RequestRepository,
    private readonly answers: AnswerRepository,
    private readonly catalogue: CatalogueService,
    private readonly directory: PharmacyDirectory,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
  ) {}

  async execute(member: Member, broadcastId: string, answer: GivenAnswer): Promise<void> {
    const { pharmacyId } = member
    const { lineId } = answer
    await this.transactions.run(async () => {
      const asked = await this.answers.findAsked({ broadcastId }, pharmacyId)
      const line = asked?.lines.find(({ id }) => id === lineId)
      if (!asked || !line) throw new DomainError('not-found', 'This pharmacy was not asked')
      const isOffered = await this.catalogue.lockOffered(
        chosenIn([answer]),
        offeredIn(asked, [answer]),
      )
      const request = await this.requests.load(asked.requestId)
      if (!request) throw new DomainError('not-found', 'This pharmacy was not asked')
      assertAnswerFits(line, answer)
      if (!isOffered) throw new DomainError('not-found', 'This medicine is not in the list')
      // After the lock, so that no reservation comes in between.
      const isHeldHere = await this.answers.isHeldAt(lineId, pharmacyId)
      assertAnswerCanChange({ state: request.state, inTime: asked.inTime, isHeldHere })
      const current = await this.answers.current(lineId, pharmacyId)
      if (!current) throw new DomainError('wrong-state', 'This pharmacy has not answered yet')
      // A second tap on the same button is not a change.
      if (isSame(current, answer)) return
      if (!(await this.directory.lockActive(pharmacyId))) {
        throw new DomainError('pharmacy-not-active', 'This pharmacy does not take part now')
      }
      await this.answers.replace(asked, member, [answer])
      await this.live.publish([`patient:${asked.patientId}`, `pharmacy:${pharmacyId}`])
    })
  }
}
