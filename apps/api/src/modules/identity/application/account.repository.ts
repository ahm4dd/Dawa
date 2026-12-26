import type { AccountKind, Actor, StaffRole } from '@/shared-kernel/actor.js'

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

export interface InvitationView extends Omit<NewInvitation, 'codeHash' | 'issuedBy'> {
  readonly id: string
  readonly pharmacyNumber: number | null
  readonly issuedAt: Date
}

export interface NewAccount {
  readonly id: string
  readonly kind: InvitedKind
  readonly name: string | null
}

export interface MemberView {
  readonly accountId: string
  readonly name: string
  readonly role: StaffRole
  readonly joinedAt: Date
}

export abstract class AccountRepository {
  /** The person as they are now. Undefined for an account that is suspended or does not exist. */
  abstract findActor(
    accountId: string,
  ): Promise<Omit<Actor, 'sessionId' | 'confirmedAt'> | undefined>

  abstract addInvitation(invitation: NewInvitation): Promise<string>
  /** Only an invitation that can still be used. */
  abstract findInvitation(codeHash: string): Promise<InvitationView | undefined>
  /** Uses it up. Of two people with one code, only one gets it. */
  abstract useInvitation(codeHash: string): Promise<InvitationView | undefined>
  /** Open invitations of one pharmacy, or all of them. */
  abstract listInvitations(pharmacyId?: string): Promise<InvitationView[]>
  abstract revokeInvitation(id: string, pharmacyId?: string): Promise<boolean>
  abstract revokeInvitationsFor(accountId: string): Promise<void>

  abstract addAccount(account: NewAccount): Promise<void>
  abstract addAcceptances(accountId: string, versions: Record<string, string>): Promise<void>
  abstract addMember(pharmacyId: string, accountId: string, role: StaffRole): Promise<void>
  /** Locks the pharmacy's staff until the transaction ends. False if there is no such pharmacy. */
  abstract lockStaff(pharmacyId: string): Promise<boolean>
  abstract listMembers(pharmacyId: string): Promise<MemberView[]>
  abstract changeRole(pharmacyId: string, accountId: string, role: StaffRole): Promise<void>
  /** The person's answers stay; the person cannot sign in any more if they work nowhere else. */
  abstract endMembership(pharmacyId: string, accountId: string): Promise<void>
  abstract listAdministrators(): Promise<{ accountId: string; name: string }[]>

  /** Nobody else changes how this person signs in until the transaction ends. */
  abstract hasDemoAccounts(): Promise<boolean>
  abstract lockAccount(accountId: string): Promise<void>
  /** Signs the account out everywhere. */
  abstract endSessions(accountId: string): Promise<void>
  /** Afterwards only a new invitation lets this person in. */
  abstract removePasskeys(accountId: string): Promise<void>
}
