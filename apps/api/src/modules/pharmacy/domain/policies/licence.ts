import { DomainError } from '@/shared-kernel/domain-error.js'

import { assertInIraq } from './papers.js'

import type { Papers } from './papers.js'

/** SRS §7.3.6. PENDING_CHANGE needs a queue for administrators and comes with the public launch. */
export type PharmacyState = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED' | 'DEACTIVATED'

/** What an administrator can name. The other reason is the clock's own. */
export const REASONS = ['LICENCE_PROBLEM', 'OWNER_REQUEST', 'SAFETY', 'OTHER'] as const
export type GivenReason = (typeof REASONS)[number]
export type StateReason = GivenReason | 'LICENCE_EXPIRED'

/** What the authors write down from the paper (SRS F.4). */
export interface Licence {
  readonly number: string
  readonly authority: string
  /** `YYYY-MM-DD`: the last day on which it is valid, in Asia/Baghdad (INV-22). */
  readonly expiresOn: string
}

/** Where a pharmacy stands. The database says what day it is, so that all clocks agree. */
export interface Standing {
  readonly state: PharmacyState
  readonly reason: StateReason | null
  /** Zero on the last day, negative after it. Null without a licence. */
  readonly daysLeft: number | null
}

export type Decision =
  | { readonly to: 'verify' | 'reinstate' | 'deactivate' }
  | { readonly to: 'reject' | 'suspend'; readonly reason: GivenReason }
  | { readonly to: 'renew'; readonly licence: Licence; readonly daysLeft: number }
  /** FR-PHA-008: another legal name, pharmacist or place, after somebody has read the papers. */
  | { readonly to: 'correct'; readonly papers: Papers }

export interface Change {
  readonly state: PharmacyState
  readonly reason: StateReason | null
  readonly licence?: Licence
  readonly papers?: Papers
}

const FROM = {
  verify: ['PENDING'],
  reject: ['PENDING'],
  // Whoever types a licence must not be the one who approves it (FR-ADM-003). So a wrong
  // registration is refused and made again, and never changed.
  renew: ['VERIFIED', 'SUSPENDED'],
  correct: ['VERIFIED', 'SUSPENDED'],
  suspend: ['VERIFIED', 'SUSPENDED'],
  reinstate: ['SUSPENDED'],
  deactivate: ['VERIFIED', 'SUSPENDED'],
} as const satisfies Record<Decision['to'], readonly PharmacyState[]>

const RESULT = {
  verify: 'VERIFIED',
  reject: 'REJECTED',
  suspend: 'SUSPENDED',
  reinstate: 'VERIFIED',
  deactivate: 'DEACTIVATED',
} as const

/** A new licence is not here: what it does depends on why the pharmacy was suspended. */
const RESULT_OF_PAGE: Readonly<Record<string, PharmacyState>> = RESULT

/** What a decision changes (SRS §7.3.6). Undefined if it is so already. */
export function changeBy(now: Standing, decision: Decision): Change | undefined {
  const reason = 'reason' in decision ? decision.reason : null
  const isNewPaper = decision.to === 'renew' || decision.to === 'correct'
  if (!isNewPaper && now.state === RESULT[decision.to] && now.reason === reason) return undefined
  if (!FROM[decision.to].some((state) => state === now.state)) {
    throw new DomainError('wrong-state', `A pharmacy that is ${now.state} cannot do this`)
  }
  if (decision.to === 'correct') {
    assertInIraq(decision.papers)
    return { state: now.state, reason: now.reason, papers: decision.papers }
  }
  if (decision.to === 'renew') {
    assertLasts(decision.daysLeft)
    // Only the licence was in the way. Any other suspension needs its own decision.
    const comesBack = now.state === 'SUSPENDED' && now.reason === 'LICENCE_EXPIRED'
    const after = comesBack ? ({ state: 'VERIFIED', reason: null } as const) : now
    return { state: after.state, reason: after.reason, licence: decision.licence }
  }
  if (RESULT[decision.to] === 'VERIFIED') assertLasts(now.daysLeft)
  return { state: RESULT[decision.to], reason }
}

/** What a page offers. Correcting the papers is still a command (issue 252). */
const ON_A_PAGE = ['verify', 'reject', 'renew', 'suspend', 'reinstate', 'deactivate'] as const
export type PageDecision = (typeof ON_A_PAGE)[number]

/** Where a pharmacy stands, for somebody who wants to decide about it. */
export interface Situation extends Standing {
  readonly papers: Papers | null
  readonly decidedBy: string | null
}

/** Why this person cannot verify it. Undefined if they can, as far as the papers go. */
export function whyNotVerify(
  { papers, decidedBy }: Situation,
  accountId: string,
): DomainError | undefined {
  // FR-ADM-003: two people have looked at the licence.
  if (decidedBy === accountId) {
    return new DomainError('forbidden', 'Another administrator than the one who typed it checks it')
  }
  // DR-01: nobody can have checked who answers for it if that is not written down.
  if (!papers) {
    return new DomainError('wrong-state', 'It was registered without a legal name or a pharmacist')
  }
  return undefined
}

/**
 * Everything that a decision is about, as one text. A page sends back the one that was read there,
 * so that an old page cannot overrule what somebody else has decided since.
 */
export const versionOf = ({
  state,
  reason,
  licence,
  papers,
}: Pick<Situation, 'state' | 'reason' | 'papers'> & { readonly licence: Licence | null }): string =>
  JSON.stringify([
    state,
    reason,
    licence && [licence.number, licence.authority, licence.expiresOn],
    papers && [
      papers.legalName,
      papers.ownerName,
      papers.syndicateNumber,
      papers.district,
      papers.latitude,
      papers.longitude,
    ],
  ])

/** Also for one that has none. A licence ends at midnight, not when the clock comes. */
export const isLicenceOver = ({ daysLeft }: Pick<Standing, 'daysLeft'>): boolean =>
  daysLeft === null || daysLeft < 0

/** What this person could decide now, so that a page offers nothing that is then refused. */
export function possibleDecisions(now: Situation, accountId: string): PageDecision[] {
  const isValid = !isLicenceOver(now)
  return ON_A_PAGE.filter((to) => {
    if (!FROM[to].some((state) => state === now.state)) return false
    if (RESULT_OF_PAGE[to] !== 'VERIFIED') return true
    return isValid && (to !== 'verify' || !whyNotVerify(now, accountId))
  })
}

function assertLasts(daysLeft: number | null): void {
  if (isLicenceOver({ daysLeft })) {
    throw new DomainError('wrong-state', 'This licence has already ended')
  }
}

/** One that waits for its check prepares its hours and its details. One that has left has none. */
export function assertMayComeBack({ state }: Pick<Standing, 'state'>): void {
  if (state === 'REJECTED' || state === 'DEACTIVATED') {
    throw new DomainError('wrong-state', 'This pharmacy does not come back')
  }
}

/** Such a pharmacy may have no reservation that is still open (INV-21). */
export const hasLeft = ({ state }: Pick<Standing, 'state'>): boolean =>
  state === 'SUSPENDED' || state === 'DEACTIVATED'

export type Participation =
  | 'active'
  | 'waiting'
  | 'refused'
  | 'licence-ended'
  | 'suspended'
  | 'left'

const PARTICIPATION = {
  PENDING: 'waiting',
  VERIFIED: 'active',
  REJECTED: 'refused',
  SUSPENDED: 'suspended',
  DEACTIVATED: 'left',
} as const

/** What a pharmacy is told about itself. */
export function participationOf({ state, reason, daysLeft }: Standing): Participation {
  const hasEnded = state === 'VERIFIED' && isLicenceOver({ daysLeft })
  return hasEnded || reason === 'LICENCE_EXPIRED' ? 'licence-ended' : PARTICIPATION[state]
}

/** FR-PHA-009. `warningDays` is P-34. */
export const endsSoon = (standing: Standing, warningDays: number): boolean =>
  participationOf(standing) === 'active' &&
  standing.daysLeft !== null &&
  standing.daysLeft <= warningDays
