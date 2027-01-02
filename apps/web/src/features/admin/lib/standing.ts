import type { PharmacyDecision, PharmacyRegistration, RegisteredPharmacy } from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'

export const STANDINGS = {
  'active': 'papers.active',
  'waiting': 'papers.waiting',
  'refused': 'papers.refused',
  'licence-ended': 'papers.licenceEnded',
  'suspended': 'papers.suspended',
  'left': 'papers.left',
} as const satisfies Record<PharmacyRegistration['participation'], MessageKey>

const isOver = ({ participation }: RegisteredPharmacy): boolean =>
  participation === 'refused' || participation === 'left'

/** Those that come or may come back. Nobody works at the others. */
export const withoutLeft = (all: readonly RegisteredPharmacy[]): RegisteredPharmacy[] =>
  all.filter((pharmacy) => !isOver(pharmacy))

/**
 * The queue first, the oldest on top (FR-ADM-001): the server sends them in the order in which they
 * were registered. Those that are over stand at the end.
 */
export function inGroups(all: readonly RegisteredPharmacy[]): {
  readonly waiting: readonly RegisteredPharmacy[]
  readonly checked: readonly RegisteredPharmacy[]
} {
  const rest = withoutLeft(all)
  return {
    waiting: rest.filter(({ participation }) => participation === 'waiting'),
    checked: [
      ...rest.filter(({ participation }) => participation !== 'waiting'),
      ...all.filter((pharmacy) => isOver(pharmacy)),
    ],
  }
}

/** Why it cannot take part yet, whoever wants it. Undefined if nothing is missing. */
export function whyNotYet({
  may,
  participation,
  papers,
  isLicenceOver,
}: Pick<PharmacyRegistration, 'participation' | 'papers' | 'isLicenceOver'> & {
  readonly may: readonly PharmacyDecision[]
}): 'ended' | 'renewFirst' | 'somebodyElse' | undefined {
  if (participation === 'suspended') return isLicenceOver ? 'renewFirst' : undefined
  if (participation !== 'waiting' || may.includes('verify')) return undefined
  if (isLicenceOver) return 'ended'
  // Without papers, the page says so above.
  return papers ? 'somebodyElse' : undefined
}
