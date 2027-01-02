import { Injectable } from '@nestjs/common'

import { PeopleService } from '@/modules/identity/index.js'
import { OpenReservations } from '@/modules/pharmacy/application/ports/open-reservations.js'
import { PharmacyReader } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import { PharmacyRepository } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
import { ActingAs } from '@/shared-kernel/acting-as.js'
import { asOperator } from '@/shared-kernel/as-operator.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { RegisteredPharmacy } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import type { Pharmacy } from '@/modules/pharmacy/domain/aggregates/pharmacy.js'
import type { Decision, Licence } from '@/modules/pharmacy/domain/policies/licence.js'
import type { Papers } from '@/modules/pharmacy/domain/policies/papers.js'

/** What an administrator asks for. The new licence says by itself how long it lasts. */
export type AskedDecision =
  | Exclude<Decision, { to: 'renew' | 'correct' }>
  | { readonly to: 'renew'; readonly licence: Partial<Licence> }
  | { readonly to: 'correct'; readonly papers: Partial<Papers> }

export interface Outcome {
  /** False if everything was so already. */
  readonly changed: boolean
  readonly pharmacy: RegisteredPharmacy
  readonly endedReservations: number
}

/**
 * Who may take part (FR-PHA-001 to 010, FR-ADM-002 and 004). In the pilot, administrators decide
 * with a command on the server (SRS F.2). It cannot prove who runs it, so the audit record says
 * `operator`, and the administrator who is named stands beside it as a claim.
 */
@Injectable()
export class DecideOnPharmacyHandler {
  constructor(
    private readonly pharmacies: PharmacyRepository,
    private readonly reader: PharmacyReader,
    private readonly reservations: OpenReservations,
    private readonly people: PeopleService,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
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
      const decision = await this.#complete(pharmacy, asked)
      const consequence = pharmacy.decide(decision, decidedBy)
      if (!consequence) return this.#outcome(number, false, 0)
      // Before the pharmacy itself, because of the lock order (SAD §10.5).
      const ended = consequence.hasLeft ? await this.reservations.endAt(pharmacy.id) : 0
      // The reservations are ended by now, so this must undo everything.
      if (!(await this.pharmacies.save(pharmacy))) {
        throw new DomainError('wrong-state', 'Somebody else has just changed this pharmacy')
      }
      if (consequence.isBack) await this.reservations.tellPatients(pharmacy.id)
      await this.live.publish([`pharmacy:${pharmacy.id}`])
      return this.#outcome(number, true, ended)
    })
  }

  /** What is not given stays as it is. */
  async #complete({ licence, papers }: Pharmacy, asked: AskedDecision): Promise<Decision> {
    if (asked.to === 'correct')
      return { to: 'correct', papers: whole({ ...papers, ...asked.papers }) }
    if (asked.to !== 'renew') return asked
    const { number, authority, expiresOn } = { ...licence, ...asked.licence }
    if (!number || !authority || !expiresOn) {
      throw new DomainError('wrong-state', 'This pharmacy has no licence to renew')
    }
    const daysLeft = await this.reader.daysUntil(expiresOn)
    return { to: 'renew', licence: { number, authority, expiresOn }, daysLeft }
  }

  async #outcome(number: number, changed: boolean, endedReservations: number): Promise<Outcome> {
    const pharmacy = await this.reader.find(number)
    if (!pharmacy) throw noSuchPharmacy(number)
    return { changed, pharmacy, endedReservations }
  }
}

/** The first pharmacies have no papers, so for them everything has to be said at once. */
function whole(papers: Partial<Papers>): Papers {
  const { legalName, ownerName, syndicateNumber, district, latitude, longitude } = papers
  if (!legalName || !ownerName || !syndicateNumber || !district) throw incomplete()
  if (latitude === undefined || longitude === undefined) throw incomplete()
  return { legalName, ownerName, syndicateNumber, district, latitude, longitude }
}

const incomplete = (): DomainError =>
  new DomainError('request-invalid', 'This pharmacy has no papers yet: say all five at once')
const noSuchPharmacy = (number: number): DomainError =>
  new DomainError('not-found', `There is no pharmacy ${number}`)
