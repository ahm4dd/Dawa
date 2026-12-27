import { createHash, randomInt, randomUUID } from 'node:crypto'

import { Injectable } from '@nestjs/common'

import { ActingContext } from '@/app/audit/acting.js'
import { AuditLog } from '@/app/audit/audit-log.js'
import { LiveService } from '@/app/live/live.service.js'
import { AccountRepository } from '@/modules/identity/application/ports/account.repository.js'
import { Passkeys } from '@/modules/identity/application/ports/passkeys.js'
import { Sessions } from '@/modules/identity/application/ports/sessions.js'
import { Workplaces } from '@/modules/identity/application/ports/workplaces.js'
import { assertMayInvite, assertOldEnough } from '@/modules/identity/domain/policies/invitation.js'
import {
  createInvitationCode,
  readInvitationCode,
  showInvitationCode,
} from '@/modules/identity/domain/value-objects/invitation-code.js'
import { INVITATION_MINUTES, minutesAfter } from '@/shared-kernel/deadlines.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type {
  Invitation,
  InvitedKind,
  NewInvitation,
} from '@/modules/identity/application/ports/account.repository.js'
import type {
  CreatedPasskey,
  PasskeyQuestion,
} from '@/modules/identity/application/ports/passkeys.js'
import type { Invitee } from '@/modules/identity/domain/policies/invitation.js'
import type { Actor } from '@/shared-kernel/actor.js'

export interface IssuedCode {
  readonly id: string
  /** Shown once. The database has only its hash. */
  readonly code: string
  readonly kind: InvitedKind
  readonly expiresAt: Date
}

export interface InvitationView extends Invitation {
  readonly pharmacyNumber: number | null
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
    private readonly passkeys: Passkeys,
    private readonly sessions: Sessions,
    private readonly workplaces: Workplaces,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
    private readonly audit: AuditLog,
    private readonly context: ActingContext,
  ) {}

  async invite(actor: Actor, invitee: Invitee): Promise<IssuedCode> {
    assertMayInvite(actor, invitee)
    return this.transactions.run(async () => {
      if (invitee.kind === 'staff') await this.workplaces.assertRoom(invitee)
      await this.assertMayIssue(actor)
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

  /**
   * Inside a transaction. Somebody may have signed this person out a moment ago, for example
   * because of a stolen phone, and has withdrawn everything they had sent out until then.
   */
  async assertMayIssue(
    { accountId, sessionId }: Actor,
    others: readonly string[] = [],
  ): Promise<void> {
    await this.accounts.lockAccounts([accountId, ...others])
    if (sessionId !== null && !(await this.sessions.peek(sessionId))) {
      throw new DomainError('signed-out', 'This session has ended')
    }
  }

  /** For the command on the server: it brings in the first administrator, or one who is locked out. */
  async inviteAdministrator(name: string): Promise<IssuedCode> {
    const invitation = {
      purpose: 'JOIN',
      kind: 'admin',
      accountId: randomUUID(),
      name,
      role: null,
      pharmacyId: null,
      issuedBy: null,
    } as const
    return this.context.asOperator(async () => this.issue(invitation))
  }

  async issue(invitation: Omit<NewInvitation, 'codeHash' | 'expiresAt'>): Promise<IssuedCode> {
    const code = createInvitationCode(randomInt)
    const expiresAt = minutesAfter(new Date(), INVITATION_MINUTES)
    const id = await this.transactions.run(async () =>
      this.accounts.addInvitation({ ...invitation, codeHash: hash(code), expiresAt }),
    )
    return { id, code: showInvitationCode(code), kind: invitation.kind, expiresAt }
  }

  /** The same answer for a wrong, used, withdrawn and expired code. */
  async lookUp(typed: string): Promise<InvitationView> {
    const code = readInvitationCode(typed)
    const found = code && (await this.accounts.findInvitation(hash(code)))
    if (!found) {
      await this.audit.signIn('join-refused', undefined, { reason: 'invitation-invalid' })
      throw invalid()
    }
    const [view] = await this.#withNumbers([found])
    if (!view) throw invalid()
    return view
  }

  /** What was sent out and not used yet: for one pharmacy, or all of it. */
  async listOpen(pharmacyId?: string): Promise<InvitationView[]> {
    return this.#withNumbers(await this.accounts.listInvitations(pharmacyId))
  }

  async withdraw(invitationId: string, pharmacyId?: string): Promise<void> {
    await this.transactions.run(async () => {
      if (!(await this.accounts.revokeInvitation(invitationId, pharmacyId))) {
        throw new DomainError('not-found', 'No such open invitation')
      }
    })
  }

  async passkeyOptions(typed: string): Promise<PasskeyQuestion> {
    const { accountId, name } = await this.lookUp(typed)
    return this.passkeys.askForNew({ id: accountId, name: name ?? 'Dawa' })
  }

  /**
   * Uses the invitation, makes the account and keeps the passkey: all of it or nothing. After a
   * passkey that does not fit, the invitation can be tried again.
   */
  async join(typed: string, consent: Consent, passkey: CreatedPasskey): Promise<string> {
    const code = readInvitationCode(typed)
    if (!code) throw invalid()
    return this.transactions.run(async () => {
      const invited = await this.accounts.findInvitation(hash(code))
      if (!invited) throw invalid()
      await this.audit.actAs(invited)
      // Somebody else may have used it since. Only one can.
      const invitation = await this.accounts.useInvitation(hash(code))
      if (!invitation) throw invalid()
      const { accountId, kind, name, role, pharmacyId } = invitation
      if (invitation.purpose === 'JOIN') {
        assertOldEnough(kind, consent.isAdult)
        await this.accounts.addAccount({ id: accountId, kind, name })
        if (role && pharmacyId) await this.workplaces.join(accountId, { pharmacyId, role })
      } else if (!(await this.accounts.findActive(accountId))) throw invalid()
      await this.accounts.addAcceptances(accountId, consent.accepted)
      await this.passkeys.add(accountId, passkey)
      if (pharmacyId) await this.live.publish([`pharmacy:${pharmacyId}`])
      return accountId
    })
  }

  async #withNumbers(invitations: readonly Invitation[]): Promise<InvitationView[]> {
    const isForStaff = invitations.some(({ pharmacyId }) => pharmacyId !== null)
    const numbers = isForStaff ? await this.workplaces.numbers() : undefined
    return invitations.map((each) => ({
      ...each,
      pharmacyNumber: (each.pharmacyId && numbers?.get(each.pharmacyId)) || null,
    }))
  }
}

const invalid = (): DomainError =>
  new DomainError('invitation-invalid', 'This invitation cannot be used')
