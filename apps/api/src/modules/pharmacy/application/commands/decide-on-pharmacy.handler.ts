import { Injectable } from '@nestjs/common'

import { PeopleService } from '@/modules/identity/index.js'
import { DecisionStep } from '@/modules/pharmacy/application/commands/decision-step.js'
import { PharmacyReader } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import { PharmacyRepository } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
import { ActingAs } from '@/shared-kernel/acting-as.js'
import { asOperator } from '@/shared-kernel/as-operator.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type {
  AskedDecision,
  Decided,
} from '@/modules/pharmacy/application/commands/decision-step.js'
import type { RegisteredPharmacy } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'

export interface Outcome extends Decided {
  readonly pharmacy: RegisteredPharmacy
}

/**
 * The same decisions with `pnpm pharmacy` on the server, for when nobody can sign in. A command
 * cannot prove who runs it, so the audit record says `operator`, and the administrator who is named
 * stands beside it as a claim. On a page it is `DecideAsAdministratorHandler`.
 */
@Injectable()
export class DecideOnPharmacyHandler {
  constructor(
    private readonly pharmacies: PharmacyRepository,
    private readonly reader: PharmacyReader,
    private readonly step: DecisionStep,
    private readonly people: PeopleService,
    private readonly transactions: Transactions,
    private readonly acting: ActingAs,
  ) {}

  /** With `store: false` everything is tried in the database and then undone. */
  async execute(
    administrator: string,
    number: number,
    asked: AskedDecision,
    { store }: { store: boolean },
  ): Promise<Outcome> {
    return asOperator(this.acting, this.transactions, store, async () => {
      const decidedBy = await this.people.findAdministrator(administrator)
      const pharmacy = await this.pharmacies.load(number)
      if (!pharmacy) throw noSuchPharmacy(number)
      const decided = await this.step.take(pharmacy, asked, decidedBy)
      const after = await this.reader.find(number)
      if (!after) throw noSuchPharmacy(number)
      return { ...decided, pharmacy: after }
    })
  }
}

const noSuchPharmacy = (number: number): DomainError =>
  new DomainError('not-found', `There is no pharmacy ${number}`)
