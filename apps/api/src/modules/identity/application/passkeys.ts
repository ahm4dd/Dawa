interface Credential {
  readonly id: string
  readonly rawId: string
  readonly type: 'public-key'
}

/** What a browser makes of a new passkey (the JSON form of the WebAuthn standard). */
export interface CreatedPasskey extends Credential {
  readonly response: {
    readonly clientDataJSON: string
    readonly attestationObject: string
    readonly transports?: string[] | undefined
  }
}

/** What a browser sends to prove that it has a passkey. */
export interface UsedPasskey extends Credential {
  readonly response: {
    readonly clientDataJSON: string
    readonly authenticatorData: string
    readonly signature: string
    readonly userHandle?: string | null | undefined
  }
}

/** Handed to the browser as it is. Only the browser and the adapter look inside. */
export interface PasskeyQuestion {
  readonly challenge: string
}

export interface OwnPasskey {
  readonly id: string
  readonly createdAt: Date
  readonly lastUsedAt: Date | null
}

/** Making, checking and removing passkeys. A package does the work (ADR-0025). */
export abstract class Passkeys {
  /** `name` is what the phone shows when it asks which passkey to use. */
  abstract askForNew(account: {
    readonly id: string
    readonly name: string
  }): Promise<PasskeyQuestion>
  /** Refuses a passkey that does not answer the question. */
  abstract add(accountId: string, passkey: CreatedPasskey): Promise<void>
  /** Any passkey, or only one of this account. */
  abstract ask(accountId?: string): Promise<PasskeyQuestion>
  /** The account behind the passkey. Undefined for every reason to refuse. */
  abstract prove(passkey: UsedPasskey, accountId?: string): Promise<string | undefined>
  abstract list(accountId: string): Promise<OwnPasskey[]>
  abstract remove(accountId: string, passkeyId: string): Promise<void>
}
