import { Module } from '@nestjs/common'

import { Settings } from '@/app/config/settings.js'
import { DiscoveryModule } from '@/modules/discovery/index.js'
import { PharmacyModule } from '@/modules/pharmacy/index.js'
import { ReservationModule } from '@/modules/reservation/index.js'

import { AddDeviceHandler } from './application/commands/add-device.handler.js'
import { AlertAboutRecallHandler } from './application/commands/alert-about-recall.handler.js'
import { AlertAboutRequestHandler } from './application/commands/alert-about-request.handler.js'
import { AlertAboutReservationHandler } from './application/commands/alert-about-reservation.handler.js'
import { AlertNeed } from './application/commands/alert-need.js'
import { AlertStaff } from './application/commands/alert-staff.js'
import { CheckAlertsHandler } from './application/commands/check-alerts.handler.js'
import { ConfirmAlertHandler } from './application/commands/confirm-alert.handler.js'
import { DeliverAlertHandler } from './application/commands/deliver-alert.handler.js'
import { RemoveDeviceHandler } from './application/commands/remove-device.handler.js'
import { TestAlert } from './application/commands/test-alert.js'
import { TestDeviceHandler } from './application/commands/test-device.handler.js'
import { AlertDeviceReader } from './application/ports/alert-device-reader.js'
import { AlertDevices } from './application/ports/alert-devices.js'
import { AlertOverviewReader } from './application/ports/alert-overview-reader.js'
import { AlertReachReader } from './application/ports/alert-reach-reader.js'
import { Alerts } from './application/ports/alerts.js'
import { PushGateway } from './application/ports/push-gateway.js'
import { Receipts } from './application/ports/receipts.js'
import { AlertDeviceViews } from './application/queries/alert-device-views.js'
import { AlertOverviewQuery } from './application/queries/alert-overview.js'
import { AlertReachQuery } from './application/queries/alert-reach.js'
import { findPushKeys } from './infrastructure/adapters/push-keys.js'
import { RandomReceipts } from './infrastructure/adapters/random-receipts.js'
import { WebPushGateway } from './infrastructure/adapters/web-push-gateway.js'
import { DrizzleAlertDeviceReader } from './infrastructure/repositories/drizzle-alert-device-reader.js'
import { DrizzleAlertDevices } from './infrastructure/repositories/drizzle-alert-devices.js'
import { DrizzleAlertOverview } from './infrastructure/repositories/drizzle-alert-overview.js'
import { DrizzleAlertReach } from './infrastructure/repositories/drizzle-alert-reach.js'
import { DrizzleAlerts } from './infrastructure/repositories/drizzle-alerts.js'
import { AlertDeviceController } from './interface/controllers/alert-device.controller.js'
import { AlertOverviewController } from './interface/controllers/alert-overview.controller.js'
import { AlertReceiptController } from './interface/controllers/alert-receipt.controller.js'
import { PharmacyAlertsController } from './interface/controllers/pharmacy-alerts.controller.js'
import { AlertDelivery } from './interface/jobs/alert-delivery.js'
import { CheckClock } from './interface/jobs/check-clock.js'
import { WorkAlerts } from './interface/jobs/work-alerts.js'

/** A push service can ask who we are. Apple refuses `localhost`, so a developer says this. */
const NOBODY = 'https://dawa.example'

/** Alerts on the devices of people (ADR-0020). */
@Module({
  imports: [PharmacyModule, DiscoveryModule, ReservationModule],
  controllers: [
    AlertDeviceController,
    AlertOverviewController,
    AlertReceiptController,
    PharmacyAlertsController,
  ],
  providers: [
    AddDeviceHandler,
    TestDeviceHandler,
    RemoveDeviceHandler,
    DeliverAlertHandler,
    ConfirmAlertHandler,
    TestAlert,
    AlertNeed,
    AlertStaff,
    AlertAboutRequestHandler,
    AlertAboutReservationHandler,
    AlertAboutRecallHandler,
    AlertDeviceViews,
    AlertOverviewQuery,
    AlertReachQuery,
    CheckAlertsHandler,
    CheckClock,
    AlertDelivery,
    WorkAlerts,
    { provide: AlertDevices, useClass: DrizzleAlertDevices },
    { provide: Alerts, useClass: DrizzleAlerts },
    { provide: AlertDeviceReader, useClass: DrizzleAlertDeviceReader },
    { provide: AlertOverviewReader, useClass: DrizzleAlertOverview },
    { provide: AlertReachReader, useClass: DrizzleAlertReach },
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
