import { networkInterfaces } from 'node:os'

import { demoActor, demoAddresses, done, pharmacyList, z } from '@dawa/contracts'
import { Public } from '@nestjs/authentication'
import { Controller, Get, HttpCode, Post, Query, Sse } from '@nestjs/common'

import { Settings } from '@/app/config/settings.js'
import { Answers } from '@/app/http/shapes.js'
import { LiveService } from '@/app/live/live.service.js'
import { DemoService } from '@/modules/demo/application/services/demo.service.js'
import { phoneAddresses } from '@/modules/demo/domain/policies/phone-addresses.js'

import type { DemoActor, DemoAddresses, Done, PharmacyRef } from '@dawa/contracts'
import type { MessageEvent } from '@nestjs/common'
import type { Observable } from 'rxjs'

/** A browser cannot send headers with a stream, so whose news it wants is in the address. */
const listeners = z
  .union([demoActor, z.array(demoActor).max(50)])
  .optional()
  .transform((actors = []) => [actors].flat())

@Controller('v1/demo')
@Public()
export class DemoController {
  constructor(
    private readonly demo: DemoService,
    private readonly live: LiveService,
    private readonly settings: Settings,
  ) {}

  @Get('addresses')
  @Answers(demoAddresses)
  addresses(): DemoAddresses {
    const networks = Object.entries(networkInterfaces()).flatMap(([name, entries = []]) =>
      entries.map((entry) => ({ ...entry, name })),
    )
    return { addresses: phoneAddresses(networks, this.settings.port) }
  }

  @Get('pharmacies')
  @Answers(pharmacyList)
  async pharmacies(): Promise<PharmacyRef[]> {
    return this.demo.pharmacies()
  }

  /** One stream for all pages of a browser, which are different people in the demo. */
  @Sse('streams')
  async streams(
    @Query('as', { schema: listeners }) actors: DemoActor[],
  ): Promise<Observable<MessageEvent>> {
    const pharmacies = await this.demo.pharmacies()
    return this.live.stream(
      actors.flatMap((actor) => {
        const [kind, id = ''] = actor.split(':')
        if (kind === 'patient') return [`patient:${id}` as const]
        const found = pharmacies.find(({ number }) => String(number) === id)
        return found ? [`pharmacy:${found.id}` as const] : []
      }),
    )
  }

  @Post('reset')
  @Answers(done)
  @HttpCode(200)
  async reset(): Promise<Done> {
    await this.demo.reset()
    return { done: true }
  }
}
