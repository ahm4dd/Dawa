import { Injectable } from '@nestjs/common'

import { OpenReservations } from '@/modules/pharmacy/application/ports/open-reservations.js'
import { PharmacyReader } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import { PharmacyRepository } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { LiveNews } from '@/shared-kernel/live-news.js'

import type { Pharmacy } from '@/modules/pharmacy/domain/aggregates/pharmacy.js'
import type { Decision, Licence } from '@/modules/pharmacy/domain/policies/licence.js'
import type { Papers } from '@/modules/pharmacy/domain/policies/papers.js'

/** What an administrator asks for. The new licence says by itself how long it lasts. */
export type AskedDecision =
  | Exclude<Decision, { to: 'renew' | 'correct' }>
  | { readonly to: 'renew'; readonly licence: Partial<Licence> }
  | { readonly to: 'correct'; readonly papers: Partial<Papers> }

export interface Decided {
  /** False if everything was so already. */
  readonly changed: boolean
  readonly endedReservations: number
}

/**
 * What a decision about a pharmacy does, on a page or with a command (FR-ADM-002 and 004). Only
 * inside the transaction that has loaded the pharmacy.
 */
@Injectable()
export class DecisionStep {
  constructor(
    private readonly pharmacies: PharmacyRepository,
    private readonly reader: PharmacyReader,
    private readonly reservations: OpenReservations,
    private readonly live: LiveNews,
  ) {}

  async take(pharmacy: Pharmacy, asked: AskedDecision, decidedBy: string): Promise<Decided> {
    const decision = await this.#complete(pharmacy, asked)
    const consequence = pharmacy.decide(decision, decidedBy)
    if (!consequence) return { changed: false, endedReservations: 0 }
    // Before the pharmacy itself, because of the lock order (SAD §10.5).
    const endedReservations = consequence.hasLeft ? await this.reservations.endAt(pharmacy.id) : 0
    // The reservations are ended by now, so this must undo everything.
    if (!(await this.pharmacies.save(pharmacy))) {
      throw new DomainError('wrong-state', 'Somebody else has just changed this pharmacy')
    }
    if (consequence.isBack) await this.reservations.tellPatients(pharmacy.id)
    await this.live.publish([`pharmacy:${pharmacy.id}`])
    return { changed: true, endedReservations }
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
