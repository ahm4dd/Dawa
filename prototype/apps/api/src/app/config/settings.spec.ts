import { describe, expect, it } from 'vitest'

import { readSettings } from './settings.js'

describe('settings', () => {
  it('refuses to run in production, because the prototype has no sign-in', () => {
    expect(() => readSettings({ NODE_ENV: 'production' })).toThrow('must not run in production')
  })

  it('listens on the local network and uses the embedded database by default', () => {
    const settings = readSettings({ DATABASE_URL: '' })
    expect(settings).toMatchObject({ host: '0.0.0.0', port: 4000, databaseUrl: undefined })
    expect(settings.dataDir).toMatch(/prototype\/\.data\/database$/u)
  })

  it('can keep the data in memory, for tests', () => {
    expect(readSettings({ DATA_DIR: 'memory' }).dataDir).toBeUndefined()
    expect(readSettings({ DATA_DIR: '/tmp/x' }).dataDir).toBe('/tmp/x')
  })

  it('rejects a port that is not a number', () => {
    expect(() => readSettings({ PORT: 'abc' })).toThrow('PORT')
  })
})
