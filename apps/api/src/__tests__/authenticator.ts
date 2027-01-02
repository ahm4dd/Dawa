import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto'

import type { NewPasskey, UsedPasskey } from '@dawa/contracts'
import type { KeyObject } from 'node:crypto'

const encode = (bytes: Buffer): string => bytes.toString('base64url')
const sha256 = (bytes: Buffer | string): Buffer => createHash('sha256').update(bytes).digest()

function head(kind: number, size: number): Buffer {
  if (size < 24) return Buffer.from([(kind << 5) | size])
  return size < 256
    ? Buffer.from([(kind << 5) | 24, size])
    : Buffer.from([(kind << 5) | 25, size >> 8, size & 255])
}

/** The few kinds of CBOR that a passkey needs. */
function cbor(value: number | string | Buffer | Map<number | string, unknown>): Buffer {
  if (typeof value === 'number') return value < 0 ? head(1, -1 - value) : head(0, value)
  if (typeof value === 'string') return Buffer.concat([head(3, value.length), Buffer.from(value)])
  if (Buffer.isBuffer(value)) return Buffer.concat([head(2, value.length), value])
  const entries = [...value].flatMap(([key, item]) => [cbor(key), cbor(item as number)])
  return Buffer.concat([head(5, value.size), ...entries])
}

export interface Tricks {
  /** The page that asks. A phishing page has another one. */
  readonly origin?: string
  readonly domain?: string
  /** Without a fingerprint, a face or a PIN. */
  readonly unverified?: boolean
  readonly counter?: number
}

/** A phone in software: one real passkey (ES256), signed as WebAuthn Level 3 describes. */
export class Authenticator {
  readonly id = randomBytes(16)
  #privateKey: KeyObject
  readonly #coseKey: Buffer
  #handle = ''

  constructor(
    private readonly origin = 'http://localhost:4000',
    private readonly domain = 'localhost',
  ) {
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
    this.#privateKey = privateKey
    const { x = '', y = '' } = publicKey.export({ format: 'jwk' })
    this.#coseKey = cbor(
      new Map<number, unknown>([
        [1, 2],
        [3, -7],
        [-1, 1],
        [-2, Buffer.from(x, 'base64url')],
        [-3, Buffer.from(y, 'base64url')],
      ]),
    )
  }

  /** Makes a second one with the same ID and another key, as an attacker would. */
  forged(): Authenticator {
    const copy = new Authenticator(this.origin, this.domain)
    Object.assign(copy, { id: this.id })
    copy.#handle = this.#handle
    return copy
  }

  create(options: Record<string, unknown>, tricks: Tricks = {}): NewPasskey {
    this.#handle = (options['user'] as { id: string }).id
    const credential = Buffer.concat([
      Buffer.alloc(16),
      Buffer.from([0, this.id.length]),
      this.id,
      this.#coseKey,
    ])
    const attestation = cbor(
      new Map<string, unknown>([
        ['fmt', 'none'],
        ['attStmt', new Map()],
        ['authData', Buffer.concat([this.#data(tricks, 0x40), credential])],
      ]),
    )
    return {
      ...this.#names(),
      response: {
        clientDataJSON: encode(this.#client('webauthn.create', options, tricks)),
        attestationObject: encode(attestation),
        transports: ['internal'],
      },
    }
  }

  use(options: Record<string, unknown>, tricks: Tricks = {}): UsedPasskey {
    const client = this.#client('webauthn.get', options, tricks)
    const data = this.#data(tricks)
    return {
      ...this.#names(),
      response: {
        clientDataJSON: encode(client),
        authenticatorData: encode(data),
        signature: encode(sign('sha256', Buffer.concat([data, sha256(client)]), this.#privateKey)),
        userHandle: this.#handle,
      },
    }
  }

  #names(): { id: string; rawId: string; type: 'public-key' } {
    return { id: encode(this.id), rawId: encode(this.id), type: 'public-key' }
  }

  #client(type: string, { challenge }: Record<string, unknown>, tricks: Tricks): Buffer {
    const origin = tricks.origin ?? this.origin
    return Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }))
  }

  #data({ domain = this.domain, unverified, counter = 0 }: Tricks, more = 0): Buffer {
    const flags = 0x01 | (unverified ? 0 : 0x04) | more
    const count = Buffer.alloc(4)
    count.writeUInt32BE(counter)
    return Buffer.concat([sha256(domain), Buffer.from([flags]), count])
  }
}
