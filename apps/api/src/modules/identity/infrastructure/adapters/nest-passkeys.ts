import { PasskeyError, PasskeyService } from '@nestjs/authentication'
import { Injectable } from '@nestjs/common'

import { DomainError } from '@/shared-kernel/domain-error.js'

import type {
  CreatedPasskey,
  OwnPasskey,
  PasskeyQuestion,
  Passkeys,
  UsedPasskey,
} from '@/modules/identity/application/ports/passkeys.js'

/** Passkeys with `@nestjs/authentication`. */
@Injectable()
export class NestPasskeys implements Passkeys {
  constructor(private readonly passkeys: PasskeyService) {}

  async askForNew(account: { id: string; name: string }): Promise<PasskeyQuestion> {
    return this.passkeys.registrationOptions(account)
  }

  async add(accountId: string, passkey: CreatedPasskey): Promise<void> {
    try {
      await this.passkeys.verifyRegistration(accountId, passkey)
    } catch (error) {
      if (!(error instanceof PasskeyError)) throw error
      throw new DomainError('passkey-refused', error.reason)
    }
  }

  async ask(accountId?: string): Promise<PasskeyQuestion> {
    return this.passkeys.authenticationOptions(accountId ? { userId: accountId } : {})
  }

  async prove(passkey: UsedPasskey, accountId?: string): Promise<string | undefined> {
    const proven = await this.passkeys.verifyAuthentication(
      passkey,
      accountId ? { userId: accountId } : {},
    )
    return proven?.userId
  }

  async list(accountId: string): Promise<OwnPasskey[]> {
    const own = await this.passkeys.listPasskeys(accountId)
    return own.map(({ id, createdAt, lastUsedAt = null }) => ({ id, createdAt, lastUsedAt }))
  }

  async remove(accountId: string, passkeyId: string): Promise<void> {
    await this.passkeys.removePasskey(accountId, passkeyId)
  }
}
