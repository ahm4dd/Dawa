import { randomUUID } from 'node:crypto'

import { collectedRecalls, recalls } from '@dawa/contracts'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { asAdministrator, Patient, refusal, sampleData } from './people.js'
import { bySystem, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine, PatientReservation, RecordRecallBody } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

const ALL_RECALLED = { status: 409, code: 'all-recalled' }
const UNCHECKED = { status: 409, code: 'recall-unchecked' }
const CODE_UNKNOWN = { status: 404, code: 'code-unknown' }

let server: TestServer
let medicine: Medicine
let other: Medicine
let one: Pharmacy

const run = async (query: SQL): Promise<unknown> =>
  bySystem(server, async () => server.database.current.execute(query))
const send = async (path: string, body: object = {}): Promise<void> => {
  const answer = await fetch(`${server.url}${path}`, {
    method: 'POST',
    headers: {
      ...asAdministrator.headers,
      'content-type': 'application/json',
      'idempotency-key': randomUUID(),
    },
    body: JSON.stringify(body),
  })
  expect(answer.status).toBe(200)
}
/** Returns its ID. */
const record = async (packs: Partial<RecordRecallBody> = {}): Promise<string> => {
  const notice = { authority: 'Ministry of Health', reference: '1', issuedOn: '2026-12-30' }
  await send('/v1/recalls', {
    medicineId: medicine.id,
    brand: null,
    batch: null,
    ...notice,
    ...packs,
  })
  const answer = await fetch(`${server.url}/v1/recalls`, asAdministrator)
  return recalls.parse(await answer.json())[0]?.id ?? ''
}
const end = async (id: string): Promise<void> => send(`/v1/recalls/${id}/end`)

interface Ready {
  readonly patient: Patient
  readonly id: string
  readonly code: string
}
/** Set aside for a patient who stands at the counter. */
const atCounter = async (medicines: readonly Medicine[] = [medicine]): Promise<Ready> => {
  const patient = new Patient(server)
  const requestId = await patient.ask([...medicines])
  await one.answer(medicines.map(() => 'available'))
  const id = await patient.reserve(requestId, one)
  await one.setAside(id)
  const [mine] = await patient.reservations()
  return { patient, id, code: mine?.pickupCode ?? '' }
}
const stateOf = async ({ patient }: Ready): Promise<PatientReservation['state'] | undefined> =>
  (await patient.reservations())[0]?.state
/** All of them were collected so many days ago. */
const collectedBefore = (days: number): SQL => sql`
  UPDATE reservation.reservation SET collected_at = now() - make_interval(days => ${days}::int)`
const collectedOf = async (patient: Patient) =>
  collectedRecalls.parse(JSON.parse(await patient.read('/v1/reservations/recalled')))

beforeAll(async () => {
  server = await startServer()
  const data = await sampleData(server)
  ;[medicine, other] = data.medicines as [Medicine, Medicine]
  ;[one] = data.pharmacies
})
beforeEach(async () => {
  await run(sql`TRUNCATE discovery.request, reservation.reservation, catalogue.recall CASCADE`)
  await run(sql`UPDATE catalogue.product SET status = 'active' WHERE id = ${medicine.id}`)
})
afterAll(async () => server.stop())

describe('FR-ADM-044 H-05 handing over a recalled medicine', () => {
  it.each([{ batch: 'B12' }, { brand: 'Zorvaqil' }])(
    'is refused until somebody has checked the packs: %o',
    async (packs) => {
      const ready = await atCounter([medicine, other])
      const recallId = await record(packs)
      expect(await refusal(one.tryToCollect(ready.id, ready.code))).toEqual(UNCHECKED)
      expect(await refusal(one.tryToCollect(ready.id, ready.code, [randomUUID()]))).toEqual(
        UNCHECKED,
      )
      expect(await stateOf(ready)).toBe('confirmed')
      // The counter reads which recall it is, and sends that back.
      const shown = await one.lookUp(ready.code)
      const ids = shown.medicines.flatMap((each) => each.medicine.recalls ?? []).map(({ id }) => id)
      expect(ids).toEqual([recallId])
      expect((await one.tryToCollect(ready.id, ready.code, ids)).status).toBe(200)
      const { rows } = (await server.database.current.execute(
        sql`SELECT checked_recalls AS checked FROM reservation.reservation WHERE id = ${ready.id}`,
      )) as { rows: { checked: unknown }[] }
      expect(rows).toEqual([{ checked: [recallId] }])
    },
  )

  it('INV-15 a wrong code does not say that something was recalled', async () => {
    const ready = await atCounter()
    await record()
    expect(await refusal(one.tryToCollect(ready.id, 'ABCDEF'))).toEqual(CODE_UNKNOWN)
  })

  it('needs every recall in force, and none that has ended', async () => {
    const ready = await atCounter()
    const first = await record({ batch: 'B12' })
    const second = await record({ batch: 'B13' })
    expect(await refusal(one.tryToCollect(ready.id, ready.code, [first]))).toEqual(UNCHECKED)
    await end(second)
    expect((await one.tryToCollect(ready.id, ready.code, [first])).status).toBe(200)
  })

  it('a reservation made after a recall of some packs needs the same', async () => {
    await record({ batch: 'B12' })
    const ready = await atCounter()
    expect(await refusal(one.tryToCollect(ready.id, ready.code))).toEqual(UNCHECKED)
  })

  it('does not stop staff from keeping it back', async () => {
    const ready = await atCounter()
    await record()
    const refuse = { code: ready.code, reason: 'other' }
    const path = `/v1/pharmacies/${one.id}/reservations/${ready.id}/refuse`
    expect((await one.send(path, refuse)).status).toBe(200)
  })

  it('a recall that has ended since somebody read it has to be read again', async () => {
    const ready = await atCounter()
    const id = await record({ batch: 'B12' })
    await end(id)
    // Otherwise "this medicine stays here" could be confirmed, and the patient has it.
    expect(await refusal(one.tryToCollect(ready.id, ready.code, [id]))).toEqual(UNCHECKED)
    expect((await one.tryToCollect(ready.id, ready.code)).status).toBe(200)
  })

  it('the database refuses it too, whatever the code around it does', async () => {
    const { id } = await atCounter()
    const recallId = await record({ batch: 'B12' })
    const collect = (checked: SQL) => sql`
      UPDATE reservation.reservation SET state = 'COLLECTED', collected_at = now(),
        collected_by = confirmed_by, checked_recalls = ${checked} WHERE id = ${id}`
    await expect(run(collect(sql`'{}'`))).rejects.toMatchObject({
      cause: { message: expect.stringContaining('FR-ADM-044') as string },
    })
    await expect(run(collect(sql`ARRAY[${recallId}::uuid]`))).resolves.toBeDefined()
  })
})

describe('CR-40 when all packs are recalled', () => {
  it('nothing is handed over if nothing else was reserved', async () => {
    const ready = await atCounter()
    const id = await record()
    expect(await refusal(one.tryToCollect(ready.id, ready.code, [id]))).toEqual(ALL_RECALLED)
    expect(await stateOf(ready)).toBe('confirmed')
  })

  it('that medicine stays at the pharmacy, and the patient gets the other one', async () => {
    const ready = await atCounter([medicine, other])
    const id = await record()
    expect((await one.tryToCollect(ready.id, ready.code, [id])).status).toBe(200)
    const [mine] = await ready.patient.reservations()
    expect(mine?.state).toBe('collected')
    expect(mine?.medicines).toHaveLength(2)
    expect(mine?.medicines.filter(({ isKeptBack }) => isKeptBack)).toMatchObject([
      { medicine: { id: medicine.id } },
    ])
    const [there] = await one.ended()
    expect(there?.medicines.filter(({ isKeptBack }) => isKeptBack)).toMatchObject([
      { medicine: { id: medicine.id } },
    ])
    // Nobody is asked what to do with a medicine that they do not have.
    expect(await collectedOf(ready.patient)).toEqual([])
  })

  it.each([
    ['hands it over', false, false],
    ['keeps back a medicine that was not recalled', true, true],
  ])('the database refuses it too if the code %s', async (_what, isFirstKept, isOtherKept) => {
    const { id } = await atCounter([medicine, other])
    const recallId = await record()
    const change = async (): Promise<void> => {
      await run(sql`
        WITH kept AS (
          UPDATE reservation.reservation_line
          SET is_kept_back = CASE product_id WHEN ${medicine.id} THEN ${isFirstKept}::boolean
            ELSE ${isOtherKept}::boolean END
          WHERE reservation_id = ${id} RETURNING 1)
        SELECT count(*) FROM kept`)
      await run(sql`
        UPDATE reservation.reservation SET state = 'COLLECTED', collected_at = now(),
          collected_by = confirmed_by, checked_recalls = ARRAY[${recallId}::uuid] WHERE id = ${id}`)
    }
    await expect(change()).rejects.toMatchObject({
      cause: { message: expect.stringContaining('CR-40') as string },
    })
  })
})

describe('FR-ADM-044 what the patient reads', () => {
  it('the recall stands at the reservation', async () => {
    const { patient } = await atCounter()
    await record({ batch: 'B12' })
    const [mine] = await patient.reservations()
    expect(mine?.medicines[0]?.medicine.recalls).toMatchObject([{ batch: 'B12' }])
  })

  it('what was collected in the last P-18a days and is recalled entirely', async () => {
    const ready = await atCounter([medicine, other])
    await one.collect(ready.id, ready.code)
    const some = await record({ batch: 'B12' })
    expect(await collectedOf(ready.patient)).toEqual([])
    await end(some)
    const all = await record()
    expect(await collectedOf(ready.patient)).toMatchObject([
      { medicine: { id: medicine.id }, pharmacy: { id: one.id, number: one.number } },
    ])
    expect(await collectedOf(new Patient(server))).toEqual([])
    await run(collectedBefore(89))
    expect(await collectedOf(ready.patient)).toHaveLength(1)
    await run(collectedBefore(91))
    expect(await collectedOf(ready.patient)).toEqual([])
    await run(collectedBefore(1))
    await end(all)
    expect(await collectedOf(ready.patient)).toEqual([])
  })
})

it.each([0, 1, 2, 3, 4, 5])(
  'QS-23 a recall and the handing over at the same moment end in no deadlock, round %i',
  async (round) => {
    const ready = await atCounter()
    const order = [async () => record(), async () => one.tryToCollect(ready.id, ready.code)]
    const [first, second] = await Promise.all(
      (round % 2 ? order.toReversed() : order).map(async (work) => work()),
    )
    const answer = [first, second].find((each) => each instanceof Response)
    expect([200, 409]).toContain(answer?.status)
    expect(await stateOf(ready)).toBe(answer?.ok ? 'collected' : 'confirmed')
  },
)
