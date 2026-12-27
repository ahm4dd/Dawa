import { randomUUID } from 'node:crypto'

import {
  KEY_HEADER,
  created,
  done,
  foundMedicines,
  medicine as medicineShape,
  patientEndedReservationList,
  patientRequestList,
  patientReservationList,
  pharmacyEndedReservationList,
  pharmacyList,
  pharmacyProfile,
  pharmacyRequestList,
  pharmacyReservationList,
  pickup,
} from '@dawa/contracts'
import { sql } from 'drizzle-orm'

import type { TestServer } from './server.js'
import type { Answer, DeclineBody, Medicine, PauseBody, ZodType } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

/** What came back: every answer is checked against the contract, as SAD §11.1 asks. */
export interface Refusal {
  readonly status: number
  readonly code: string
}

type Headers = Record<string, string>

class Caller {
  constructor(
    protected readonly server: TestServer,
    private readonly headers: Headers = {},
  ) {}

  protected async get<T>(path: string, shape: ZodType<T>): Promise<T> {
    const response = await fetch(this.server.url + path, { headers: this.headers })
    return shape.parse(await response.json())
  }

  /** What the server says, word for word. */
  async read(path: string): Promise<string> {
    return (await fetch(this.server.url + path, { headers: this.headers })).text()
  }

  /** With a new key each time, so everything that a test sends is a wish of its own. */
  async send(path: string, body: unknown = {}, key: string = randomUUID()): Promise<Response> {
    return fetch(this.server.url + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [KEY_HEADER]: key, ...this.headers },
      body: JSON.stringify(body),
    })
  }

  protected async post<T>(path: string, body: unknown, shape: ZodType<T>): Promise<T> {
    const response = await this.send(path, body)
    const answer: unknown = await response.json()
    if (!response.ok) throw new Error(JSON.stringify(answer))
    return shape.parse(answer)
  }
}

export class Patient extends Caller {
  readonly id: string

  constructor(server: TestServer, id: string = randomUUID()) {
    super(server, { 'x-demo-as': `patient:${id}` })
    this.id = id
  }

  ask = async (medicine: Medicine, packs = 1): Promise<string> =>
    (await this.post('/v1/requests', { medicineId: medicine.id, packs }, created)).id

  requests = async () => this.get('/v1/requests', patientRequestList)

  reserve = async (requestId: string, pharmacy: Pharmacy): Promise<string> =>
    (await this.post('/v1/reservations', { requestId, pharmacyId: pharmacy.id }, created)).id

  close = async (requestId: string): Promise<void> => {
    await this.post(`/v1/requests/${requestId}/close`, {}, done)
  }

  reservations = async () => this.get('/v1/reservations', patientReservationList)
  ended = async () => this.get('/v1/reservations/ended', patientEndedReservationList)

  cancel = async (reservationId: string): Promise<void> => {
    await this.post(`/v1/reservations/${reservationId}/cancel`, {}, done)
  }
}

export class Pharmacy extends Caller {
  readonly path: string

  constructor(
    server: TestServer,
    readonly id: string,
    readonly number: number,
  ) {
    super(server, { 'x-demo-as': `pharmacy:${number}` })
    this.path = `/v1/pharmacies/${id}`
  }

  board = async () => this.get(`${this.path}/broadcasts`, pharmacyRequestList)
  reservations = async () => this.get(`${this.path}/reservations`, pharmacyReservationList)
  ended = async () => this.get(`${this.path}/reservations/ended`, pharmacyEndedReservationList)
  profile = async () => this.get(`${this.path}/profile`, pharmacyProfile)

  /** Answers the newest request. */
  answer = async (answer: Answer): Promise<void> => {
    const [newest] = await this.board()
    await this.post(`${this.path}/broadcasts/${newest?.id}/responses`, { answer }, done)
  }

  /** Changes the answer to the newest request. */
  change = async (answer: Answer): Promise<void> => {
    await this.post(await this.changePath(), { answer }, done)
  }

  changePath = async (): Promise<string> => {
    const [newest] = await this.board()
    return `${this.path}/broadcasts/${newest?.id}/responses/change`
  }

  pause = async (minutes: PauseBody['minutes']): Promise<void> => {
    await this.post(`${this.path}/pause`, { minutes }, done)
  }

  resume = async (): Promise<void> => {
    await this.post(`${this.path}/resume`, {}, done)
  }

  decline = async (reservationId: string, reason: DeclineBody['reason']): Promise<void> => {
    await this.post(`${this.path}/reservations/${reservationId}/decline`, { reason }, done)
  }

  setAside = async (reservationId: string): Promise<void> => {
    await this.post(`${this.path}/reservations/${reservationId}/confirm`, {}, done)
  }

  lookUp = async (code: string) => this.post(`${this.path}/pickup-lookup`, { code }, pickup)

  collect = async (reservationId: string, code: string): Promise<void> => {
    await this.post(`${this.path}/reservations/${reservationId}/collect`, { code }, done)
  }
}

/** Whoever may read everything that has no owner. */
export const asAdministrator = { headers: { 'x-demo-as': 'admin' } }

/** For statements that go around the API: some member of this pharmacy. */
export const memberOf = (pharmacy: Pharmacy): SQL => sql`(
  SELECT account_id FROM pharmacy.staff_membership WHERE pharmacy_id = ${pharmacy.id} LIMIT 1)`

export async function refusal(response: Promise<Response> | Response): Promise<Refusal> {
  const { status, code } = (await (await response).json()) as Refusal
  return { status, code }
}

export async function sampleData(
  server: TestServer,
): Promise<{ medicines: Medicine[]; pharmacies: [Pharmacy, Pharmacy, Pharmacy] }> {
  const read = async <T>(path: string, shape: ZodType<T>): Promise<T> =>
    shape.parse(await (await fetch(server.url + path, asAdministrator)).json())
  const { medicines } = await read('/v1/medicines?text=insulin%20glargine', foundMedicines)
  const [one, two, three] = await read('/v1/pharmacies', pharmacyList)
  if (!one || !two || !three) throw new Error('Expected three sample pharmacies')
  return {
    // Only what every other answer says of a medicine too.
    medicines: medicines.map((found) => medicineShape.parse(found)),
    pharmacies: [
      new Pharmacy(server, one.id, one.number),
      new Pharmacy(server, two.id, two.number),
      new Pharmacy(server, three.id, three.number),
    ],
  }
}
