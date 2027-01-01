import { alertDevices, created, done, newAlertDevice } from '@dawa/contracts'
import { Body, Controller, Get, Headers, HttpCode, Param, Post } from '@nestjs/common'

import { Allow, Me } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { Answers, ID } from '@/app/http/shapes.js'
import { FewTries } from '@/app/limits/limits.module.js'
import { describeDevice } from '@/modules/identity/index.js'
import { AddDeviceHandler } from '@/modules/notification/application/commands/add-device.handler.js'
import { RemoveDeviceHandler } from '@/modules/notification/application/commands/remove-device.handler.js'
import { TestDeviceHandler } from '@/modules/notification/application/commands/test-device.handler.js'
import { AlertDeviceViews } from '@/modules/notification/application/queries/alert-device-views.js'
import { toAlertDevices } from '@/modules/notification/interface/mappers/alert-mappers.js'

import type { Actor } from '@/shared-kernel/actor.js'
import type { AlertDevices, Created, Done, NewAlertDevice } from '@dawa/contracts'

/** The devices on which a person gets alerts. Every route takes the account from the session. */
@Controller('v1/alerts/devices')
@Allow('alerts.manage')
export class AlertDeviceController {
  constructor(
    private readonly add: AddDeviceHandler,
    private readonly test: TestDeviceHandler,
    private readonly remove: RemoveDeviceHandler,
    private readonly views: AlertDeviceViews,
  ) {}

  @Get()
  @Answers(alertDevices)
  async list(@Me() { accountId }: Actor): Promise<AlertDevices> {
    return toAlertDevices(await this.views.listFor(accountId))
  }

  @Post()
  @FewTries()
  @Answers(created)
  @Once()
  async addDevice(
    @Me() { accountId }: Actor,
    @Body({ schema: newAlertDevice }) device: NewAlertDevice,
    @Headers('user-agent') userAgent: string | undefined,
  ): Promise<Created> {
    const named = { ...device, accountId, device: describeDevice(userAgent) ?? null }
    return { id: await this.add.execute(named) }
  }

  @Post(':deviceId/test')
  @FewTries()
  @Answers(done)
  @HttpCode(200)
  @Once()
  async testDevice(
    @Me() { accountId }: Actor,
    @Param('deviceId', ID) deviceId: string,
  ): Promise<Done> {
    await this.test.execute(accountId, deviceId)
    return { done: true }
  }

  @Post(':deviceId/remove')
  @Answers(done)
  @HttpCode(200)
  @Once()
  async removeDevice(
    @Me() { accountId }: Actor,
    @Param('deviceId', ID) deviceId: string,
  ): Promise<Done> {
    await this.remove.execute(accountId, deviceId)
    return { done: true }
  }
}
