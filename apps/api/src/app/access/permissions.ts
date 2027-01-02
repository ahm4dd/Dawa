import type { Actor } from '@/shared-kernel/actor.js'
import type { Capability } from '@dawa/contracts'

export type Role = 'patient' | 'assistant' | 'pharmacist' | 'owner' | 'administrator' | 'researcher'

/**
 * `pharmacy`: only at the pharmacy in the address, and only while the person works there.
 * `yes`: what belongs to the person, or to nobody. The query itself then takes the person's ID.
 */
type Reach = 'pharmacy' | 'yes'

/** The permission matrix (SRS §5.13). What is not written here is refused. */
export const PERMISSIONS = {
  /** Sign out, own devices and own passkeys. */
  'account.manage': {
    patient: 'yes',
    assistant: 'yes',
    pharmacist: 'yes',
    owner: 'yes',
    administrator: 'yes',
    researcher: 'yes',
  },
  'medicines.search': {
    patient: 'yes',
    assistant: 'yes',
    pharmacist: 'yes',
    owner: 'yes',
    administrator: 'yes',
  },
  'requests.manage': { patient: 'yes' },
  /** The own devices that get alerts. Patients follow with their own alerts (#44). */
  'alerts.manage': { assistant: 'yes', pharmacist: 'yes', owner: 'yes' },
  'live.listen': { patient: 'yes', assistant: 'yes', pharmacist: 'yes', owner: 'yes' },
  'pharmacy.serve': { assistant: 'pharmacy', pharmacist: 'pharmacy', owner: 'pharmacy' },
  'pharmacy.pause': { assistant: 'pharmacy', pharmacist: 'pharmacy', owner: 'pharmacy' },
  /** What patients read of it. What is in its papers needs a check (INV-18). */
  'pharmacy.edit': { owner: 'pharmacy' },
  /** Of a pharmacy, not of a person. During the study only administrators (`OwnNumbersGuard`). */
  'metrics.view': { pharmacist: 'pharmacy', owner: 'pharmacy', administrator: 'yes' },
  'staff.manage': { owner: 'pharmacy', administrator: 'yes' },
  'pharmacies.list': { administrator: 'yes' },
  /** Who may take part: accept, refuse, suspend, bring back, renew and let go. */
  'pharmacies.decide': { administrator: 'yes' },
  'people.invite': { administrator: 'yes' },
  /** Limits and times for everyone. */
  'parameters.manage': { administrator: 'yes' },
  /** The list of medicines, and what patients have typed. Staff will suggest (FR-CAT-020). */
  'catalogue.manage': { administrator: 'yes' },
  'recalls.manage': { administrator: 'yes' },
} as const satisfies Record<Capability, Partial<Record<Role, Reach>>>

export const CAPABILITIES = Object.keys(PERMISSIONS) as Capability[]

const STAFF = { ASSISTANT: 'assistant', PHARMACIST: 'pharmacist', OWNER: 'owner' } as const
const OTHERS = { patient: 'patient', admin: 'administrator', researcher: 'researcher' } as const

/** What the person is, at this pharmacy or anywhere. Staff without a pharmacy are nothing. */
function rolesOf(actor: Actor, pharmacyId: string | undefined): Role[] {
  if (actor.kind !== 'staff') return [OTHERS[actor.kind]]
  return actor.memberships
    .filter((membership) => pharmacyId === undefined || membership.pharmacyId === pharmacyId)
    .map(({ role }) => STAFF[role])
}

export function isAllowed(actor: Actor, capability: Capability, pharmacyId?: string): boolean {
  const reaches: Partial<Record<Role, Reach>> = PERMISSIONS[capability]
  return rolesOf(actor, pharmacyId).some((role) => {
    const reach = reaches[role]
    return reach === 'yes' || (reach === 'pharmacy' && pharmacyId !== undefined)
  })
}

/** For the screens, so that a button and its route can never disagree. */
export const allowedAt = (actor: Actor, pharmacyId?: string): Capability[] =>
  CAPABILITIES.filter((capability) => isAllowed(actor, capability, pharmacyId))
