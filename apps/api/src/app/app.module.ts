import { Module } from '@nestjs/common'
import { APP_FILTER } from '@nestjs/core'

import { AdministrationModule } from '@/modules/administration/index.js'
import { AuditModule } from '@/modules/audit/index.js'
import { CatalogueModule } from '@/modules/catalogue/index.js'
import { DemoModule } from '@/modules/demo/index.js'
import { DiscoveryModule } from '@/modules/discovery/index.js'
import { IdentityModule } from '@/modules/identity/index.js'
import { NotificationModule } from '@/modules/notification/index.js'
import { PharmacyModule } from '@/modules/pharmacy/index.js'
import { ReservationModule } from '@/modules/reservation/index.js'

import { AccessModule } from './access/access.module.js'
import { AuditLogModule } from './audit/audit.module.js'
import { CommandsModule } from './commands/commands.module.js'
import { SettingsModule } from './config/settings.module.js'
import { DatabaseModule } from './database/database.module.js'
import { ProblemFilter } from './errors/problem.filter.js'
import { HealthModule } from './health/health.module.js'
import { HttpModule } from './http/http.module.js'
import { JobsModule } from './jobs/jobs.module.js'
import { LimitsModule } from './limits/limits.module.js'
import { LiveModule } from './live/live.module.js'
import { LoggingModule } from './logging/logging.module.js'
import { RandomModule } from './random/random.module.js'

import type { Settings } from './config/settings.js'
import type { DynamicModule } from '@nestjs/common'

@Module({})
export class AppModule {
  static with(settings: Settings): DynamicModule {
    return {
      module: AppModule,
      imports: [
        SettingsModule.with(settings),
        LoggingModule,
        RandomModule,
        HttpModule,
        AuditLogModule,
        DatabaseModule,
        // Global guards run in this order: how often, who, and then what they may do.
        // The limits come first because their guard stands directly in a module of this list.
        // Those of the sign-in and the rights stand one level deeper, and run later.
        LimitsModule,
        IdentityModule,
        AccessModule,
        LiveModule,
        HealthModule,
        CommandsModule,
        JobsModule,
        AdministrationModule,
        CatalogueModule,
        PharmacyModule,
        DiscoveryModule,
        ReservationModule,
        NotificationModule,
        AuditModule,
        // Invented pharmacies, and in the demo invented people. Never in production, and never
        // over the real pharmacies of a database on a server.
        ...(settings.samplePharmacies ? [DemoModule.with(settings)] : []),
      ],
      providers: [{ provide: APP_FILTER, useClass: ProblemFilter }],
    }
  }
}
