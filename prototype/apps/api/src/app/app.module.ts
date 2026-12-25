import { Module } from '@nestjs/common'
import { APP_FILTER } from '@nestjs/core'

import { CatalogueModule } from '@/modules/catalogue/index.js'
import { DemoModule } from '@/modules/demo/index.js'
import { DiscoveryModule } from '@/modules/discovery/index.js'
import { PharmacyModule } from '@/modules/pharmacy/index.js'
import { ReservationModule } from '@/modules/reservation/index.js'

import { SettingsModule } from './config/settings.module.js'
import { DatabaseModule } from './database/database.module.js'
import { ProblemFilter } from './errors/problem.filter.js'
import { LiveModule } from './live/live.module.js'

import type { Settings } from './config/settings.js'
import type { DynamicModule } from '@nestjs/common'

@Module({})
export class AppModule {
  static with(settings: Settings): DynamicModule {
    return {
      module: AppModule,
      imports: [
        SettingsModule.with(settings),
        DatabaseModule,
        LiveModule,
        CatalogueModule,
        PharmacyModule,
        DiscoveryModule,
        ReservationModule,
        DemoModule,
      ],
      providers: [{ provide: APP_FILTER, useClass: ProblemFilter }],
    }
  }
}
