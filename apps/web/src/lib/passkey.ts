import { done, passkeyOptions } from '@dawa/contracts'

import { ApiError, post } from './api'

import type { NewPasskey, PasskeyOptions, UsedPasskey } from '@dawa/contracts'

/**
 * The browser wants bytes and the server sends text. New browsers can translate themselves, but
 * phones of 2024 cannot, so everybody uses these few lines and there is only one way to test.
 */
export function toBytes(text: string): Uint8Array<ArrayBuffer> {
  const letters = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(letters, (letter) => letter.codePointAt(0) ?? 0)
}

export function toText(buffer: ArrayBuffer): string {
  const letters = Array.from(new Uint8Array(buffer), (byte) => String.fromCodePoint(byte)).join('')
  return btoa(letters).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

interface Named {
  readonly id: string
}
const withBytes = (list: unknown): PublicKeyCredentialDescriptor[] =>
  ((list ?? []) as Named[]).map(
    (each) => ({ ...each, id: toBytes(each.id) }) as unknown as PublicKeyCredentialDescriptor,
  )

/** Passkeys work only over HTTPS and on localhost. */
export const canUsePasskeys = (): boolean => isSecureContext && 'PublicKeyCredential' in globalThis

const REASONS: Record<string, string> = {
  NotAllowedError: 'passkey-stopped',
  AbortError: 'passkey-stopped',
  InvalidStateError: 'passkey-exists',
}

/** Asks for the fingerprint, the face or the screen lock. */
async function ask(open: () => Promise<Credential | null>): Promise<PublicKeyCredential> {
  if (!canUsePasskeys()) throw new ApiError('passkey-unsupported')
  try {
    const credential = await open()
    if (credential instanceof PublicKeyCredential) return credential
  } catch (error) {
    throw new ApiError(REASONS[error instanceof Error ? error.name : ''] ?? 'passkey-unsupported')
  }
  throw new ApiError('passkey-stopped')
}

const named = (credential: PublicKeyCredential) =>
  ({ id: credential.id, rawId: toText(credential.rawId), type: 'public-key' }) as const

export async function createPasskey(options: PasskeyOptions): Promise<NewPasskey> {
  const user = options['user'] as Named
  const publicKey = {
    ...options,
    challenge: toBytes(options.challenge),
    user: { ...user, id: toBytes(user.id) },
    excludeCredentials: withBytes(options['excludeCredentials']),
  } as unknown as PublicKeyCredentialCreationOptions
  const credential = await ask(async () => navigator.credentials.create({ publicKey }))
  const response = credential.response as AuthenticatorAttestationResponse
  return {
    ...named(credential),
    response: {
      clientDataJSON: toText(response.clientDataJSON),
      attestationObject: toText(response.attestationObject),
      transports: response.getTransports(),
    },
  }
}

export async function provePasskey(options: PasskeyOptions): Promise<UsedPasskey> {
  const publicKey = {
    ...options,
    challenge: toBytes(options.challenge),
    allowCredentials: withBytes(options['allowCredentials']),
  } as unknown as PublicKeyCredentialRequestOptions
  const credential = await ask(async () => navigator.credentials.get({ publicKey }))
  const response = credential.response as AuthenticatorAssertionResponse
  return {
    ...named(credential),
    response: {
      clientDataJSON: toText(response.clientDataJSON),
      authenticatorData: toText(response.authenticatorData),
      signature: toText(response.signature),
      userHandle: response.userHandle && toText(response.userHandle),
    },
  }
}

/** Signs in, or proves again that it is still the same person. */
export async function provePerson(path: '/v1/session' | '/v1/session/confirm'): Promise<void> {
  const options = await post(`${path}/options`, passkeyOptions)
  await post(path, done, await provePasskey(options))
}

/** Important steps need a passkey from the last minutes. Asks for it only when it is needed. */
export async function confirmed<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (error) {
    if (!(error instanceof ApiError) || error.code !== 'confirm-first') throw error
    await provePerson('/v1/session/confirm')
    return work()
  }
}
