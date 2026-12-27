import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { asAdministrator } from './people.js'
import { startServer } from './server.js'

import type { TestServer } from './server.js'

const MOST_MS = 300
const TIMES = 5
const TEXTS = [
  'p',
  'pa',
  'panadol',
  'panadol extra',
  'glucofage',
  'metformin 500 mg',
  'ميتفورمين',
  'amoxicillin clavulanic',
  'tablet',
  'in',
  'sodium chloride',
  'xanax',
  'lipitr',
  'zzzzzz',
]

// The embedded database serves one person on a laptop, so its speed says nothing.
describe.runIf(process.env['TEST_DATABASE_URL'])('NFR-PERF-03 search', () => {
  let server: TestServer

  beforeAll(async () => {
    server = await startServer()
    const database = server.database.current
    // Each medicine four times more, with all its names.
    await database.execute(sql`
      WITH original AS (
        SELECT p.*, g, gen_random_uuid() AS copy
        FROM catalogue.product p, generate_series(1, 4) g
        WHERE NOT p.controlled AND p.status = 'active'
      ), copies AS (
        INSERT INTO catalogue.product
          (id, code, name, strength, route, official_form, form, source, controlled, status,
           family, title)
        SELECT copy, code || '-' || g, name || ' x' || g, strength, route, official_form, form,
          source, false, 'active', family || g, title
        FROM original RETURNING id
      )
      INSERT INTO catalogue.product_name (product_id, language, name, search_key, kind, checked)
      SELECT c.id, n.language, n.name, n.search_key, n.kind, n.checked
      FROM copies c JOIN original o ON o.copy = c.id
      JOIN catalogue.product_name n ON n.product_id = o.id`)
    await database.execute(sql`ANALYZE catalogue.product, catalogue.product_name`)
  }, 60_000)
  afterAll(async () => server.stop())

  /** The time in which 95% of the answers came. */
  async function time(paths: readonly string[]): Promise<number> {
    const times: number[] = []
    for (const path of Array.from({ length: TIMES }, () => paths).flat()) {
      const start = performance.now()
      const response = await fetch(`${server.url}/v1/medicines${path}`, asAdministrator)
      await response.text()
      expect(response.status).toBe(200)
      times.push(performance.now() - start)
    }
    return times.toSorted((a, b) => a - b)[Math.floor(times.length * 0.95)] ?? Infinity
  }
  const stored = async (query: ReturnType<typeof sql>): Promise<Record<string, unknown>[]> =>
    ((await server.database.current.execute(query)) as { rows: Record<string, unknown>[] }).rows

  it('answers 95% of all searches in 300 ms with 20,000 medicines', async () => {
    const [count] = await stored(sql`SELECT count(*)::int AS all FROM catalogue.product`)
    expect(count?.['all']).toBeGreaterThan(19_000)
    const paths = TEXTS.map((text) => `?${new URLSearchParams({ text })}`)
    expect(await time(paths)).toBeLessThan(MOST_MS)
  }, 60_000)

  it('opens 95% of the pages of a medicine in 300 ms', async () => {
    const largest = await stored(sql`
      SELECT min(id::text) AS id FROM catalogue.product
      WHERE NOT controlled AND status = 'active'
      GROUP BY family ORDER BY count(*) DESC LIMIT 10`)
    expect(await time(largest.map(({ id }) => `/${String(id)}`))).toBeLessThan(MOST_MS)
  }, 60_000)
})
