import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { asAdministrator, Patient, sampleData } from './people.js'
import { startServer } from './server.js'

import type { Pharmacy } from './people.js'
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

  /** What came too late. Nothing if 95% of the answers came in time. */
  async function tooSlow(paths: readonly string[]): Promise<string[]> {
    const times: { readonly path: string; readonly ms: number }[] = []
    for (const path of Array.from({ length: TIMES }, () => paths).flat()) {
      const start = performance.now()
      const response = await fetch(`${server.url}/v1/medicines${path}`, asAdministrator)
      await response.text()
      expect(response.status).toBe(200)
      times.push({ path: decodeURIComponent(path), ms: Math.round(performance.now() - start) })
    }
    const late = times.filter(({ ms }) => ms >= MOST_MS).toSorted((a, b) => b.ms - a.ms)
    return late.length < times.length * 0.05 ? [] : late.map(({ path, ms }) => `${path}: ${ms} ms`)
  }
  const stored = async (query: ReturnType<typeof sql>): Promise<Record<string, unknown>[]> =>
    ((await server.database.current.execute(query)) as { rows: Record<string, unknown>[] }).rows

  it('answers 95% of all searches in 300 ms with 20,000 medicines', async () => {
    const [count] = await stored(sql`SELECT count(*)::int AS all FROM catalogue.product`)
    expect(count?.['all']).toBeGreaterThan(19_000)
    const paths = TEXTS.map((text) => `?${new URLSearchParams({ text })}`)
    expect(await tooSlow(paths)).toEqual([])
  }, 60_000)

  it('opens 95% of the pages of a medicine in 300 ms', async () => {
    const largest = await stored(sql`
      SELECT min(id::text) AS id FROM catalogue.product
      WHERE NOT controlled AND status = 'active'
      GROUP BY family ORDER BY count(*) DESC LIMIT 10`)
    expect(await tooSlow(largest.map(({ id }) => `/${String(id)}`))).toEqual([])
  }, 60_000)
})

/** NFR-PERF-04 */
const MOST_FOR_A_LIST_MS = 500
/** 30 days of the design load for a pharmacy that gets every request (NFR-CAP-01). */
const REQUESTS = 90_000

describe.runIf(process.env['TEST_DATABASE_URL'])('NFR-PERF-04 FR-RSP-015 closed requests', () => {
  let server: TestServer
  let pharmacy: Pharmacy

  beforeAll(async () => {
    server = await startServer()
    const sample = await sampleData(server)
    ;[pharmacy] = sample.pharmacies
    await new Patient(server).requests()
    await server.database.transaction(async () => {
      const database = server.database.current
      // Without triggers: they check one row after the other, and this is only about reading.
      await database.execute(sql`SET LOCAL session_replication_role = 'replica'`)
      await database.execute(sql`
        INSERT INTO discovery.request
          (public_ref, patient_id, state, created_at, submitted_at, expires_at, param_version)
        SELECT 'R-' || translate(upper(lpad(to_hex(n), 5, '0')), '01', 'XY'),
          (SELECT account_id FROM identity.patient_profile LIMIT 1), 'EXPIRED', at, at,
          at + interval '1 hour', 1
        FROM generate_series(1, ${REQUESTS}::int) n,
          LATERAL (SELECT now() - interval '2 hours' - n * interval '28 seconds') AS m(at)`)
      // Two medicines of the list, mostly the same few hundred, and sometimes a typed name.
      await database.execute(sql`
        WITH listed AS (
          SELECT id, row_number() OVER (ORDER BY id) AS place FROM catalogue.product
          WHERE NOT controlled AND status = 'active' LIMIT 400)
        INSERT INTO discovery.request_line (request_id, position, product_id, typed_name, quantity)
        SELECT r.id, p, CASE WHEN r.typed AND p = 2 THEN NULL ELSE l.id END,
          CASE WHEN r.typed AND p = 2 THEN 'Zorvaqil ' || r.n END, 1
        FROM (SELECT id, row_number() OVER (ORDER BY id) AS n, random() < 0.1 AS typed
          FROM discovery.request) r
        CROSS JOIN generate_series(1, 2) p
        JOIN listed l ON l.place = 1 + (r.n * 7 + p * 31) % 400`)
      await database.execute(sql`
        INSERT INTO discovery.broadcast (request_id, pharmacy_id, created_at, answer_until)
        SELECT id, ${pharmacy.id}, created_at, expires_at FROM discovery.request`)
      await database.execute(sql`
        INSERT INTO discovery.response
          (request_id, request_line_id, pharmacy_id, status, product_id, quantity, created_at)
        SELECT l.request_id, l.id, ${pharmacy.id},
          CASE WHEN l.position = 1 AND l.product_id IS NOT NULL THEN 'AVAILABLE' ELSE 'UNAVAILABLE' END,
          CASE WHEN l.position = 1 THEN l.product_id END, CASE WHEN l.position = 1 THEN 1 END, now()
        FROM discovery.request_line l JOIN discovery.request r ON r.id = l.request_id
        WHERE extract(epoch FROM r.created_at)::bigint % 3 > 0`)
    })
    await server.database.current.execute(
      sql`ANALYZE discovery.request, discovery.request_line, discovery.broadcast, discovery.response`,
    )
  }, 60_000)
  afterAll(async () => server.stop())

  it('is fast for a common, a rare and an unknown medicine, and for every answer', async () => {
    // None, a common and a rare medicine, many medicines, a typed name, nothing, and a reference.
    const texts = [undefined, 'sodium', 'a5', 'tablet', 'zorvaqil 4711', 'qqqqqqqq', 'R-QQQQQ']
    const searches = texts.flatMap((text) =>
      ([undefined, 'had', 'had-not', 'none'] as const).map((answer) => ({ text, answer })),
    )
    const late: string[] = []
    for (const search of searches) {
      const times: number[] = []
      for (let time = 0; time < 3; time += 1) {
        const start = performance.now()
        await pharmacy.search(search)
        times.push(performance.now() - start)
      }
      const middle = Math.round(times.toSorted((a, b) => a - b)[1] ?? 0)
      if (middle >= MOST_FOR_A_LIST_MS) late.push(`${JSON.stringify(search)}: ${middle} ms`)
    }
    expect(late).toEqual([])
  }, 60_000)
})
