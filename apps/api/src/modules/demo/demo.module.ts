import { Module } from '@nestjs/common'

import { DemoChoice } from './application/ports/demo-choice.js'
import { DemoData } from './application/ports/demo-data.js'
import { DemoService } from './application/services/demo.service.js'
import { DrizzleDemoData } from './infrastructure/repositories/drizzle-demo-data.js'
import { DemoAuthentication } from './interface/auth/demo-authentication.js'
import { DemoController } from './interface/controllers/demo.controller.js'

import type { Settings } from '@/app/config/settings.js'
import type { DynamicModule } from '@nestjs/common'

/**
 * Invented pharmacies, for a computer without real ones. Only with `DEMO=on` can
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
        { provide: DemoChoice, useValue: { withPeople: demo } satisfies DemoChoice },
        { provide: DemoData, useClass: DrizzleDemoData },
        ...(demo ? [DemoAuthentication] : []),
      ],
    }
  }
}
