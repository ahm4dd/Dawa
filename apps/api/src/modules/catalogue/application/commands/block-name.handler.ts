import { Injectable } from '@nestjs/common'

import { BlockedNameRepository } from '@/modules/catalogue/application/ports/blocked-name.repository.js'
import { isFormWord } from '@/modules/catalogue/domain/policies/form-words.js'
import { wordsOf } from '@/modules/catalogue/domain/policies/search.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Time } from '@/shared-kernel/time.js'
import { Transactions } from '@/shared-kernel/transactions.js'

/** Two letters stand at the beginning of too many names. */
const LEAST_LETTERS = 3

/** From now on nobody can type this name (FR-CAT-021, INV-09). */
@Injectable()
export class BlockNameHandler {
  constructor(
    private readonly names: BlockedNameRepository,
    private readonly transactions: Transactions,
    private readonly time: Time,
  ) {}

  async execute(administratorId: string, written: string): Promise<void> {
    const key = wordsOf(written).join(' ')
    if (key.replaceAll(/[\d ]/gu, '').length < LEAST_LETTERS) {
      throw new DomainError('name-not-blockable', 'The name to block is too short')
    }
    if (isFormWord(key)) {
      throw new DomainError('name-not-blockable', 'The name to block is a word for a form')
    }
    await this.transactions.run(async () => {
      await this.names.block({ key, written, by: administratorId, at: await this.time.now() })
      // Asked afterwards, with the rule that the database really uses. The error undoes the block.
      if (await this.names.hitsOffered(key)) {
        throw new DomainError('name-not-blockable', 'The name to block stands in the list')
      }
    })
  }
}
