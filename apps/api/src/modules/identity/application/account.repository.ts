import type { AccountKind, StaffRole } from '@/shared-kernel/actor.js'

/** Researchers join later, with the research console. */
export type InvitedKind = Exclude<AccountKind, 'researcher'>

export interface NewInvitation {
  readonly codeHash: string
  readonly purpose: 'JOIN' | 'NEW_DEVICE'
  readonly kind: InvitedKind
  readonly accountId: string
  readonly name: string | null
  readonly role: StaffRole | null
  readonly pharmacyId: string | null
  /** Null only for the command that invites an administrator. */
  readonly issuedBy: string | null
  readonly expiresAt: Date
}

export interface Invitation extends Omit<NewInvitation, 'codeHash' | 'issuedBy'> {
  readonly id: string
  readonly issuedAt: Date
}

export interface NewAccount {
  readonly id: string
  readonly kind: InvitedKind
  readonly name: string | null
}

export interface KnownAccount {
  readonly accountId: string
  readonly kind: AccountKind
  /** Null for patients. */
  readonly name: string | null
}

export abstract class AccountRepository {
  /** Undefined for an account that is suspended or does not exist. */
  abstract findActive(accountId: string): Promise<KnownAccount | undefined>
  /** The names of these people, by account. */
  abstract listNames(accountIds: readonly string[]): Promise<ReadonlyMap<string, string>>

  abstract addInvitation(invitation: NewInvitation): Promise<string>
  /** Only an invitation that can still be used. */
  abstract findInvitation(codeHash: string): Promise<Invitation | undefined>
  /** Uses it up. Of two people with one code, only one gets it. */
  abstract useInvitation(codeHash: string): Promise<Invitation | undefined>
  /** Open invitations of one pharmacy, or all of them. */
  abstract listInvitations(pharmacyId?: string): Promise<Invitation[]>
  abstract revokeInvitation(id: string, pharmacyId?: string): Promise<boolean>
  /** Those for this person, and those that this person has sent out. */
  abstract revokeInvitationsOf(accountId: string): Promise<void>

  abstract addAccount(account: NewAccount): Promise<void>
  abstract addAcceptances(accountId: string, versions: Record<string, string>): Promise<void>
  /** The person cannot sign in any more. Their answers and their name stay. */
  abstract suspend(accountId: string): Promise<void>
  abstract listAdministrators(): Promise<{ accountId: string; name: string }[]>

  abstract hasDemoAccounts(): Promise<boolean>

  /** Nobody else changes how these people sign in until the transaction ends. */
  abstract lockAccounts(accountIds: readonly string[]): Promise<void>
  /** Signs the account out everywhere. */
  abstract endSessions(accountId: string): Promise<void>
  /** Afterwards only a new invitation lets this person in. */
  abstract removePasskeys(accountId: string): Promise<void>
}
