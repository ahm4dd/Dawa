import { Injectable } from '@nestjs/common'

import { ParameterRepository } from '@/modules/administration/application/ports/parameter.repository.js'
import { rangeNow } from '@/modules/administration/domain/policies/range.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type {
  ParameterRow,
  ParametersNow,
} from '@/modules/administration/application/ports/parameter.repository.js'

export interface AskedChange {
  /** For example `P-04`. */
  readonly id: string
  readonly value: number
  readonly reason: string
  /** What the person has seen. Without it, as in a command on the server, the newest counts. */
  readonly version?: number
}

export interface ChangedParameter {
  readonly changed: boolean
  readonly before: ParameterRow
  readonly after: ParameterRow
}

/** An administrator changes one limit or time, for everyone (FR-ADM-020 to 022). */
@Injectable()
export class ChangeParameterHandler {
  constructor(
    private readonly parameters: ParameterRepository,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
  ) {}

  async execute(
    changedBy: string,
    { id: typed, value, reason, version }: AskedChange,
  ): Promise<ChangedParameter> {
    return this.transactions.run(async () => {
      // Before reading, or two people could undo each other's change without noticing.
      await this.parameters.lock()
      const now = await this.parameters.now()
      if (version !== undefined && version !== now.version) {
        throw new DomainError('wrong-state', 'Somebody else has changed the parameters')
      }
      const before = find(now, typed)
      const { id } = before
      if (before.value === value) return { changed: false, before, after: before }
      const { least, most } = rangeNow(
        id,
        before,
        new Map(now.rows.map((row) => [row.id, row.value])),
      )
      if (value < least || value > most) {
        throw new DomainError('request-invalid', `${id} must be ${least} to ${most}`)
      }
      await this.parameters.addSet({ changes: { [id]: value }, changedBy, reason })
      // Open pages show some of these limits.
      await this.live.publishToEveryone('changed')
      return { changed: true, before, after: find(await this.parameters.now(), id) }
    })
  }
}

/** Some have small letters, for example `P-02a`. Whoever types one need not know that. */
function find({ rows }: ParametersNow, typed: string): ParameterRow {
  const wanted = typed.toLowerCase()
  const found = rows.find(({ id }) => id.toLowerCase() === wanted)
  if (!found) throw new DomainError('not-found', `There is no parameter ${typed}`)
  return found
}
