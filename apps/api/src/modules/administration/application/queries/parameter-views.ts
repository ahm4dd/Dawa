import { Injectable } from '@nestjs/common'

import { ParameterRepository } from '@/modules/administration/application/ports/parameter.repository.js'
import { rangeNow } from '@/modules/administration/domain/policies/range.js'
import { PeopleService } from '@/modules/identity/index.js'

import type {
  ParametersNow,
  StoredChange,
} from '@/modules/administration/application/ports/parameter.repository.js'

/** With the name of who has changed it, if it still is an administrator. */
export interface ChangeView extends Omit<StoredChange, 'changedBy'> {
  readonly by: string | null
  /** It came with a new version of Dawa. */
  readonly isMigration: boolean
}

const SHOWN_CHANGES = 50

/** What administrators see of the parameters (FR-ADM-020, FR-ADM-022). */
@Injectable()
export class ParameterViews {
  constructor(
    private readonly parameters: ParameterRepository,
    private readonly people: PeopleService,
  ) {}

  /** Each with the range that is possible now. */
  async now(): Promise<ParametersNow> {
    const { version, rows } = await this.parameters.now()
    const values = new Map(rows.map(({ id, value }) => [id, value]))
    return { version, rows: rows.map((row) => ({ ...row, ...rangeNow(row.id, row, values) })) }
  }

  async history(): Promise<ChangeView[]> {
    const changes = await this.parameters.history(SHOWN_CHANGES)
    const people = await this.people.administrators()
    const names = new Map(people.map(({ accountId, name }) => [accountId, name]))
    return changes.map(({ changedBy, ...change }) => ({
      ...change,
      by: names.get(changedBy ?? '') ?? null,
      isMigration: changedBy === null,
    }))
  }
}
