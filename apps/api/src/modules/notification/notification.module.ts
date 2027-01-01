import { Module } from '@nestjs/common'

import { Settings } from '@/app/config/settings.js'

import { AddDeviceHandler } from './application/commands/add-device.handler.js'
import { ConfirmAlertHandler } from './application/commands/confirm-alert.handler.js'
import { DeliverAlertHandler } from './application/commands/deliver-alert.handler.js'
import { RemoveDeviceHandler } from './application/commands/remove-device.handler.js'
import { TestAlert } from './application/commands/test-alert.js'
import { TestDeviceHandler } from './application/commands/test-device.handler.js'
import { AlertDeviceReader } from './application/ports/alert-device-reader.js'
import { AlertDevices } from './application/ports/alert-devices.js'
import { Alerts } from './application/ports/alerts.js'
import { PushGateway } from './application/ports/push-gateway.js'
import { Receipts } from './application/ports/receipts.js'
import { AlertDeviceViews } from './application/queries/alert-device-views.js'
import { findPushKeys } from './infrastructure/adapters/push-keys.js'
import { RandomReceipts } from './infrastructure/adapters/random-receipts.js'
import { WebPushGateway } from './infrastructure/adapters/web-push-gateway.js'
import { DrizzleAlertDeviceReader } from './infrastructure/repositories/drizzle-alert-device-reader.js'
import { DrizzleAlertDevices } from './infrastructure/repositories/drizzle-alert-devices.js'
import { DrizzleAlerts } from './infrastructure/repositories/drizzle-alerts.js'
import { AlertDeviceController } from './interface/controllers/alert-device.controller.js'
import { AlertReceiptController } from './interface/controllers/alert-receipt.controller.js'
import { AlertDelivery } from './interface/jobs/alert-delivery.js'

/** A push service can ask who we are. Apple refuses `localhost`, so a developer says this. */
const NOBODY = 'https://dawa.example'

/** Alerts on the devices of people (ADR-0020). */
@Module({
  controllers: [AlertDeviceController, AlertReceiptController],
  providers: [
    AddDeviceHandler,
    TestDeviceHandler,
    RemoveDeviceHandler,
    DeliverAlertHandler,
    ConfirmAlertHandler,
    TestAlert,
    AlertDeviceViews,
    AlertDelivery,
    { provide: AlertDevices, useClass: DrizzleAlertDevices },
    { provide: Alerts, useClass: DrizzleAlerts },
    { provide: AlertDeviceReader, useClass: DrizzleAlertDeviceReader },
    { provide: Receipts, useClass: RandomReceipts },
    {
      provide: PushGateway,
      inject: [Settings],
      useFactory: async ({ sendsAlerts, pushKeysFile, pushTestService }: Settings) =>
        new WebPushGateway({
          keys: sendsAlerts ? await findPushKeys(pushKeysFile) : undefined,
          contact: NOBODY,
          testService: pushTestService,
        }),
    },
  ],
})
export class NotificationModule {}
