import { Injectable } from '@nestjs/common'

import { CatalogueService } from '@/modules/catalogue/index.js'
import { chosenIn, offeredIn } from '@/modules/discovery/application/commands/chosen-medicines.js'
import { AnswerRepository } from '@/modules/discovery/application/ports/answer.repository.js'
import {
  assertAcceptsAnswers,
  assertAnswerFits,
  assertAnswersAll,
} from '@/modules/discovery/domain/policies/answers.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { GivenAnswer } from '@/modules/discovery/application/ports/answer.repository.js'
import type { Member } from '@/shared-kernel/actor.js'

/** The pharmacy says which of the medicines it has. */
@Injectable()
export class RespondToBroadcastHandler {
  constructor(
    private readonly answers: AnswerRepository,
    private readonly catalogue: CatalogueService,
    private readonly directory: PharmacyDirectory,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
  ) {}

  async execute(member: Member, broadcastId: string, given: readonly GivenAnswer[]): Promise<void> {
    const { pharmacyId } = member
    await this.transactions.run(async () => {
      const before = await this.answers.findAsked({ broadcastId }, pharmacyId)
      if (!before) throw new DomainError('not-found', 'This pharmacy was not asked')
      const areOffered = await this.catalogue.lockOffered(chosenIn(given), offeredIn(before, given))
      const asked = await this.answers.shareAsked(broadcastId, pharmacyId)
      if (!asked) throw new DomainError('not-found', 'This pharmacy was not asked')
      assertAcceptsAnswers(asked)
      assertAnswersAll(
        asked.lines.map(({ id }) => id),
        given,
      )
      for (const line of asked.lines) {
        const answer = given.find(({ lineId }) => lineId === line.id)
        if (answer) assertAnswerFits(line, answer)
      }
      if (!areOffered) throw new DomainError('not-found', 'This medicine is not in the list')
      if (!(await this.directory.lockActive(pharmacyId))) {
        throw new DomainError('pharmacy-not-active', 'This pharmacy does not take part now')
      }
      if (!(await this.answers.add(asked, member, given))) {
        throw new DomainError('already-answered', 'This pharmacy has already answered')
      }
      await this.live.publish([`patient:${asked.patientId}`, `pharmacy:${pharmacyId}`])
    })
  }
}
