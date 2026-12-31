import { AsyncLocalStorage } from 'node:async_hooks'
import { mkdir } from 'node:fs/promises'
import { setTimeout } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

import * as schema from './schema/index.ts'

import type { PGlite } from '@electric-sql/pglite'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'

const newestMigrations = fileURLToPath(new URL('../migrations', import.meta.url))

export type Executor = PgDatabase<PgQueryResultHKT, typeof schema>
/** What to do with a NOTIFY, for each channel. */
export type Handlers = Readonly<Record<string, (payload: string) => void>>
export type StopListening = () => Promise<void>

export interface DatabaseOptions {
  /** A PostgreSQL server. Without it, the embedded database is used. */
  readonly url?: string | undefined
  /** Folder of the embedded database. Without it, data live in memory only. */
  readonly dataDir?: string | undefined
  /** Another folder of migrations. Only the test of an upgrade uses it. */
  readonly migrationsFolder?: string | undefined
  /** Runs first in every transaction, for example to say who acts. */
  readonly onBegin?: ((transaction: Executor) => Promise<void>) | undefined
  /** A transaction was undone and runs again. `40P01`, a deadlock, means a mistake in the lock order. */
  readonly onRetry?: ((code: string) => void) | undefined
}

const RETRIES = 3
/** `serialization_failure` and `deadlock_detected`. */
const BAD_MOMENTS = new Set<unknown>(['40001', '40P01'])

/** Drizzle wraps the error of a query, but not one that comes at the end of a transaction. */
function badMoment(error: unknown): string | undefined {
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error
  if (!(cause instanceof Error) || !('code' in cause)) return undefined
  return BAD_MOMENTS.has(cause.code) ? String(cause.code) : undefined
}

/** For a package that brings its own SQL and its own transactions, such as the one for jobs. */
export type Source = { readonly embedded: PGlite } | { readonly url: string }

/** What differs between the two databases. */
interface Connection {
  readonly kind: 'embedded' | 'postgresql'
  readonly root: Executor
  readonly source: Source
  readonly listen: (handlers: Handlers) => Promise<StopListening>
  readonly close: () => Promise<void>
}

/** One database, whether it is embedded or a PostgreSQL server (ADR-0023). */
export class Database {
  readonly kind: Connection['kind']
  readonly #connection: Connection
  readonly #active = new AsyncLocalStorage<Executor>()

  readonly #onBegin: DatabaseOptions['onBegin']
  readonly #onRetry: DatabaseOptions['onRetry']

  constructor(
    connection: Connection,
    { onBegin, onRetry }: Pick<DatabaseOptions, 'onBegin' | 'onRetry'> = {},
  ) {
    this.kind = connection.kind
    this.#connection = connection
    this.#onBegin = onBegin
    this.#onRetry = onRetry
  }

  get source(): Source {
    return this.#connection.source
  }

  /** The transaction this code runs in, or the plain connection outside one. */
  get current(): Executor {
    return this.#active.getStore() ?? this.#connection.root
  }

  /** For what only makes sense with a lock or with the rest of a change. Refuses to run without. */
  get inTransaction(): Executor {
    const transaction = this.#active.getStore()
    if (!transaction) throw new Error('This must run inside a transaction')
    return transaction
  }

  /**
   * Runs `work` in one transaction. A nested call joins the outer transaction. If the database says
   * that only the moment was wrong, everything is undone and `work` runs again (SAD §10.5), so it
   * must not change anything outside the database.
   */
  async transaction<T>(work: () => Promise<T>): Promise<T> {
    if (this.#active.getStore()) return work()
    for (let retry = 1; ; retry += 1) {
      try {
        return await this.#connection.root.transaction(
          async (tx) => {
            await this.#onBegin?.(tx)
            return this.#active.run(tx, work)
          },
          // A query after a lock must see what was committed while it waited (SAD §10.5).
          { isolationLevel: 'read committed' },
        )
      } catch (error) {
        const code = badMoment(error)
        if (retry > RETRIES || !code) throw error
        this.#onRetry?.(code)
        // Not at the same moment again.
        await setTimeout(Math.random() * 20 * retry)
      }
    }
  }

  /**
   * Calls the handler of a channel for every NOTIFY on it, after the sender has committed. All
   * channels of one call share a connection, so news on one shows that the others still work.
   */
  async listen(handlers: Handlers): Promise<StopListening> {
    return this.#connection.listen(handlers)
  }

  async close(): Promise<void> {
    await this.#connection.close()
  }
}

/** Opens the database and brings it to the newest migration. */
export async function openDatabase({
  url,
  dataDir,
  migrationsFolder = newestMigrations,
  onBegin,
  onRetry,
}: DatabaseOptions = {}): Promise<Database> {
  return new Database(
    url
      ? await connectToServer(url, migrationsFolder)
      : await openEmbedded(dataDir, migrationsFolder),
    { onBegin, onRetry },
  )
}

async function openEmbedded(
  dataDir: string | undefined,
  migrationsFolder: string,
): Promise<Connection> {
  const [{ PGlite }, { pg_trgm: trigrams }, { pgcrypto }, { drizzle }, { migrate }] =
    await Promise.all([
      import('@electric-sql/pglite'),
      import('@electric-sql/pglite/contrib/pg_trgm'),
      import('@electric-sql/pglite/contrib/pgcrypto'),
      import('drizzle-orm/pglite'),
      import('drizzle-orm/pglite/migrator'),
    ])
  if (dataDir) await mkdir(dataDir, { recursive: true })
  const client = await PGlite.create(dataDir ?? 'memory://', {
    extensions: { pg_trgm: trigrams, pgcrypto },
  })
  const root = drizzle(client, { schema, casing: 'snake_case' })
  await migrate(root, { migrationsFolder })
  return {
    kind: 'embedded',
    root,
    source: { embedded: client },
    async listen(handlers) {
      const stops = await Promise.all(
        Object.entries(handlers).map(async ([channel, handler]) => client.listen(channel, handler)),
      )
      return async () => {
        await Promise.all(stops.map(async (stop) => stop()))
      }
    },
    close: async () => client.close(),
  }
}

async function connectToServer(url: string, migrationsFolder: string): Promise<Connection> {
  const [{ default: pg }, { drizzle }, { migrate }] = await Promise.all([
    import('pg'),
    import('drizzle-orm/node-postgres'),
    import('drizzle-orm/node-postgres/migrator'),
  ])
  const pool = new pg.Pool({ connectionString: url, max: 10 })
  // The server may close an idle connection; the pool then opens a new one.
  pool.on('error', () => {})
  const root = drizzle(pool, { schema, casing: 'snake_case' })
  await migrate(root, { migrationsFolder })
  return {
    kind: 'postgresql',
    root,
    source: { url },
    async listen(handlers) {
      const client = new pg.Client({ connectionString: url })
      await client.connect()
      client.on('notification', (message) => {
        handlers[message.channel]?.(message.payload ?? '')
      })
      // Without this connection nobody gets live updates: stop loudly, do not go quiet.
      client.on('error', (error) => {
        throw error
      })
      for (const channel of Object.keys(handlers)) {
        await client.query(`LISTEN ${client.escapeIdentifier(channel)}`)
      }
      return async () => client.end()
    },
    close: async () => pool.end(),
  }
}
