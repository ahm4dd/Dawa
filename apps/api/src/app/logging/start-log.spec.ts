import { afterEach, describe, expect, it, vi } from 'vitest'

import { startLogger, writeCrashesToLog } from './start-log.js'

afterEach(() => vi.restoreAllMocks())

const error = new Error('Failed query: x\nparams: 0770', { cause: new Error('no connection') })
const written: string[] = []
const listen = (): void => {
  written.length = 0
  vi.spyOn(process.stdout, 'write').mockImplementation((line, done?: unknown) => {
    written.push(String(line))
    if (typeof done === 'function') done()
    return true
  })
}

describe('NFR-OBS-06 before the real logger exists, and when the server crashes', () => {
  it('a start that fails leaves a line without values', () => {
    listen()
    startLogger.error(error, 'ExceptionHandler')
    startLogger.error(error.message, error.stack)
    startLogger.log('Starting')
    expect(written).toHaveLength(2)
    expect(JSON.parse(written[0] ?? '')).toMatchObject({
      level: 'error',
      module: 'ExceptionHandler',
      err: { message: 'no connection' },
    })
    expect(written.join('')).not.toContain('0770')
  })

  it('a crash leaves a line without values, and stops the server', () => {
    listen()
    const on = vi.spyOn(process, 'on').mockReturnValue(process)
    const exit = vi.spyOn(process, 'exit').mockReturnValue(undefined as never)
    writeCrashesToLog()
    const [event, crash] = on.mock.calls[0] as unknown as [string, (reason: Error) => void]
    expect(event).toBe('uncaughtException')
    crash(error)
    expect(JSON.parse(written[0] ?? '')).toMatchObject({
      level: 'fatal',
      err: { message: 'no connection' },
    })
    expect(written.join('')).not.toContain('0770')
    expect(exit).toHaveBeenCalledWith(1)
  })
})
