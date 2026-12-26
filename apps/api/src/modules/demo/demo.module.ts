import { Module } from '@nestjs/common'

import { DemoData } from './application/demo-data.js'
import { DemoService } from './application/demo.service.js'
import { DrizzleDemoData } from './infrastructure/drizzle-demo-data.js'
import { DemoAuthentication } from './interface/demo-authentication.js'
import { DemoController } from './interface/demo.controller.js'

import type { Settings } from '@/app/config/settings.js'
import type { DynamicModule } from '@nestjs/common'

/**
 * Invented pharmacies for every computer that is not in production. Only with `DEMO=on` can
 * people also use them without a sign-in.
 */
@Module({})
export class DemoModule {
  static with({ demo }: Settings): DynamicModule {
    return {
      module: DemoModule,
      controllers: demo ? [DemoController] : [],
      providers: [
        DemoService,
        { provide: DemoData, useClass: DrizzleDemoData },
        ...(demo ? [DemoAuthentication] : []),
      ],
    }
  }
}
