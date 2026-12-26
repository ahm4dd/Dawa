import { Database, openDatabase } from '@dawa/database'
import { Global, Logger, Module } from '@nestjs/common'

import { ActingContext } from '@/app/audit/acting.js'
import { sayWhoActs } from '@/app/audit/audit-log.js'
import { Settings } from '@/app/config/settings.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { OnApplicationShutdown } from '@nestjs/common'

const logger = new Logger('Database')

@Global()
@Module({
  providers: [
    {
      provide: Database,
      inject: [Settings, ActingContext],
      useFactory: async (settings: Settings, context: ActingContext) =>
        openDatabase({
          url: settings.databaseUrl,
          dataDir: settings.dataDir,
          onBegin: async (transaction) => {
            const acting = context.current()
            if (acting) await sayWhoActs(transaction, acting)
          },
          onRetry: (code) => logger.warn(`A transaction runs again because of ${code}`),
        }),
    },
    {
      provide: Transactions,
      inject: [Database],
      useFactory: (database: Database): Transactions => ({
        run: async (work) => database.transaction(work),
      }),
    },
  ],
  exports: [Database, Transactions],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(private readonly database: Database) {}

  async onApplicationShutdown(): Promise<void> {
    await this.database.close()
  }
}
