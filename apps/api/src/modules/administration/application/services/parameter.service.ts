import { Injectable } from '@nestjs/common'

import { ChangeParameterHandler } from '@/modules/administration/application/commands/change-parameter.handler.js'
import { ParameterRepository } from '@/modules/administration/application/ports/parameter.repository.js'
import { PeopleService } from '@/modules/identity/index.js'
import { ActingAs } from '@/shared-kernel/acting-as.js'
import { asOperator } from '@/shared-kernel/as-operator.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type {
  AskedChange,
  ChangedParameter,
} from '@/modules/administration/application/commands/change-parameter.handler.js'
import type { ParameterRow } from '@/modules/administration/application/ports/parameter.repository.js'

/** The same as the page of the administrators, for a command on the server. */
@Injectable()
export class ParameterService {
  constructor(
    private readonly parameters: ParameterRepository,
    private readonly handler: ChangeParameterHandler,
    private readonly people: PeopleService,
    private readonly transactions: Transactions,
    private readonly acting: ActingAs,
  ) {}

  async list(): Promise<readonly ParameterRow[]> {
    return (await this.parameters.now()).rows
  }

  /** With `store: false` everything is tried in the database and then undone. */
  async change(
    administrator: string,
    asked: AskedChange,
    { store }: { store: boolean },
  ): Promise<ChangedParameter> {
    return asOperator(this.acting, this.transactions, store, async () => {
      // The record names this account and also says `operator`, because a command proves nothing.
      const changedBy = await this.people.findAdministrator(administrator)
      return this.handler.execute(changedBy, asked)
    })
  }
}
