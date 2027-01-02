import type { AlertDevicesView } from '@/modules/notification/application/queries/alert-device-views.js'
import type { AlertDevices } from '@dawa/contracts'

export const toAlertDevices = ({ serverKey, devices }: AlertDevicesView): AlertDevices => ({
  serverKey,
  devices: devices.map(
    ({ id, mark, device, createdAt, lastConfirmedAt, isBroken, isProven, test }) => ({
      id,
      mark,
      device,
      addedAt: createdAt.toISOString(),
      lastArrivedAt: lastConfirmedAt && lastConfirmedAt.toISOString(),
      works: !isBroken,
      isProven,
      test,
    }),
  ),
})
