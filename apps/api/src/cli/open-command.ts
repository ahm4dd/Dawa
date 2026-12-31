import { NestFactory } from '@nestjs/core'

import { AppModule } from '@/app/app.module.js'
import { assertPortIsFree } from '@/app/config/port.js'
import { Settings } from '@/app/config/settings.js'

import type { INestApplicationContext } from '@nestjs/common'

/** Opens the application without its web server, for a command on the server. */
export async function openCommand(settings: Settings): Promise<INestApplicationContext> {
  // Two programs in one folder of the embedded database would damage it.
  if (!settings.databaseUrl) await assertPortIsFree(settings.port, settings.host)
  return NestFactory.createApplicationContext(
    AppModule.with(new Settings({ ...settings, doesJobs: false })),
    {
      logger: ['error', 'warn'],
      abortOnError: false,
    },
  )
}

/** Ends the command with a text for the person who has typed it. */
export function stop(message: string): never {
  process.stderr.write(`${message}\n`)
  process.exit(1)
}
