import { Injectable } from '@nestjs/common'

import { AnswerRepository } from '@/modules/discovery/application/ports/answer.repository.js'
import {
  assertAcceptsAnswers,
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
    private readonly directory: PharmacyDirectory,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
  ) {}

  async execute(member: Member, broadcastId: string, given: readonly GivenAnswer[]): Promise<void> {
    const { pharmacyId } = member
    await this.transactions.run(async () => {
      const asked = await this.answers.shareAsked(broadcastId, pharmacyId)
      if (!asked) throw new DomainError('not-found', 'This pharmacy was not asked')
      assertAcceptsAnswers(asked)
      assertAnswersAll(
        asked.lines.map(({ id }) => id),
        given,
      )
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
