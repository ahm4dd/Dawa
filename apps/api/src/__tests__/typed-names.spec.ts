import { randomUUID } from 'node:crypto'

import { problem } from '@dawa/contracts'
import { request, requestLine } from '@dawa/database/discovery'
import { eq, sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { simplify } from '@/modules/catalogue/domain/policies/search.js'
import { ForgetTypedNamesHandler } from '@/modules/discovery/application/commands/forget-typed-names.handler.js'

import { asking, memberOf, Patient, refusal, sampleData } from './people.js'
import { bySystem, resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'

/** Not a medicine, so that no list will ever have it. */
const NAME = 'Zorvaqil'
const CONTROLLED = { status: 400, code: 'name-controlled' }
const NOT_A_NAME = { status: 400, code: 'name-not-a-medicine' }
const NOT_OFFERED = { status: 409, code: 'not-offered' }
const CHANGED = { status: 409, code: 'offer-changed' }

let server: TestServer
let medicine: Medicine
let other: Medicine
let one: Pharmacy
let two: Pharmacy
let patient: Patient

beforeAll(async () => {
  server = await startServer()
  const { medicines, pharmacies } = await sampleData(server)
  ;[medicine, other] = medicines as [Medicine, Medicine]
  ;[one, two] = pharmacies
})
beforeEach(async () => {
  await resetDemo(server.url)
  patient = new Patient(server)
  // Whoever has not asked for anything yet is not known to the database.
  await patient.requests()
})
afterAll(async () => server.stop())

const rowsOf = async <T>(query: ReturnType<typeof sql>): Promise<T[]> =>
  ((await server.database.current.execute(query)) as unknown as { rows: T[] }).rows

/** The words of the database when it refuses, or undefined. */
async function refused(work: Promise<unknown>): Promise<string | undefined> {
  try {
    await work
    return undefined
  } catch (error) {
    const { cause, message } = error as Error
    return cause instanceof Error ? cause.message : message
  }
}

/** A line in a draft of this patient, around the application. Nothing stays. */
const store = async (columns: string, values: ReturnType<typeof sql>): Promise<unknown> =>
  bySystem(server, async () => {
    const [draft] = await rowsOf<{ id: string }>(sql`
      INSERT INTO discovery.request (patient_id, public_ref, param_version)
      VALUES (${patient.id}, ${`R-${randomUUID()
        .slice(0, 5)
        .toUpperCase()
        .replaceAll(/[01ILO]/gu, 'A')}`}, 1) RETURNING id`)
    return server.database.current.execute(sql`
      INSERT INTO discovery.request_line (request_id, position, quantity, ${sql.raw(columns)})
      VALUES (${draft?.id}, 1, 1, ${values})`)
  })

/** Sets the request back by so many days. */
const age = async (requestId: string, days: number): Promise<unknown> =>
  server.database.current.execute(sql`
    UPDATE discovery.request SET created_at = created_at - make_interval(days => ${days})
    WHERE id = ${requestId}`)

/** As the database compares: letters and digits apart. */
const inWords = (text: string): string =>
  simplify(text)
    // Greek letters stand only in the scientific names of the list.
    .replaceAll(/\p{Script=Greek}/gu, ' ')
    .replaceAll(/(\d)(?=\D)|(\D)(?=\d)/gu, '$& ')
    .replaceAll(/[^\p{L}\d]+/gu, ' ')
    .trim()

/** An answer of the server without what is different each time. */
const withoutNumbers = (text: string): unknown =>
  JSON.parse(text.replaceAll(/[\da-f-]{36}|R-\w{5}|\d{4}-[\d\-T:.]+Z/gu, 'x'))

/** An answer of the first pharmacy, around the application. */
const addAnswer = async (requestId: string, status: string, product?: string, packs?: number) =>
  refused(
    bySystem(server, async () =>
      server.database.current.execute(sql`
        INSERT INTO discovery.response
          (request_id, request_line_id, pharmacy_id, status, product_id, quantity, answered_by)
        SELECT l.request_id, l.id, ${one.id}, ${status}, ${product ?? null}::uuid,
          ${packs ?? null}::int, ${memberOf(one)}
        FROM discovery.request_line l WHERE l.request_id = ${requestId}`),
    ),
  )

/** Puts another medicine into what is reserved, around the application. */
const changeReserved = async (product: ReturnType<typeof sql>) =>
  refused(
    bySystem(server, async () =>
      server.database.current.execute(sql`
        WITH gone AS (DELETE FROM reservation.reservation_line RETURNING *)
        INSERT INTO reservation.reservation_line
          (reservation_id, request_id, request_line_id, response_id, product_id, quantity)
        SELECT reservation_id, request_id, request_line_id, response_id, ${product}, quantity
        FROM gone`),
    ),
  )

const textsOf = async (requestId: string) =>
  server.database.current
    .select({ name: requestLine.typedName, deleted: requestLine.typedDeletedAt })
    .from(requestLine)
    .where(eq(requestLine.requestId, requestId))

const forget = async (): Promise<void> => server.app.get(ForgetTypedNamesHandler).execute()

describe('typing a name', () => {
  it('FR-REQ-017 pharmacies see it as typed, and never as a medicine of the list', async () => {
    await patient.askTyped({ name: NAME, strength: '20 mg', form: 'tablet' }, 3)
    const line = {
      medicine: null,
      typed: { name: NAME, strength: '20 mg', form: 'tablet' },
      packs: 3,
    }
    expect(await patient.requests()).toMatchObject([{ lines: [line] }])
    expect(await one.board()).toMatchObject([{ lines: [{ ...line, answer: null, offered: null }] }])
  })

  it('FR-REQ-002 stands beside a medicine of the list in one request', async () => {
    const { lines } = asking(medicine)
    const typed = { name: NAME, strength: '', form: null }
    const response = await patient.send('/v1/requests', {
      lines: [...lines, { typed, packs: 1 }],
    })
    expect(response.status).toBe(201)
    expect(await one.board()).toMatchObject([
      {
        lines: [
          { medicine, typed: null },
          { medicine: null, typed: { name: NAME, strength: null } },
        ],
      },
    ])
  })

  it('FR-REQ-002 the database wants exactly one of product, typed name and deleted text', async () => {
    expect(await refused(store('product_id', sql`NULL`))).toContain('INV-25')
    const both = store('product_id, typed_name', sql`${medicine.id}, ${NAME}`)
    expect(await refused(both)).toContain('request_line_names_one')
    const deleted = store('typed_deleted_at', sql`now()`)
    expect(await refused(deleted)).toContain('INV-25')
    expect(await refused(store('typed_name', sql`${NAME}`))).toBeUndefined()
  })

  it('FR-REQ-017 offers the medicine of the list if the name is one', async () => {
    const refusals = [medicine.name, medicine.name.toUpperCase()].map(async (name) =>
      refusal(patient.tryToAskTyped({ name })),
    )
    for (const each of await Promise.all(refusals)) {
      expect(each).toEqual({ status: 409, code: 'name-listed' })
    }
  })

  it('FR-REQ-017 says which line is meant, and never the name', async () => {
    const lines = ['Zorvaqil', medicine.name].map((name) => ({
      typed: { name, strength: null, form: null },
      packs: 1,
    }))
    const answer = await (await patient.send('/v1/requests', { lines })).text()
    expect(problem.parse(JSON.parse(answer))).toMatchObject({ code: 'name-listed', line: 1 })
    expect(answer).not.toContain(medicine.name)
  })

  it('FR-REQ-003 the same name twice is refused, however it is written', async () => {
    const lines = ['Zorva-Qil كبير', 'zorva qil کبیر'].map((name) => ({
      typed: { name, strength: null, form: null },
      packs: 1,
    }))
    expect(await refusal(patient.send('/v1/requests', { lines }))).toEqual({
      status: 400,
      code: 'medicine-twice',
    })
  })

  it('P-68 not more than two in a day, also not at the same moment', async () => {
    await patient.close(await patient.askTyped({ name: 'Zorvn' }))
    const tries = await Promise.all(
      ['Zorva', 'Zorvb', 'Zorvc', 'Zorvd'].map(async (name) => patient.tryToAskTyped({ name })),
    )
    expect(tries.map(({ status }) => status).toSorted()).toEqual([201, 429, 429, 429])
    const [newest, old] = await patient.requests()
    // Only the names are counted here, and not the open requests.
    await patient.close(newest?.id ?? '')
    await age(old?.id ?? '', 2)
    await patient.askTyped({ name: NAME })
    // Another patient has a count of their own, and a listed medicine does not count.
    await new Patient(server).askTyped({ name: NAME })
    await patient.ask(medicine)
  })
})

describe('INV-09 a controlled medicine does not get in by another way of writing its name', () => {
  const HIDDEN = [
    ['name', 'Xanax'],
    ['name', 'my xanax please'],
    ['name', 'xanax1mg'],
    ['name', 'x a n a x'],
    ['name', 'x.a.n.a.x'],
    ['name', 'xan ax tablet'],
    ['name', 'ＸＡＮＡＸ'],
    ['name', 'Xánax'],
    ['name', 'tram4d0l'],
    ['name', 'm0rph1ne'],
    ['name', 'ترامادول'],
    ['name', 'الترامادول'],
    ['name', 'ترامادۆڵ'],
    ['name', 'تـرامـادول'],
    ['name', 'تَرامادُول'],
    // With something glued to it. In Arabic and Kurdish that is ordinary grammar.
    ['name', 'tramadolhcl'],
    ['name', 'xanaxtab'],
    ['name', 'Xanaxx'],
    ['name', 'morphinesulfate'],
    ['name', 'diazepamum'],
    ['name', 'والترامادول'],
    ['name', 'بالترامادول'],
    ['name', 'للترامادول'],
    ['name', 'ولترامادول'],
    ['name', 'وبترامادول'],
    ['name', 'وبالترامادول'],
    ['name', 'فبالترامادول'],
    ['name', 'ترامادۆڵەکە'],
    ['name', 'زاناکسەکە'],
    ['name', 'ڤالیۆمەکە'],
    ['strength', 'xanax 1 mg'],
    ['form', 'tramadol'],
  ] as const

  it.each(HIDDEN)('FR-REQ-017 in the %s: %s', async (field, text) => {
    const typed = { name: NAME, [field]: text }
    expect(await refusal(patient.tryToAskTyped(typed))).toEqual(CONTROLLED)
    const around =
      field === 'name'
        ? store('typed_name', sql`${text}`)
        : store(`typed_name, typed_${field}`, sql`${NAME}, ${text}`)
    expect(await refused(around)).toContain('INV-09 typed name')
  })

  it('FR-REQ-017 half of it in the name and half in the strength', async () => {
    const typed = { name: 'Tab xan', strength: 'ax 1 mg' }
    expect(await refusal(patient.tryToAskTyped(typed))).toEqual(CONTROLLED)
  })

  it('H-11 vitamins and other names with an ordinary word pass', async () => {
    const names = ['فيتامين سي', 'فيتامين د 1000', 'ڤیتامین دی ٣', 'Vitamin C forte plus']
    for (const name of names) {
      expect([name, (await new Patient(server).tryToAskTyped({ name })).status]).toEqual([
        name,
        201,
      ])
    }
  })

  it('FR-REQ-017 with letters that only look the same', async () => {
    // Cyrillic Х, Greek Α, and two letters of Urdu and Uyghur.
    for (const name of ['Хanax', 'Xαnax', 'دیازېپام', 'ترامادۋل']) {
      expect((await patient.tryToAskTyped({ name })).status).toBe(400)
      expect(await refused(store('typed_name', sql`${name}`))).toContain('FR-REQ-017')
    }
  })

  it('FR-REQ-017 changed later in a draft', async () => {
    const change = bySystem(server, async () => {
      const [draft] = await rowsOf<{ id: string }>(sql`
        INSERT INTO discovery.request (patient_id, public_ref, param_version)
        VALUES (${patient.id}, 'R-AAAAA', 1) RETURNING id`)
      await server.database.current.execute(sql`
        INSERT INTO discovery.request_line (request_id, position, quantity, typed_name)
        VALUES (${draft?.id}, 1, 1, ${NAME})`)
      await server.database.current.execute(sql`
        UPDATE discovery.request_line SET typed_name = 'Xanax' WHERE request_id = ${draft?.id}`)
    })
    expect(await refused(change)).toContain('INV-09 typed name')
  })

  it('FR-REQ-017 every blocked name is found, and no name of the list is', async () => {
    const missed = await rowsOf(sql`
      SELECT search_key FROM catalogue.controlled_name
      WHERE NOT catalogue.names_controlled(search_key)`)
    expect(missed).toEqual([])
    const wrong = await rowsOf(sql`
      SELECT DISTINCT n.name FROM catalogue.product_name n
      JOIN catalogue.product p ON p.id = n.product_id
      WHERE NOT p.controlled AND catalogue.names_controlled(n.name)`)
    expect(wrong).toEqual([])
  }, 60_000)

  it('FR-CAT-010 the database and the search write a name in the same way', async () => {
    const names = await rowsOf<{ name: string; same: string }>(sql`
      SELECT DISTINCT n.name, catalogue.comparable(n.name) AS same FROM catalogue.product_name n`)
    expect(names.length).toBeGreaterThan(1000)
    expect(names.filter(({ name, same }) => inWords(name) !== same)).toEqual([])
  })

  it('H-11 a name that is nearly one is refused with its own text', async () => {
    for (const name of ['zanax', 'sleep tablet xanaks', 'tramadlo', 'زانكس']) {
      expect(await refusal(patient.tryToAskTyped({ name }))).toEqual({
        status: 400,
        code: 'name-nearly-controlled',
      })
    }
    // The beginning of "sodium oxybate" is a part of many honest names.
    await patient.askTyped({ name: `${NAME} sodium` })
  })
})

describe('INV-03 a typed name is no way to reach a person', () => {
  const PERSONAL = [
    { name: 'call 0770 123 4567' },
    { name: 'Zorva ٠٧٧٠١٢٣٤٥٦٧' },
    { name: 'Zorva 0770a123b4567' },
    { name: NAME, strength: '0770.123.4567' },
    { name: NAME, strength: '0770/123/4567' },
    { name: NAME, strength: '٠٧٧٠،١٢٣،٤٥٦٧' },
    { name: 'Zorva 077012', strength: '3 45', form: '67' },
    { name: 'me@example.com' },
    { name: '@somebody' },
    { name: 'www.example' },
    { name: 'example.com/zorva' },
    { name: 'some_body' },
    { name: '12 34' },
  ]

  it.each(PERSONAL)('FR-REQ-017 $name $strength', async (typed) => {
    expect(await refusal(patient.tryToAskTyped(typed))).toEqual(NOT_A_NAME)
  })

  it('FR-REQ-017 what people write about a medicine passes', async () => {
    const fine = [
      { name: 'Zorva-Q 10', strength: '1.200.000 IU', form: 'فیال' },
      { name: 'زۆرڤاکیل', strength: '100/25/200 µg', form: 'حەب' },
      // Pasted, with a sign for the direction that nobody sees.
      { name: '\u200Fزورفاكيل\u200E', strength: '\u2067' },
      { name: 'Zorvaqïl® Forté', strength: '٥٠٠ ملغ', form: 'أقراص' },
    ]
    for (const typed of fine) {
      expect((await new Patient(server).tryToAskTyped(typed)).status).toBe(201)
    }
  })
})

describe('answering a typed name', () => {
  it('FR-RSP-014 FR-RES-003 the pharmacist chooses, the patient accepts, and only that is reserved', async () => {
    const requestId = await patient.askTyped({ name: NAME }, 3)
    await one.choose(medicine, 2)
    const offered = { medicine, packs: 2 }
    expect(await one.board()).toMatchObject([{ lines: [{ answer: 'alternative', offered }] }])
    expect(await patient.requests()).toMatchObject([
      { offers: [{ lines: [{ answer: 'alternative', offered }] }] },
    ])
    const body = await patient.reserveBody(requestId, one)
    const [accepted] = body.accepted ?? []
    if (!accepted) throw new Error('Expected something to accept')
    const wrong = [
      [],
      [{ ...accepted, medicineId: other.id }],
      [{ ...accepted, packs: 1 }],
      [{ ...accepted, lineId: randomUUID() }],
    ]
    for (const each of wrong) {
      const attempt = patient.send('/v1/reservations', { ...body, accepted: each })
      expect(await refusal(attempt)).toEqual(CHANGED)
    }
    await patient.reserve(requestId, one)
    expect(await patient.reservations()).toMatchObject([{ medicines: [offered] }])
    expect(await one.reservations()).toMatchObject([{ medicines: [offered] }])
  })

  it('FR-RES-003 a choice that has changed since must be accepted again', async () => {
    const requestId = await patient.askTyped({ name: NAME })
    await one.choose(medicine)
    const before = await patient.reserveBody(requestId, one)
    const [answer] = (await one.choiceBody(other)).answers
    expect((await one.send(await one.changePath(), answer)).status).toBe(200)
    // Not shown yet, so it says no more than for a pharmacy that has nothing (INV-11).
    expect(await refusal(patient.send('/v1/reservations', before))).toEqual(NOT_OFFERED)
    await patient.requests()
    expect(await refusal(patient.send('/v1/reservations', before))).toEqual(CHANGED)
    await patient.reserve(requestId, one)
    expect(await one.reservations()).toMatchObject([{ medicines: [{ medicine: other }] }])
  })

  it('FR-RSP-014 "we have it, but it is not in the list" is shown and cannot be reserved', async () => {
    const requestId = await patient.askTyped({ name: NAME })
    await one.answer('unlisted')
    expect(await patient.requests()).toMatchObject([
      {
        progress: { answered: 1 },
        offers: [{ pharmacy: { id: one.id }, lines: [{ answer: 'unlisted', offered: null }] }],
      },
    ])
    expect(await refusal(patient.tryToReserve(requestId, one))).toEqual(NOT_OFFERED)
    // FR-RSP-013: the patient hears that it is gone.
    await one.change('unavailable')
    expect(await patient.requests()).toMatchObject([
      { offers: [], earlierOffers: [{ pharmacy: { id: one.id } }] },
    ])
  })

  it('FR-RSP-014 "cannot be asked for here" looks to the patient like "not available"', async () => {
    await patient.askTyped({ name: NAME })
    await one.answer('not-askable')
    const seen = await patient.read('/v1/requests')
    await resetDemo(server.url)
    const second = new Patient(server)
    await second.askTyped({ name: NAME })
    await one.answer('unavailable')
    expect(withoutNumbers(seen)).toEqual(withoutNumbers(await second.read('/v1/requests')))
  })

  it('INV-11 an answer that was never shown says nothing to who tries to reserve', async () => {
    const requestId = await patient.askTyped({ name: NAME })
    const [line] = (await patient.requests())[0]?.lines ?? []
    const body = {
      requestId,
      lineIds: [line?.id],
      accepted: [{ lineId: line?.id, medicineId: medicine.id, packs: 1 }],
    }
    await one.choose(medicine)
    await two.answer('unlisted')
    for (const { id } of [one, two]) {
      const attempt = patient.send('/v1/reservations', { ...body, pharmacyId: id })
      expect(await refusal(attempt)).toEqual(NOT_OFFERED)
    }
  })

  it('FR-RSP-002 FR-RSP-014 each kind of line takes only its own answers', async () => {
    const INVALID = { status: 400, code: 'request-invalid' }
    await patient.askTyped({ name: NAME }, 2)
    expect(await refusal(one.tryToAnswer('available'))).toEqual(INVALID)
    const tooMany = one.send(await one.answerPath(), await one.choiceBody(medicine, 3))
    expect(await refusal(tooMany)).toEqual(INVALID)
    await patient.ask(medicine)
    for (const answer of ['unlisted', 'not-askable'] as const) {
      expect(await refusal(one.tryToAnswer(answer))).toEqual(INVALID)
    }
    const instead = one.send(await one.answerPath(), await one.choiceBody(other))
    expect(await refusal(instead)).toEqual(INVALID)
  })

  it('INV-09 INV-05 the database refuses the same answers around the application', async () => {
    const typed = await patient.askTyped({ name: NAME }, 2)
    const listed = await patient.ask(medicine, 2)
    const [blocked] = await rowsOf<{ id: string }>(
      sql`SELECT id FROM catalogue.product WHERE controlled LIMIT 1`,
    )
    expect(await addAnswer(typed, 'ALTERNATIVE', blocked?.id, 1)).toContain('INV-09')
    expect(await addAnswer(typed, 'ALTERNATIVE', randomUUID(), 1)).toContain('INV-09')
    expect(await addAnswer(typed, 'ALTERNATIVE')).toContain('FR-RSP-014')
    expect(await addAnswer(typed, 'UNLISTED', medicine.id, 1)).toContain('response_positive_check')
    expect(await addAnswer(typed, 'ALTERNATIVE', medicine.id, 3)).toContain('FR-RSP-014')
    expect(await addAnswer(typed, 'AVAILABLE', medicine.id, 2)).toContain('FR-RSP-014')
    expect(await addAnswer(listed, 'AVAILABLE', other.id, 2)).toContain('FR-RSP-014')
    expect(await addAnswer(listed, 'ALTERNATIVE', other.id, 1)).toContain('FR-RSP-014')
    expect(await addAnswer(listed, 'UNLISTED')).toContain('FR-RSP-014')
    expect(await addAnswer(typed, 'ALTERNATIVE', medicine.id, 2)).toBeUndefined()
  })

  it('INV-27 a reservation holds only the medicine that the pharmacist has chosen', async () => {
    const requestId = await patient.askTyped({ name: NAME })
    await one.choose(medicine)
    await patient.reserve(requestId, one)
    expect(await changeReserved(sql`${other.id}::uuid`)).toContain('INV-27')
    expect(await changeReserved(sql`NULL::uuid`)).toMatch(/INV-09|INV-27/u)
  })
})

describe('what was typed is not kept', () => {
  it('P-69 INV-25 the text goes after 30 days, the line and what was collected stay', async () => {
    const requestId = await patient.askTyped({ name: NAME, strength: '20 mg' })
    await one.choose(medicine)
    await patient.reserve(requestId, one)
    // Its time is over, but nobody has collected it: the request goes on.
    await server.database.current.execute(sql`
      UPDATE discovery.request
      SET submitted_at = submitted_at - interval '2 hours', expires_at = now()
      WHERE id = ${requestId}`)
    await age(requestId, 29)
    await forget()
    expect(await textsOf(requestId)).toMatchObject([{ name: NAME }])
    await age(requestId, 2)
    await forget()
    expect(await textsOf(requestId)).toEqual([{ name: null, deleted: expect.any(Date) }])
    const [row] = await server.database.current
      .select({ state: request.state })
      .from(request)
      .where(eq(request.id, requestId))
    expect(row?.state).not.toBe('CLOSED')
    expect(await patient.requests()).toMatchObject([{ lines: [{ medicine: null, typed: null }] }])
    expect(await patient.reservations()).toMatchObject([{ medicines: [{ medicine }] }])
  })

  it('INV-25 nobody deletes or changes it earlier', async () => {
    const requestId = await patient.askTyped({ name: NAME })
    const change = async (what: ReturnType<typeof sql>) =>
      refused(
        bySystem(server, async () =>
          server.database.current.execute(
            sql`UPDATE discovery.request_line SET ${what} WHERE request_id = ${requestId}`,
          ),
        ),
      )
    expect(await change(sql`typed_name = NULL, typed_deleted_at = now()`)).toContain('INV-25')
    expect(await change(sql`typed_name = 'Zorvb'`)).toContain('INV-25')
    await age(requestId, 8)
    expect(await change(sql`typed_name = NULL, typed_deleted_at = now(), quantity = 9`)).toContain(
      'INV-25',
    )
    expect(await change(sql`typed_name = NULL, typed_deleted_at = now()`)).toBeUndefined()
  })

  it('FR-REQ-017 INV-14 it is in no audit record and in no stored command', async () => {
    const requestId = await patient.askTyped({ name: NAME })
    await one.choose(medicine)
    await patient.reserve(requestId, one)
    await patient.tryToAskTyped({ name: `${NAME} 07701234567` })
    const found = await rowsOf(sql`
      SELECT 'audit' FROM audit.record r WHERE to_jsonb(r)::text ILIKE ${`%${NAME}%`}
      UNION ALL
      SELECT 'command' FROM kernel.command c WHERE to_jsonb(c)::text ILIKE ${`%${NAME}%`}`)
    expect(found).toEqual([])
  })
})
