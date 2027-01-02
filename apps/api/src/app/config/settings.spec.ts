import { describe, expect, it } from 'vitest'

import { readSettings } from './settings.js'

const PRODUCTION = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgres://database/dawa',
  PATIENT_ORIGIN: 'https://app.dawa.example',
  STAFF_ORIGIN: 'https://staff.dawa.example',
  ADMIN_ORIGIN: 'https://admin.dawa.example',
  PASSKEY_DOMAIN: 'dawa.example',
  TRUSTED_PROXIES: '1',
}

const has = (env: NodeJS.ProcessEnv): boolean => readSettings(env).samplePharmacies

describe('settings', () => {
  it('needs nothing on a laptop, and then has real sign-in', () => {
    const settings = readSettings({ DATABASE_URL: '' })
    expect(settings).toMatchObject({
      host: '0.0.0.0',
      port: 4000,
      databaseUrl: undefined,
      demo: false,
      production: false,
      passkeyDomain: 'localhost',
      trustedProxies: 0,
    })
    expect(settings.originOf('researcher')).toBe('http://localhost:4000')
  })

  it('keeps the data of the demo and real accounts in different folders', () => {
    expect(readSettings({}).dataDir).toMatch(/\/\.data\/accounts$/u)
    expect(readSettings({ DEMO: 'on' }).dataDir).toMatch(/\/\.data\/database$/u)
  })

  it('ADR-0020 keeps the keys for alerts beside the data, and sends none in production', () => {
    expect(readSettings({})).toMatchObject({ sendsAlerts: true, pushTestService: undefined })
    expect(readSettings({}).pushKeysFile).toMatch(/\/\.data\/push-keys\.json$/u)
    expect(readSettings({ DATA_DIR: 'memory' }).pushKeysFile).toBeUndefined()
    expect(readSettings(PRODUCTION)).toMatchObject({
      sendsAlerts: false,
      pushKeysFile: undefined,
    })
  })

  it('T-26 sends alerts to a stand-in only on this computer, and never in production', () => {
    const test = { PUSH_TEST_SERVICE: 'http://localhost:4177' }
    expect(readSettings(test).pushTestService).toBe(test.PUSH_TEST_SERVICE)
    expect(() => readSettings({ PUSH_TEST_SERVICE: 'http://10.0.0.1:80' })).toThrow('localhost')
    expect(() => readSettings({ ...PRODUCTION, ...test })).toThrow('PUSH_TEST_SERVICE')
  })

  it('can keep the data in memory, for tests', () => {
    expect(readSettings({ DATA_DIR: 'memory' }).dataDir).toBeUndefined()
    expect(readSettings({ DATA_DIR: '/tmp/x' }).dataDir).toBe('/tmp/x')
  })

  it('CR-39 hides the own numbers of a pharmacy, unless somebody switches them on', () => {
    expect(readSettings({}).showsOwnNumbers).toBe(false)
    expect(readSettings(PRODUCTION).showsOwnNumbers).toBe(false)
    expect(readSettings({ OWN_NUMBERS: 'on' }).showsOwnNumbers).toBe(true)
    expect(() => readSettings({ OWN_NUMBERS: 'yes' })).toThrow('OWN_NUMBERS')
  })

  it('puts invented pharmacies only where no real ones can be', () => {
    const DATABASE_URL = 'postgres://localhost/dawa'
    expect([has({}), has({ DEMO: 'on' }), has({ SAMPLE_PHARMACIES: 'off' })]).toEqual([
      true,
      true,
      false,
    ])
    // Also without NODE_ENV, for example for a command on the server.
    expect(has({ DATABASE_URL })).toBe(false)
    expect(has({ DATABASE_URL, SAMPLE_PHARMACIES: 'on' })).toBe(true)
    expect(has(PRODUCTION)).toBe(false)
  })

  it.each([
    ['PORT', { PORT: 'abc' }],
    ['DEMO', { DEMO: 'yes' }],
    ['must be an origin', { PATIENT_ORIGIN: 'https://app.dawa.example/path' }],
  ])('rejects a wrong %s', (message, env) => {
    expect(() => readSettings(env)).toThrow(message)
  })
})

describe('settings in production', () => {
  it('ADR-0009 gives each group of people its own address', () => {
    const settings = readSettings(PRODUCTION)
    expect(settings).toMatchObject({ production: true, demo: false, trustedProxies: 1 })
    expect(settings.originOf('patient')).toBe(PRODUCTION.PATIENT_ORIGIN)
    expect(settings.originOf('staff')).toBe(PRODUCTION.STAFF_ORIGIN)
    expect(settings.originOf('admin')).toBe(PRODUCTION.ADMIN_ORIGIN)
    expect(settings.originOf('researcher')).toBe(PRODUCTION.ADMIN_ORIGIN)
  })

  const nothing = { PATIENT_ORIGIN: undefined, STAFF_ORIGIN: undefined, ADMIN_ORIGIN: undefined }
  it.each([
    ['the demo', { DEMO: 'on' }, 'must not run in production'],
    ['invented pharmacies', { SAMPLE_PHARMACIES: 'on' }, 'SAMPLE_PHARMACIES'],
    ['no database server', { DATABASE_URL: '' }, 'DATABASE_URL'],
    ['no origins', nothing, 'Production needs PATIENT_ORIGIN'],
    ['only some origins', { ADMIN_ORIGIN: undefined }, 'together'],
    ['one origin for two groups', { ADMIN_ORIGIN: PRODUCTION.STAFF_ORIGIN }, 'different origins'],
    ['plain http', { STAFF_ORIGIN: 'http://staff.dawa.example' }, 'https'],
    ['no domain for the passkeys', { PASSKEY_DOMAIN: '' }, 'PASSKEY_DOMAIN'],
    ['a foreign domain', { ADMIN_ORIGIN: 'https://notdawa.example' }, 'does not belong'],
    ['unknown proxies', { TRUSTED_PROXIES: undefined }, 'TRUSTED_PROXIES'],
  ])('does not start with %s', (_name, change, message) => {
    expect(() => readSettings({ ...PRODUCTION, ...change })).toThrow(message)
  })
})
