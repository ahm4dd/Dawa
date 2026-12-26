import { networkInterfaces } from 'node:os'

import { Controller, Get, HttpCode, Post } from '@nestjs/common'

import { Settings } from '@/app/config/settings.js'
import { DemoService } from '@/modules/demo/application/demo.service.js'
import { phoneAddresses } from '@/modules/demo/domain/phone-addresses.js'

import type { DemoAddresses, Done } from '@dawa/contracts'

@Controller('v1/demo')
export class DemoController {
  constructor(
    private readonly demo: DemoService,
    private readonly settings: Settings,
  ) {}

  @Get('addresses')
  addresses(): DemoAddresses {
    const networks = Object.entries(networkInterfaces()).flatMap(([name, entries = []]) =>
      entries.map((entry) => ({ ...entry, name })),
    )
    return { addresses: phoneAddresses(networks, this.settings.port) }
  }

  @Post('reset')
  @HttpCode(200)
  async reset(): Promise<Done> {
    await this.demo.reset()
    return { done: true }
  }
}
