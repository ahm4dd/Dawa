import { createHmac, randomBytes } from 'node:crypto'

import { Module } from '@nestjs/common'
import { LoggerModule } from 'nestjs-pino'

import { ActingContext } from '@/app/audit/acting.js'
import { Settings } from '@/app/config/settings.js'

import { AccessLog } from './access-log.js'
import { toLogLine } from './log-line.js'

import type { Params } from 'nestjs-pino'
import type { LogFn, Logger } from 'pino'

function optionsFor(settings: Settings, acting: ActingContext): Params {
  // New with each start: the log can say "the same person", but nobody can find out who.
  const key = randomBytes(32)
  const pseudonym = (accountId: string): string =>
    createHmac('sha256', key).update(accountId).digest('hex').slice(0, 16)
  const options = {
    level: settings.logLevel,
    base: { service: 'api' },
    timestamp: () => `,"time":"${new Date().toISOString()}"`,
    /** On every line, whoever writes it. */
    mixin: () => {
      const { correlationId, accountId } = acting.current() ?? {}
      return { correlationId, actor: accountId ? pseudonym(accountId) : undefined }
    },
    // Both, or pino would describe the finished failure once more, as an "Object".
    serializers: { err: (failure: unknown) => failure },
    wrapSerializers: false,
    formatters: { level: (level: string) => ({ level }) },
    hooks: {
      logMethod(this: Logger, [line, text]: unknown[], write: LogFn) {
        write.call(this, toLogLine(line, text))
      },
    },
  }
  return {
    pinoHttp: settings.logTo ? [options, settings.logTo] : options,
    // Its own line for each request has the whole address. `AccessLog` writes ours.
    forRoutes: [],
    renameContext: 'module',
  }
}

/** Logs as JSON, one line each (NFR-OBS-01, SAD §8.3). */
@Module({
  imports: [
    LoggerModule.forRootAsync({ inject: [Settings, ActingContext], useFactory: optionsFor }),
  ],
  providers: [AccessLog],
})
export class LoggingModule {}
