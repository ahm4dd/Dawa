import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { asAdministrator } from './people.js'
import { startServer } from './server.js'

import type { TestServer } from './server.js'

const MOST_MS = 300
const TIMES = 5
const TEXTS = [
  '',
  'p',
  'pa',
  'panadol',
  'panadol extra',
  'glucofage',
  'metformin 500 mg',
  'ميتفورمين',
  'amoxicillin clavulanic',
  'tablet',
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
          (id, code, name, strength, route, official_form, form, source, controlled, status)
        SELECT copy, code || '-' || g, name || ' x' || g, strength, route, official_form, form,
          source, false, 'active'
        FROM original RETURNING id
      )
      INSERT INTO catalogue.product_name (product_id, language, name, search_key, kind, checked)
      SELECT c.id, n.language, n.name, n.search_key, n.kind, n.checked
      FROM copies c JOIN original o ON o.copy = c.id
      JOIN catalogue.product_name n ON n.product_id = o.id`)
    await database.execute(sql`ANALYZE catalogue.product, catalogue.product_name`)
  }, 60_000)
  afterAll(async () => server.stop())

  it('answers 95% of all searches in 300 ms with 20,000 medicines', async () => {
    const times: number[] = []
    let total = 0
    for (const text of Array.from({ length: TIMES }, () => TEXTS).flat()) {
      const start = performance.now()
      const response = await fetch(
        `${server.url}/v1/medicines?${new URLSearchParams({ text })}`,
        asAdministrator,
      )
      const answer = (await response.json()) as { total: number }
      times.push(performance.now() - start)
      total = Math.max(total, answer.total)
    }
    expect(total).toBeGreaterThan(19_000)
    expect(times.toSorted((a, b) => a - b)[Math.floor(times.length * 0.95)]).toBeLessThan(MOST_MS)
  }, 60_000)
})
