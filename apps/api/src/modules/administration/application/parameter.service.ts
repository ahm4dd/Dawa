import { Injectable } from '@nestjs/common'

import { ActingContext } from '@/app/audit/acting.js'
import { asOperator } from '@/app/commands/as-operator.js'
import { LiveService } from '@/app/live/live.service.js'
import { PeopleService } from '@/modules/identity/index.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import { ParameterRepository } from './ports/parameter.repository.js'

import type { ParameterRow } from './ports/parameter.repository.js'

export interface AskedChange {
  /** For example `P-04`. */
  readonly id: string
  readonly value: number
  readonly reason: string
}

export interface ChangedParameter {
  readonly changed: boolean
  readonly before: ParameterRow
  readonly after: ParameterRow
}

/**
 * Limits and times (FR-ADM-020 to 022). In the pilot, administrators change them with a command on
 * the server (SRS F.2).
 */
@Injectable()
export class ParameterService {
  constructor(
    private readonly parameters: ParameterRepository,
    private readonly people: PeopleService,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
    private readonly context: ActingContext,
  ) {}

  async list(): Promise<ParameterRow[]> {
    return this.parameters.list()
  }

  /** With `store: false` everything is tried in the database and then undone. */
  async change(
    administrator: string,
    { id: typed, value, reason }: AskedChange,
    { store }: { store: boolean },
  ): Promise<ChangedParameter> {
    return asOperator(this.context, this.transactions, store, async () => {
      // The record names this account and also says `operator`, because a command proves nothing.
      const changedBy = await this.people.findAdministrator(administrator)
      // Before reading, or two people could undo each other's change without noticing.
      await this.parameters.lock()
      const before = await this.#find(typed)
      const { id } = before
      if (before.value === value) return { changed: false, before, after: before }
      if (value < before.least || value > before.most) {
        throw new DomainError('request-invalid', `${id} must be ${before.least} to ${before.most}`)
      }
      await this.parameters.addSet({ changes: { [id]: value }, changedBy, reason })
      // Open pages show some of these limits.
      await this.live.publishToEveryone('changed')
      return { changed: true, before, after: await this.#find(id) }
    })
  }

  /** Some have small letters, for example `P-02a`. Whoever types one need not know that. */
  async #find(typed: string): Promise<ParameterRow> {
    const wanted = typed.toLowerCase()
    const found = (await this.parameters.list()).find(({ id }) => id.toLowerCase() === wanted)
    if (!found) throw new DomainError('not-found', `There is no parameter ${typed}`)
    return found
  }
}
