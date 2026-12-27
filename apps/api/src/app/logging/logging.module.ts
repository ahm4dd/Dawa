import { createHmac, randomBytes } from 'node:crypto'

import { Module } from '@nestjs/common'
import { LoggerModule } from 'nestjs-pino'

import { ActingContext } from '@/app/audit/acting.js'
import { Settings } from '@/app/config/settings.js'

import { AccessLog } from './access-log.js'
import { failureOf } from './failure.js'
import { maskPhones } from './mask-phones.js'

import type { Params } from 'nestjs-pino'

/** Everything else is left out, so a new field has to be added here on purpose (ADR-0019). */
const ALLOWED = new Set([
  'actor',
  'correlationId',
  'durationMs',
  'err',
  'method',
  'module',
  'msg',
  'route',
  'status',
])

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
    formatters: {
      level: (level: string) => ({ level }),
      log: (line: Record<string, unknown>) =>
        Object.fromEntries(Object.entries(line).filter(([name]) => ALLOWED.has(name))),
    },
    // The framework hands over whole errors.
    serializers: { err: (error: unknown) => (error instanceof Error ? failureOf(error) : error) },
    wrapSerializers: false,
    hooks: { streamWrite: maskPhones },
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
