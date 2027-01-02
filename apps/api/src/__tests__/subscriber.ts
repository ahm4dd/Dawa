import { createDecipheriv, createECDH, hkdfSync, randomBytes, randomUUID } from 'node:crypto'

import type { PushService, Taken } from './push-service.js'
import type { NewAlertDevice } from '@dawa/contracts'
import type { ECDH } from 'node:crypto'

/** A browser that is subscribed. It can read what was encrypted for it (RFC 8291, RFC 8188). */
export class Subscriber {
  readonly path = `/push/${randomUUID()}`
  readonly #keys: ECDH = createECDH('prime256v1')
  readonly #auth = randomBytes(16)

  constructor(private readonly service: Pick<PushService, 'url'>) {
    this.#keys.generateKeys()
  }

  details(serverKey: string): NewAlertDevice {
    return {
      endpoint: this.service.url + this.path,
      p256dh: this.#keys.getPublicKey('base64url'),
      auth: this.#auth.toString('base64url'),
      serverKey,
    }
  }

  read({ body }: Taken): unknown {
    const salt = body.subarray(0, 16)
    const keyEnd = 21 + body.readUInt8(20)
    const sender = body.subarray(21, keyEnd)
    const own = this.#keys.getPublicKey()
    const info = Buffer.concat([Buffer.from('WebPush: info\0'), own, sender])
    const secret = this.#keys.computeSecret(sender)
    const shared = Buffer.from(hkdfSync('sha256', secret, this.#auth, info, 32))
    const derive = (name: string, length: number): Buffer =>
      Buffer.from(hkdfSync('sha256', shared, salt, `Content-Encoding: ${name}\0`, length))
    const decipher = createDecipheriv('aes-128-gcm', derive('aes128gcm', 16), derive('nonce', 12))
    decipher.setAuthTag(body.subarray(-16))
    const text = Buffer.concat([decipher.update(body.subarray(keyEnd, -16)), decipher.final()])
    // A 2 marks the end, and then only zeros can follow.
    return JSON.parse(text.subarray(0, text.lastIndexOf(2)).toString())
  }
}
