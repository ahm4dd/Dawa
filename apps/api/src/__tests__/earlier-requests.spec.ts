import { randomUUID } from 'node:crypto'

import { foundMedicines } from '@dawa/contracts'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { ParameterService } from '@/modules/administration/index.js'
import { PeopleService } from '@/modules/identity/index.js'

import { asAdministrator, Patient, refusal, sampleData } from './people.js'
import { bySystem, resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { EarlierSearch, Medicine } from '@dawa/contracts'

/** Not a medicine, so that no list will ever have it. */
const TYPED = 'Zorvaqil'
const NOTHING: readonly string[] = []

let server: TestServer
let insulin: Medicine
let metformin: Medicine
let one: Pharmacy
let two: Pharmacy

const firstOf = async (text: string): Promise<Medicine> => {
  const response = await fetch(`${server.url}/v1/medicines?text=${text}`, asAdministrator)
  const [first] = foundMedicines.parse(await response.json()).medicines
  if (!first) throw new Error(`No medicine for ${text}`)
  return first
}

beforeAll(async () => {
  server = await startServer()
  ;[one, two] = (await sampleData(server)).pharmacies
  insulin = await firstOf('insulin%20glargine')
  // One of the strengths that are sold under this brand.
  metformin = await firstOf('glucophage')
})
beforeEach(async () => {
  await resetDemo(server.url)
})
afterAll(async () => server.stop())

type Answer = Parameters<Pharmacy['answer']>[0]
interface Asked {
  readonly answer?: Answer
  /** The request stays open. */
  readonly stays?: boolean
}

/** A request of a new patient, which pharmacy one answers. Gives its reference. */
async function asked(
  wanted: string | readonly Medicine[],
  { answer, stays = false }: Asked = {},
): Promise<string> {
  const patient = new Patient(server)
  const id = typeof wanted === 'string' ? await patient.askTyped({ name: wanted }) : ''
  const requestId = id || (await patient.ask(wanted as readonly Medicine[]))
  if (answer) await one.answer(answer)
  if (!stays) await patient.close(requestId)
  const [request] = await patient.requests()
  return request?.reference ?? ''
}

const found = async (body: EarlierSearch, who = one): Promise<readonly string[]> =>
  (await who.search(body)).requests.map(({ reference }) => reference)

const rename = async (reference: string, next: string): Promise<unknown> =>
  bySystem(server, async () =>
    server.database.current.execute(
      sql`UPDATE discovery.request SET public_ref = ${next} WHERE public_ref = ${reference}`,
    ),
  )

/** As if it had been sent that many days ago. */
const makeOlder = async (reference: string, days: number): Promise<unknown> =>
  server.database.current.execute(sql`
    UPDATE discovery.broadcast SET created_at = created_at - make_interval(days => ${days})
    WHERE request_id = (SELECT id FROM discovery.request WHERE public_ref = ${reference})`)

/** That many closed requests for one medicine, a minute apart, the newest `from` minutes ago. */
const sentBefore = async (from: number, count: number): Promise<unknown> =>
  bySystem(server, async () =>
    server.database.current.execute(sql`
      WITH asked AS (
        INSERT INTO discovery.request
          (public_ref, patient_id, state, created_at, submitted_at, expires_at, param_version)
        SELECT 'R-' || translate(lpad((${from}::int + n)::text, 5, '0'), '0123456789', 'ABCDEFGHJK'),
          (SELECT account_id FROM identity.patient_profile LIMIT 1), 'DRAFT', at, NULL, NULL, 1
        FROM generate_series(0, ${count - 1}) n,
          LATERAL (SELECT now() - make_interval(mins => ${from}::int + n)) AS m(at)
        RETURNING id, created_at
      ), lines AS (
        INSERT INTO discovery.request_line (request_id, position, product_id, quantity)
        SELECT id, 1, ${insulin.id}, 1 FROM asked RETURNING request_id
      )
      INSERT INTO discovery.broadcast (request_id, pharmacy_id, created_at, answer_until)
      SELECT id, ${one.id}, created_at, created_at + interval '1 minute' FROM asked`),
  )

describe('FR-RSP-015 staff find closed requests', () => {
  it('by a medicine, also with a mistake, a brand or only a part, the newest first', async () => {
    const first = await asked([metformin])
    await asked([insulin])
    const last = await asked([insulin, metformin])
    expect(await found({ text: 'metformin' })).toEqual([last, first])
    expect(await found({ text: 'metfor' })).toEqual([last, first])
    expect(await found({ text: 'glucophage' })).toEqual([last, first])
    const similar = await one.search({ text: 'metfornin' })
    expect(similar.areSimilar).toBe(true)
    expect(similar.requests).toHaveLength(2)
    expect(await found({})).toHaveLength(3)
  })

  it('a right name that nobody has asked for does not lead to a similar one', async () => {
    await asked([metformin])
    expect(await one.search({ text: 'paracetamol' })).toMatchObject({
      requests: [],
      areSimilar: false,
    })
  })

  it('by a medicine that nobody can ask for any more', async () => {
    const reference = await asked([insulin])
    const change = async (status: string): Promise<unknown> =>
      bySystem(server, async () =>
        server.database.current.execute(
          sql`UPDATE catalogue.product SET status = ${status} WHERE id = ${insulin.id}`,
        ),
      )
    await change('hidden')
    try {
      expect(await found({ text: insulin.name.slice(0, 16) })).toEqual([reference])
    } finally {
      await change('active')
    }
  })

  it('by a typed name in every spelling, and by the medicine that was offered for it', async () => {
    const patient = new Patient(server)
    const id = await patient.askTyped({ name: `${TYPED} Forte`, strength: '20mg' })
    await one.choose(metformin)
    await patient.close(id)
    const reference = (await patient.requests())[0]?.reference
    expect(await found({ text: `forte ${TYPED.toUpperCase()} 20 mg` })).toEqual([reference])
    expect(await found({ text: 'metformin' })).toEqual([reference])
    // Another pharmacy has not offered it.
    expect(await found({ text: 'metformin' }, two)).toEqual([])
    expect(await found({ text: 'zorvaqil 50' })).toEqual([])
  })

  it('signs alone find nothing, and no error', async () => {
    await asked(TYPED)
    for (const text of ['%%', '__', '{}', '--', '\'"', '\\\\']) {
      expect([text, await found({ text })]).toEqual([text, []])
    }
  })

  it('by a whole reference, however it is written', async () => {
    const reference = await asked([insulin])
    const letters = reference.slice(2)
    for (const text of [
      reference,
      letters,
      letters.toLowerCase(),
      ` r-${letters} `,
      `R ${letters}`,
    ]) {
      const isWhole = !text.startsWith('R ')
      expect([text, await found({ text })]).toEqual([text, isWhole ? [reference] : []])
    }
    expect(await found({ text: letters.slice(0, 4) })).toEqual([])
  })

  it('FR-REQ-043 an unknown, open, old or foreign reference gives the same answer', async () => {
    // By chance, a reference can be close to the name of a medicine. None of these is.
    const [open, old, foreign] = ['R-QQQQ2', 'R-QQQQ3', 'R-QQQQ4'] as const
    await rename(await asked([insulin], { stays: true }), open)
    await rename(await asked([insulin]), old)
    await rename(await asked([insulin]), foreign)
    await makeOlder(old, 31)
    await server.database.current.execute(sql`
      DELETE FROM discovery.broadcast WHERE pharmacy_id = ${one.id}
        AND request_id = (SELECT id FROM discovery.request WHERE public_ref = ${foreign})`)
    const [unknown, ...others] = await Promise.all(
      ['R-QQQQ5', open, old, foreign].map(async (text) => one.search({ text })),
    )
    expect(unknown?.requests).toEqual([])
    expect(others).toEqual([unknown, unknown, unknown])
  })

  it('INV-03 says nothing about the patient, and FR-PHA-041 no number of them', async () => {
    await asked([insulin], { answer: 'available' })
    const answer = await one.search({})
    expect(Object.keys(answer).toSorted()).toEqual(['areSimilar', 'days', 'requests', 'typedDays'])
    expect(Object.keys(answer.requests[0] ?? {}).toSorted()).toEqual([
      'answerUntil',
      'askedAt',
      'closed',
      'id',
      'lines',
      'reference',
    ])
  })
})

describe('FR-RSP-015 the filter', () => {
  it('without a text it is about any medicine', async () => {
    const both = await asked([insulin, metformin], { answer: ['available', 'unavailable'] })
    const none = await asked([insulin], { answer: 'unavailable' })
    const silent = await asked([insulin])
    expect(await found({ answer: 'had' })).toEqual([both])
    expect(await found({ answer: 'had-not' })).toEqual([none])
    expect(await found({ answer: 'none' })).toEqual([silent])
  })

  it('with a text it is about the medicine that was found', async () => {
    const reference = await asked([insulin, metformin], { answer: ['available', 'unavailable'] })
    expect(await found({ text: 'metformin', answer: 'had' })).toEqual(NOTHING)
    expect(await found({ text: 'metformin', answer: 'had-not' })).toEqual([reference])
    expect(await found({ text: 'glargine', answer: 'had' })).toEqual([reference])
    // A reference means the whole request.
    expect(await found({ text: reference, answer: 'had' })).toEqual([reference])
  })

  it('a text that finds two medicines of a request: one that was there is enough', async () => {
    const [first, second] = (await sampleData(server)).medicines as [Medicine, Medicine]
    const reference = await asked([first, second], { answer: ['unavailable', 'available'] })
    expect(await found({ text: 'glargine', answer: 'had' })).toEqual([reference])
    expect(await found({ text: 'glargine', answer: 'had-not' })).toEqual(NOTHING)
  })

  it('never says "not found" of a name that is only hidden by the filter', async () => {
    // Written like metformin, so the medicine is found as a similar one.
    await asked([metformin], { answer: 'unavailable' })
    await asked('Metfornin', { answer: 'unavailable' })
    expect(await one.search({ text: 'Metfornin', answer: 'had' })).toMatchObject({
      requests: [],
      areSimilar: false,
    })
  })

  it('looks only at the answer that stands, and only at the own one', async () => {
    const patient = new Patient(server)
    const id = await patient.ask(insulin)
    await one.answer('available')
    await one.change('unavailable')
    await patient.close(id)
    expect(await found({ answer: 'had' })).toEqual(NOTHING)
    expect(await found({ answer: 'had-not' })).toHaveLength(1)
    expect(await found({ answer: 'none' }, two)).toHaveLength(1)
  })

  it('"we have it, but it is not in the list" counts as had', async () => {
    const reference = await asked(TYPED, { answer: 'unlisted' })
    expect(await found({ text: TYPED, answer: 'had' })).toEqual([reference])
  })
})

describe('FR-RSP-015 how far back', () => {
  it('P-71 thirty days, and a change counts at once', async () => {
    const [near, far] = [await asked([insulin]), await asked([insulin])]
    await makeOlder(near, 29)
    await makeOlder(far, 31)
    expect(await found({})).toEqual([near])
    const [administrator] = await server.app.get(PeopleService).administrators()
    const change = async (value: number) =>
      server.app
        .get(ParameterService)
        .change(administrator?.name ?? '', { id: 'P-71', value, reason: 'A test' }, { store: true })
    await change(40)
    try {
      expect(await one.search({})).toMatchObject({ days: 40, requests: [{}, {}] })
    } finally {
      await change(30)
    }
  })

  it('50 at a time, each once, and the next ones after the last', async () => {
    await new Patient(server).requests()
    await sentBefore(100, 120)
    const pages: (readonly string[])[] = []
    let before: string | undefined
    for (let page = 0; page < 3; page += 1) {
      const { requests } = await one.search({ text: 'glargine', ...(before && { before }) })
      pages.push(requests.map(({ id }) => id))
      before = requests.at(-1)?.id
    }
    expect(pages.map(({ length }) => length)).toEqual([50, 50, 20])
    expect(new Set(pages.flat())).toHaveLength(120)
    // Of another pharmacy, or of nobody.
    await asked([insulin])
    const [foreign] = (await two.search({})).requests
    expect(await found({ before: foreign?.id ?? '' })).toEqual([])
    expect(await found({ before: randomUUID() })).toEqual([])
  })

  it('leaves out none of several that were sent at the same moment', async () => {
    await new Patient(server).requests()
    await sentBefore(100, 60)
    await server.database.current.execute(
      sql`UPDATE discovery.broadcast SET created_at = date_trunc('day', now()) - interval '2 days'`,
    )
    const first = (await one.search({})).requests.map(({ id }) => id)
    const next = (await one.search({ before: first.at(-1) ?? '' })).requests.map(({ id }) => id)
    expect([first.length, next.length, new Set([...first, ...next]).size]).toEqual([50, 10, 60])
  })

  it('the board keeps every one that has just closed, and otherwise the five newest', async () => {
    await new Patient(server).requests()
    await sentBefore(100, 20)
    expect(await one.board()).toHaveLength(5)
    await sentBefore(10, 12)
    expect(await one.board()).toHaveLength(12)
  })
})

it('FR-PHA-036 another pharmacy cannot look, and the text has its limits', async () => {
  const path = `${one.path}/broadcasts/search`
  expect(await refusal(two.send(path, {}))).toEqual({ status: 403, code: 'forbidden' })
  for (const text of ['a', 'a'.repeat(61), '   ']) {
    expect((await one.send(path, { text })).status).toBe(400)
  }
})
