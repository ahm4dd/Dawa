import { createHash, randomBytes } from 'node:crypto'

import { Injectable } from '@nestjs/common'

import type { Receipt, Receipts } from '@/modules/notification/application/ports/receipts.js'

/** 256 random bits, of which we keep only the SHA-256. */
@Injectable()
export class RandomReceipts implements Receipts {
  create(): Receipt {
    const token = randomBytes(32).toString('base64url')
    return { token, hash: this.hashOf(token) }
  }

  hashOf(token: string): string {
    return createHash('sha256').update(token).digest('hex')
  }
}
