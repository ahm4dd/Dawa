import { toLogLine } from './log-line.js'

import type { LoggerService } from '@nestjs/common'

type Level = 'warn' | 'error' | 'fatal'

function write(level: Level, given: unknown, text?: unknown, whenWritten?: () => void): void {
  const line = { level, time: new Date().toISOString(), service: 'api', ...toLogLine(given, text) }
  process.stdout.write(`${JSON.stringify(line)}\n`, whenWritten)
}

/** The framework hands over a text or an error, and the name of its part at the end. */
const from =
  (level: Level) =>
  (message: unknown, ...rest: unknown[]): void => {
    const module = rest.at(-1)
    if (message instanceof Error) write(level, { module, err: message }, 'The start has failed')
    else write(level, { module }, message)
  }

/** Until the application exists, and with it the real logger. Only what is wrong. */
export const startLogger: LoggerService = {
  log: () => {},
  warn: from('warn'),
  error: from('error'),
  fatal: from('fatal'),
}

/**
 * The last line before the server stops because of an error that nobody has caught. Without this,
 * Node would print the whole error, with the values of a query (NFR-OBS-06).
 */
export function writeCrashesToLog(): void {
  process.on('uncaughtException', (err) => {
    write('fatal', { err }, 'The server stops', () => process.exit(1))
  })
}
