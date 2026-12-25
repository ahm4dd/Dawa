import { Database, openDatabase } from '@dawa/database'
import { Global, Module } from '@nestjs/common'

import { Settings } from '@/app/config/settings.js'

import type { OnApplicationShutdown } from '@nestjs/common'

@Global()
@Module({
  providers: [
    {
      provide: Database,
      inject: [Settings],
      useFactory: async (settings: Settings) =>
        openDatabase({ url: settings.databaseUrl, dataDir: settings.dataDir }),
    },
  ],
  exports: [Database],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(private readonly database: Database) {}

  async onApplicationShutdown(): Promise<void> {
    await this.database.close()
  }
}
