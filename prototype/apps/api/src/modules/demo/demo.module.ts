import { Module } from '@nestjs/common'

import { DemoData } from './application/demo-data.js'
import { DrizzleDemoData } from './infrastructure/drizzle-demo-data.js'

import type { OnApplicationBootstrap } from '@nestjs/common'

/** Everything that exists only for the demo. The pilot deletes this module. */
@Module({ providers: [{ provide: DemoData, useClass: DrizzleDemoData }] })
export class DemoModule implements OnApplicationBootstrap {
  constructor(private readonly data: DemoData) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.data.addSamples()
  }
}
