import { fileURLToPath } from 'node:url'

import { z } from 'zod'

import type { AccountKind } from '@/shared-kernel/actor.js'

const optional = z
  .string()
  .optional()
  .transform((value) => value || undefined)
const origin = z.url({ protocol: /^https?$/u }).refine((url) => new URL(url).origin === url, {
  error: 'must be an origin such as https://app.example.com',
})

const environment = z.object({
  NODE_ENV: z.string().default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().min(0).max(65_535).default(4000),
  /** `memory` forgets everything when the server stops. The browser tests use it. */
  DATA_DIR: optional,
  DATABASE_URL: optional,
  /** Anyone can be anyone. Only for invented data. */
  DEMO: z.enum(['on', 'off']).default('off'),
  /** Three invented pharmacies. A PostgreSQL server may have real ones, so it needs a clear yes. */
  SAMPLE_PHARMACIES: z.enum(['on', 'off']).optional(),
  PATIENT_ORIGIN: origin.optional(),
  STAFF_ORIGIN: origin.optional(),
  ADMIN_ORIGIN: origin.optional(),
  /** The domain that passkeys belong to. It must never change: every passkey would stop working. */
  PASSKEY_DOMAIN: optional,
  /** How many proxies stand before the server. Without it, everybody has the proxy's address. */
  TRUSTED_PROXIES: z.coerce.number().int().min(0).max(5).optional(),
  /** Takes the place of the push services of the browsers, for the tests. */
  PUSH_TEST_SERVICE: origin
    .refine((url) => new URL(url).hostname === 'localhost', { error: 'must be on localhost' })
    .optional(),
  /** Pharmacies see their own numbers. Not before the study is over (SRS CR-39). */
  OWN_NUMBERS: z.enum(['on', 'off']).default('off'),
  /** `info` also writes a line for each answered request. */
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).optional(),
})

/** Each group of people has its own address, so that their cookies never meet (ADR-0009). */
export interface Origins {
  readonly patient: string
  readonly staff: string
  readonly admin: string
}

export class Settings {
  readonly host: string
  readonly port: number
  readonly databaseUrl: string | undefined
  readonly dataDir: string | undefined
  readonly webRoot: string
  readonly demo: boolean
  readonly production: boolean
  readonly samplePharmacies: boolean
  readonly origins: Origins
  readonly passkeyDomain: string
  readonly trustedProxies: number
  /**
   * Alerts on locked phones. Not in production before the addresses of the devices are encrypted
   * (SRS §9.2, issue 44).
   */
  readonly sendsAlerts: boolean
  /** Where the keys for the push services stay. Without it, they end with the server. */
  readonly pushKeysFile: string | undefined
  readonly pushTestService: string | undefined
  /** Pharmacies see their own numbers (CR-39). Administrators always do. */
  readonly showsOwnNumbers: boolean
  /** Not in a command for the terminal: it ends when it is done, also in the middle of a job. */
  readonly doesJobs: boolean
  readonly logLevel: 'debug' | 'info' | 'warn' | 'error'
  /** Where the log goes. Without it, to the standard output. */
  readonly logTo: { write: (line: string) => void } | undefined

  constructor(
    values: Pick<Settings, 'host' | 'port' | 'databaseUrl' | 'dataDir'> &
      Partial<Omit<Settings, 'originOf' | 'sendsAlerts'>>,
  ) {
    const local = `http://localhost:${values.port}`
    this.host = values.host
    this.port = values.port
    this.databaseUrl = values.databaseUrl
    this.dataDir = values.dataDir
    this.webRoot = values.webRoot ?? inProject('apps/web/dist')
    this.demo = values.demo ?? false
    this.production = values.production ?? false
    this.samplePharmacies = values.samplePharmacies ?? this.demo
    this.origins = values.origins ?? { patient: local, staff: local, admin: local }
    this.passkeyDomain = values.passkeyDomain ?? 'localhost'
    this.trustedProxies = values.trustedProxies ?? 0
    this.sendsAlerts = !this.production
    this.pushKeysFile = values.pushKeysFile
    this.pushTestService = values.pushTestService
    this.showsOwnNumbers = values.showsOwnNumbers ?? false
    this.doesJobs = values.doesJobs ?? true
    this.logLevel = values.logLevel ?? (this.production ? 'info' : 'warn')
    this.logTo = values.logTo
  }

  originOf(kind: AccountKind): string {
    return kind === 'researcher' ? this.origins.admin : this.origins[kind]
  }
}

const inProject = (path: string): string =>
  fileURLToPath(new URL(`../../../../../${path}`, import.meta.url))

export function readSettings(env: NodeJS.ProcessEnv): Settings {
  const read = environment.parse(env)
  const { PATIENT_ORIGIN, STAFF_ORIGIN, ADMIN_ORIGIN, PASSKEY_DOMAIN } = read
  const demo = read.DEMO === 'on'
  const production = read.NODE_ENV === 'production'
  const given = [PATIENT_ORIGIN, STAFF_ORIGIN, ADMIN_ORIGIN]
  const origins =
    PATIENT_ORIGIN && STAFF_ORIGIN && ADMIN_ORIGIN
      ? { patient: PATIENT_ORIGIN, staff: STAFF_ORIGIN, admin: ADMIN_ORIGIN }
      : undefined
  if (!origins && given.some(Boolean)) {
    throw new Error('Set PATIENT_ORIGIN, STAFF_ORIGIN and ADMIN_ORIGIN together.')
  }
  if (origins && !PASSKEY_DOMAIN) throw new Error('Set PASSKEY_DOMAIN together with the origins.')
  if (origins && PASSKEY_DOMAIN) {
    for (const url of Object.values(origins)) assertBelongsTo(url, PASSKEY_DOMAIN)
  }
  if (production) {
    if (demo) throw new Error('The demo has no sign-in. It must not run in production.')
    if (read.PUSH_TEST_SERVICE) {
      throw new Error('Alerts must not go to a test in production: PUSH_TEST_SERVICE.')
    }
    if (read.SAMPLE_PHARMACIES === 'on') {
      throw new Error('Invented pharmacies must not be in production: SAMPLE_PHARMACIES.')
    }
    if (!read.DATABASE_URL) throw new Error('Production needs a PostgreSQL server: DATABASE_URL.')
    if (!origins) throw new Error('Production needs PATIENT_ORIGIN, STAFF_ORIGIN and ADMIN_ORIGIN.')
    if (new Set(Object.values(origins)).size < 3) {
      throw new Error('Patients, staff and administrators need different origins (ADR-0009).')
    }
    if (Object.values(origins).some((url) => !url.startsWith('https://'))) {
      throw new Error('Production needs https origins (NFR-SEC-02).')
    }
    if (read.TRUSTED_PROXIES === undefined) {
      throw new Error('Say how many proxies stand before the server: TRUSTED_PROXIES.')
    }
  }
  return new Settings({
    host: read.HOST,
    port: read.PORT,
    databaseUrl: read.DATABASE_URL,
    // Two folders, because demo accounts and real accounts never share a database.
    dataDir:
      read.DATA_DIR === 'memory'
        ? undefined
        : (read.DATA_DIR ?? inProject(demo ? '.data/database' : '.data/accounts')),
    demo,
    production,
    showsOwnNumbers: read.OWN_NUMBERS === 'on',
    samplePharmacies:
      demo ||
      (!production && (read.SAMPLE_PHARMACIES ?? (read.DATABASE_URL ? 'off' : 'on')) === 'on'),
    ...(origins && PASSKEY_DOMAIN && { origins, passkeyDomain: PASSKEY_DOMAIN }),
    // A database somewhere else, or only in memory, belongs to a test.
    ...(!production &&
      read.DATA_DIR === undefined && { pushKeysFile: inProject('.data/push-keys.json') }),
    ...(read.PUSH_TEST_SERVICE && { pushTestService: read.PUSH_TEST_SERVICE }),
    ...(read.LOG_LEVEL && { logLevel: read.LOG_LEVEL }),
    ...(read.TRUSTED_PROXIES !== undefined && { trustedProxies: read.TRUSTED_PROXIES }),
  })
}

function assertBelongsTo(url: string, domain: string): void {
  const { hostname } = new URL(url)
  if (hostname !== domain && !hostname.endsWith(`.${domain}`)) {
    throw new Error(`${url} does not belong to PASSKEY_DOMAIN ${domain}.`)
  }
}
