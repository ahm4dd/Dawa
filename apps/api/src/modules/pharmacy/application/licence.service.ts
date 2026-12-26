import { Injectable } from '@nestjs/common'

import { ActingContext } from '@/app/audit/acting.js'
import { LiveService } from '@/app/live/live.service.js'
import { PeopleService } from '@/modules/identity/index.js'
import { LicenceRepository } from '@/modules/pharmacy/application/licence.repository.js'
import { OpenReservations } from '@/modules/pharmacy/application/open-reservations.js'
import { changeBy, hasLeft } from '@/modules/pharmacy/domain/licence.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import { tryOut } from './try-out.js'

import type {
  NewPharmacy,
  RegisteredPharmacy,
} from '@/modules/pharmacy/application/licence.repository.js'
import type { Decision, Licence } from '@/modules/pharmacy/domain/licence.js'

/** What an administrator asks for. The new licence says by itself how long it lasts. */
export type AskedDecision =
  | Exclude<Decision, { to: 'renew' }>
  | { readonly to: 'renew'; readonly licence: Partial<Licence> }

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
export class LicenceService {
  constructor(
    private readonly pharmacies: LicenceRepository,
    private readonly reservations: OpenReservations,
    private readonly people: PeopleService,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
    private readonly context: ActingContext,
  ) {}

  async list(): Promise<RegisteredPharmacy[]> {
    return this.pharmacies.list()
  }

  /** With `store: false` everything is tried in the database and then undone. */
  async register(
    administrator: string,
    pharmacy: NewPharmacy,
    { store }: { store: boolean },
  ): Promise<RegisteredPharmacy> {
    return this.#asOperator(store, async () => {
      const decidedBy = await this.people.findAdministrator(administrator)
      if ((await this.pharmacies.daysUntil(pharmacy.licence.expiresOn)) < 0) {
        throw new DomainError('wrong-state', 'This licence has already ended')
      }
      return this.#find(await this.pharmacies.register(pharmacy, decidedBy))
    })
  }

  async decide(
    administrator: string,
    number: number,
    asked: AskedDecision,
    { store }: { store: boolean },
  ): Promise<Outcome> {
    return this.#asOperator(store, async () => {
      const decidedBy = await this.people.findAdministrator(administrator)
      const before = await this.#find(number)
      const change = changeBy(before, await this.#complete(before, asked))
      if (!change) return { changed: false, pharmacy: before, endedReservations: 0 }
      // FR-ADM-003: two people have looked at the licence.
      if (asked.to === 'verify' && before.decidedBy === decidedBy) {
        throw new DomainError(
          'forbidden',
          'Another administrator than the one who typed it checks it',
        )
      }
      const endedReservations = hasLeft(change) ? await this.reservations.endAt(before.id) : 0
      // The reservations are ended by now, so this must undo everything.
      if (!(await this.pharmacies.change(before, change, decidedBy))) {
        throw new DomainError('wrong-state', 'Somebody else has just changed this pharmacy')
      }
      if (before.state === 'SUSPENDED' && change.state === 'VERIFIED') {
        await this.reservations.isBack(before.id)
      }
      await this.live.publish([`pharmacy:${before.id}`])
      return { changed: true, pharmacy: await this.#find(number), endedReservations }
    })
  }

  async listExpired(): Promise<string[]> {
    return this.pharmacies.listExpired()
  }

  /**
   * Called by the clock (FR-PHA-009). One pharmacy in one transaction: a second one would lock
   * requests after a pharmacy, against the lock order (SAD §10.5).
   */
  async suspendExpired(pharmacyId: string): Promise<void> {
    await this.context.asSystem(async () =>
      this.transactions.run(async () => {
        await this.reservations.endAt(pharmacyId)
        if (!(await this.pharmacies.suspendExpired(pharmacyId))) {
          // Undoes what has begun: somebody was faster.
          throw new DomainError('wrong-state', 'This pharmacy was changed a moment ago')
        }
        await this.live.publish([`pharmacy:${pharmacyId}`])
      }),
    )
  }

  async #find(number: number): Promise<RegisteredPharmacy> {
    const found = await this.pharmacies.find(number)
    if (!found) throw new DomainError('not-found', `There is no pharmacy ${number}`)
    return found
  }

  /** What is not given stays as it is. */
  async #complete({ licence }: RegisteredPharmacy, asked: AskedDecision): Promise<Decision> {
    if (asked.to !== 'renew') return asked
    const { number, authority, expiresOn } = { ...licence, ...asked.licence }
    if (!number || !authority || !expiresOn) {
      throw new DomainError('wrong-state', 'This pharmacy has no licence to renew')
    }
    const daysLeft = await this.pharmacies.daysUntil(expiresOn)
    return { to: 'renew', licence: { number, authority, expiresOn }, daysLeft }
  }

  async #asOperator<T>(store: boolean, work: () => Promise<T>): Promise<T> {
    return this.context.asOperator(async () =>
      store ? this.transactions.run(work) : tryOut(this.transactions, work),
    )
  }
}
