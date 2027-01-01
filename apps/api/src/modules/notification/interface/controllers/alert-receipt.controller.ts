import { alertReceipt, done } from '@dawa/contracts'
import { Public } from '@nestjs/authentication'
import { Body, Controller, HttpCode, Post } from '@nestjs/common'

import { Answers } from '@/app/http/shapes.js'
import { ConfirmAlertHandler } from '@/modules/notification/application/commands/confirm-alert.handler.js'

import type { AlertReceipt, Done } from '@dawa/contracts'

/**
 * A locked phone answers by itself, also hours after its session has ended. The receipt is what
 * it knows, and the answer is always the same.
 */
@Controller('v1/alerts/receipts')
@Public()
export class AlertReceiptController {
  constructor(private readonly confirm: ConfirmAlertHandler) {}

  @Post()
  @Answers(done)
  @HttpCode(200)
  async receive(@Body({ schema: alertReceipt }) { token }: AlertReceipt): Promise<Done> {
    await this.confirm.execute(token)
    return { done: true }
  }
}
