import { changeBy, hasLeft } from '@/modules/pharmacy/domain/policies/licence.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

import type { Decision, Licence, Standing } from '@/modules/pharmacy/domain/policies/licence.js'
import type { Papers } from '@/modules/pharmacy/domain/policies/papers.js'

export interface StoredPharmacy extends Standing {
  readonly id: string
  readonly number: number
  readonly licence: Licence | null
  readonly papers: Papers | null
  /** The administrator who was named for the last decision. Null for the clock and the demo. */
  readonly decidedBy: string | null
}

/** What a decision means for the reservations there. */
export interface Consequence {
  /** After it, the pharmacy may have no reservation that is still open (INV-21). */
  readonly hasLeft: boolean
  /** It was suspended and takes part again. */
  readonly isBack: boolean
}

/**
 * Who may take part, and the states a pharmacy goes through (SRS §7.3.6). Its pause and its hours
 * are not here: they forbid no decision, and no decision changes them.
 */
export class Pharmacy {
  readonly id: string
  readonly number: number
  #stored: StoredPharmacy
  #now: StoredPharmacy

  constructor(stored: StoredPharmacy) {
    this.id = stored.id
    this.number = stored.number
    this.#stored = stored
    this.#now = stored
  }

  get standing(): Standing {
    const { state, reason, daysLeft } = this.#now
    return { state, reason, daysLeft }
  }

  get licence(): Licence | null {
    return this.#now.licence
  }

  get papers(): Papers | null {
    return this.#now.papers
  }

  /** What an administrator decides. Undefined if it is so already. */
  decide(decision: Decision, accountId: string): Consequence | undefined {
    const before = this.#now
    const change = changeBy(before, decision)
    if (!change) return undefined
    // FR-ADM-003: two people have looked at the licence.
    if (decision.to === 'verify' && before.decidedBy === accountId) {
      throw new DomainError(
        'forbidden',
        'Another administrator than the one who typed it checks it',
      )
    }
    // DR-01: nobody can have checked who answers for it if that is not written down.
    if (decision.to === 'verify' && !before.papers) {
      throw new DomainError('wrong-state', 'It was registered without a legal name or a pharmacist')
    }
    this.#now = {
      ...before,
      ...change,
      ...(decision.to === 'renew' && { daysLeft: decision.daysLeft }),
      decidedBy: accountId,
    }
    return {
      hasLeft: hasLeft(change),
      isBack: before.state === 'SUSPENDED' && change.state === 'VERIFIED',
    }
  }

  /** The clock (FR-PHA-009). False if it does not take part or its licence still lasts. */
  endLicence(): boolean {
    const { state, daysLeft } = this.#now
    if (state !== 'VERIFIED' || (daysLeft !== null && daysLeft >= 0)) return false
    this.#now = { ...this.#now, state: 'SUSPENDED', reason: 'LICENCE_EXPIRED', decidedBy: null }
    return true
  }

  /** What has to be stored, and what must still be there. A renewal counts even with equal words. */
  get changes(): { readonly from: StoredPharmacy; readonly to: StoredPharmacy } | undefined {
    return this.#now === this.#stored ? undefined : { from: this.#stored, to: this.#now }
  }

  /** For the repository. The next decision counts from here. */
  markStored(): void {
    this.#stored = this.#now
  }
}
