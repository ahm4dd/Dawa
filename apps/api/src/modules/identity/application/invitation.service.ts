import { createHash, randomInt, randomUUID } from 'node:crypto'

import { PasskeyError, PasskeyService } from '@nestjs/authentication'
import { Injectable } from '@nestjs/common'

import { LiveService } from '@/app/live/live.service.js'
import { AccountRepository } from '@/modules/identity/application/account.repository.js'
import {
  createInvitationCode,
  readInvitationCode,
  showInvitationCode,
} from '@/modules/identity/domain/invitation-code.js'
import { assertMayInvite, assertOwnerRule } from '@/modules/identity/domain/invitation.js'
import { DEADLINES, minutesAfter } from '@/shared-kernel/deadlines.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type {
  InvitationView,
  InvitedKind,
  NewInvitation,
} from '@/modules/identity/application/account.repository.js'
import type { Invitee } from '@/modules/identity/domain/invitation.js'
import type { Actor } from '@/shared-kernel/actor.js'
import type {
  PasskeyRegistrationOptions,
  PasskeyRegistrationResponse,
} from '@nestjs/authentication'

export interface IssuedCode {
  readonly id: string
  /** Shown once. The database has only its hash. */
  readonly code: string
  readonly kind: InvitedKind
  readonly expiresAt: Date
}

export interface Consent {
  readonly isAdult: boolean
  /** The version of each text that the person has accepted. */
  readonly accepted: Record<string, string>
}

const hash = (code: string): string => createHash('sha256').update(code).digest('base64url')

/** Joining is possible only with a personal invitation (FR-ACC-025). */
@Injectable()
export class InvitationService {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly passkeys: PasskeyService,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
  ) {}

  async invite(actor: Actor, invitee: Invitee): Promise<IssuedCode> {
    assertMayInvite(actor, invitee)
    return this.transactions.run(async () => {
      if (invitee.kind === 'staff') await this.#assertCanJoin(invitee)
      return this.issue({
        purpose: 'JOIN',
        kind: invitee.kind,
        accountId: randomUUID(),
        name: invitee.kind === 'patient' ? null : invitee.name,
        role: invitee.kind === 'staff' ? invitee.role : null,
        pharmacyId: invitee.kind === 'staff' ? invitee.pharmacyId : null,
        issuedBy: actor.accountId,
      })
    })
  }

  /** For the command on the server: it brings in the first administrator, or one who is locked out. */
  async inviteAdministrator(name: string): Promise<IssuedCode> {
    return this.issue({
      purpose: 'JOIN',
      kind: 'admin',
      accountId: randomUUID(),
      name,
      role: null,
      pharmacyId: null,
      issuedBy: null,
    })
  }

  async issue(invitation: Omit<NewInvitation, 'codeHash' | 'expiresAt'>): Promise<IssuedCode> {
    const code = createInvitationCode(randomInt)
    const expiresAt = minutesAfter(new Date(), DEADLINES.invitation)
    const id = await this.accounts.addInvitation({ ...invitation, codeHash: hash(code), expiresAt })
    return { id, code: showInvitationCode(code), kind: invitation.kind, expiresAt }
  }

  /** The same answer for a wrong, used, withdrawn and expired code. */
  async lookUp(typed: string): Promise<InvitationView> {
    const code = readInvitationCode(typed)
    const found = code && (await this.accounts.findInvitation(hash(code)))
    if (!found) throw invalid()
    return found
  }

  async passkeyOptions(typed: string): Promise<PasskeyRegistrationOptions> {
    const { accountId, name } = await this.lookUp(typed)
    // The phone shows this name when it asks which passkey to use.
    return this.passkeys.registrationOptions({ id: accountId, name: name ?? 'Dawa' })
  }

  /**
   * Uses the invitation, makes the account and keeps the passkey: all of it or nothing. After a
   * passkey that does not fit, the invitation can be tried again.
   */
  async join(
    typed: string,
    consent: Consent,
    passkey: PasskeyRegistrationResponse,
  ): Promise<string> {
    const code = readInvitationCode(typed)
    if (!code) throw invalid()
    return this.transactions.run(async () => {
      const invitation = await this.accounts.useInvitation(hash(code))
      if (!invitation) throw invalid()
      const { accountId, kind, name, role, pharmacyId } = invitation
      if (invitation.purpose === 'JOIN') {
        if (kind === 'patient' && !consent.isAdult) {
          throw new DomainError('adults-only', 'Patients must be 18 or over')
        }
        await this.accounts.addAccount({ id: accountId, kind, name })
        if (role && pharmacyId) {
          await this.#assertCanJoin({ role, pharmacyId })
          await this.accounts.addMember(pharmacyId, accountId, role)
        }
      } else if (!(await this.accounts.findActor(accountId))) throw invalid()
      await this.accounts.addAcceptances(accountId, consent.accepted)
      await this.#keep(accountId, passkey)
      if (pharmacyId) await this.live.publish([`pharmacy:${pharmacyId}`])
      return accountId
    })
  }

  async #keep(accountId: string, passkey: PasskeyRegistrationResponse): Promise<void> {
    try {
      await this.passkeys.verifyRegistration(accountId, passkey)
    } catch (error) {
      if (!(error instanceof PasskeyError)) throw error
      throw new DomainError('passkey-refused', error.reason)
    }
  }

  async #assertCanJoin(staff: Pick<Extract<Invitee, { kind: 'staff' }>, 'role' | 'pharmacyId'>) {
    if (!(await this.accounts.lockStaff(staff.pharmacyId))) {
      throw new DomainError('not-found', 'No such pharmacy')
    }
    const members = await this.accounts.listMembers(staff.pharmacyId)
    assertOwnerRule(
      staff.role,
      members.some((member) => member.role === 'OWNER'),
    )
  }
}

const invalid = (): DomainError =>
  new DomainError('invitation-invalid', 'This invitation cannot be used')
