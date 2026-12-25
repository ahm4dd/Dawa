import { fileURLToPath } from 'node:url'

import { z } from 'zod'

const environment = z.object({
  NODE_ENV: z.string().default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().min(0).max(65_535).default(4000),
  /** `memory` forgets everything when the server stops. The browser tests use it. */
  DATA_DIR: z.string().optional(),
  DATABASE_URL: z
    .string()
    .optional()
    .transform((url) => url || undefined),
})

export class Settings {
  readonly host: string
  readonly port: number
  readonly databaseUrl: string | undefined
  readonly dataDir: string | undefined
  readonly webRoot: string

  constructor(values: Omit<Settings, 'webRoot'> & { webRoot?: string }) {
    this.host = values.host
    this.port = values.port
    this.databaseUrl = values.databaseUrl
    this.dataDir = values.dataDir
    this.webRoot = values.webRoot ?? inPrototype('apps/web/dist')
  }
}

const inPrototype = (path: string): string =>
  fileURLToPath(new URL(`../../../../../${path}`, import.meta.url))

export function readSettings(env: NodeJS.ProcessEnv): Settings {
  const { NODE_ENV, HOST, PORT, DATA_DIR, DATABASE_URL } = environment.parse(env)
  if (NODE_ENV === 'production') {
    throw new Error(
      'The prototype has no sign-in: anyone can choose any role. It must not run in production (ADR-0023).',
    )
  }
  return new Settings({
    host: HOST,
    port: PORT,
    databaseUrl: DATABASE_URL,
    dataDir: DATA_DIR === 'memory' ? undefined : (DATA_DIR ?? inPrototype('.data/database')),
  })
}
