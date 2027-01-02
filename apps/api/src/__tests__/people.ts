import { randomUUID } from 'node:crypto'

import {
  KEY_HEADER,
  created,
  done,
  earlierRequests,
  foundMedicines,
  medicine as medicineShape,
  patientEndedReservationList,
  patientPharmacyList,
  patientRequestList,
  patientReservationList,
  pharmacyEndedReservationList,
  pharmacyHours,
  registeredPharmacyList,
  pharmacyProfile,
  requestNumbers,
  reservationNumbers,
  pharmacyRequestList,
  pharmacyReservationList,
  pickup,
} from '@dawa/contracts'
import { sql } from 'drizzle-orm'

import type { TestServer } from './server.js'
import type {
  Answer,
  AnswerBody,
  AskBody,
  DeclineBody,
  EarlierSearch,
  LineAnswer,
  Medicine,
  PauseBody,
  RefuseBody,
  ReserveInput,
  TypedName,
  ZodType,
} from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

/** For a medicine of the list, or for a typed name that nobody has to choose a medicine for. */
type PlainAnswer = Exclude<Answer, 'partial' | 'alternative'>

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

const part = (before?: string): string => (before === undefined ? '' : `?before=${before}`)

export class Patient extends Caller {
  readonly id: string

  constructor(server: TestServer, id: string = randomUUID()) {
    super(server, { 'x-demo-as': `patient:${id}` })
    this.id = id
  }

  /** One request for one or several medicines. */
  ask = async (wanted: Medicine | readonly Medicine[], packs = 1): Promise<string> =>
    (await this.post('/v1/requests', asking(wanted, packs), created)).id

  /** One request with a name that is not in the list. */
  askTyped = async (typed: Partial<TypedName> & { name: string }, packs = 1): Promise<string> =>
    (await this.post('/v1/requests', askingTyped(typed, packs), created)).id

  tryToAskTyped = async (typed: Partial<TypedName> & { name: string }): Promise<Response> =>
    this.send('/v1/requests', askingTyped(typed))

  /** Whatever was asked before does not count for the limits any more (FR-ABU-001 to 004). */
  longAgo = async (): Promise<void> => {
    await this.server.database.current.execute(sql`
      UPDATE discovery.request SET submitted_at = submitted_at - interval '8 days'
      WHERE patient_id = ${this.id}`)
  }

  /** Those of now, or the next older ones after this request. */
  requests = async (before?: string) => this.get(`/v1/requests${part(before)}`, patientRequestList)

  /**
   * Looks at the offers first, because only what was shown can be reserved. Without places it takes
   * all that the pharmacy offers, or asks for everything if it offers nothing.
   */
  reserveBody = async (
    requestId: string,
    pharmacy: Pharmacy,
    places?: readonly number[],
  ): Promise<ReserveInput> => {
    const request = (await this.requests()).find(({ id }) => id === requestId)
    const all = request?.lines.map(({ id }) => id) ?? [randomUUID()]
    const offered = request?.offers
      .find((offer) => offer.pharmacy.id === pharmacy.id)
      ?.lines.map(({ id }) => id)
    const lineIds = places ? places.map((place) => all[place] ?? '') : (offered ?? all)
    // Whatever is not what the patient asked for, as it was shown just now.
    const accepted = request?.offers
      .find((offer) => offer.pharmacy.id === pharmacy.id)
      ?.lines.flatMap(({ id, answer, offered: has }) =>
        (answer === 'alternative' || answer === 'partial') && has
          ? [{ lineId: id, medicineId: has.medicine.id, packs: has.packs }]
          : [],
      )
    return { requestId, pharmacyId: pharmacy.id, lineIds, ...(accepted?.length && { accepted }) }
  }

  tryToReserve = async (
    requestId: string,
    pharmacy: Pharmacy,
    places?: readonly number[],
  ): Promise<Response> =>
    this.send('/v1/reservations', await this.reserveBody(requestId, pharmacy, places))

  reserve = async (
    requestId: string,
    pharmacy: Pharmacy,
    places?: readonly number[],
  ): Promise<string> =>
    (
      await this.post(
        '/v1/reservations',
        await this.reserveBody(requestId, pharmacy, places),
        created,
      )
    ).id

  close = async (requestId: string): Promise<void> => {
    await this.post(`/v1/requests/${requestId}/close`, {}, done)
  }

  reservations = async (before?: string) =>
    this.get(`/v1/reservations${part(before)}`, patientReservationList)
  ended = async (before?: string) =>
    this.get(`/v1/reservations/ended${part(before)}`, patientEndedReservationList)

  pharmacies = async () => this.get('/v1/reservations/pharmacies', patientPharmacyList)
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
  hours = async () => this.get(`${this.path}/hours`, pharmacyHours)
  requestNumbers = async () => this.get(`${this.path}/broadcasts/numbers`, requestNumbers)
  reservationNumbers = async () => this.get(`${this.path}/reservations/numbers`, reservationNumbers)

  /** Closed requests, by medicine or reference (FR-RSP-015). */
  search = async (body: EarlierSearch) =>
    this.post(`${this.path}/broadcasts/search`, body, earlierRequests)

  /** One answer for every medicine of a request, or one for each. Without an ID, of the newest. */
  answerBody = async (
    answer: PlainAnswer | readonly PlainAnswer[],
    broadcastId?: string,
  ): Promise<AnswerBody> => {
    const board = await this.board()
    const asked = broadcastId ? board.find(({ id }) => id === broadcastId) : board[0]
    const answers = asked?.lines.map(({ id }, place) => ({
      lineId: id,
      answer: typeof answer === 'string' ? answer : (answer[place] ?? 'unavailable'),
    }))
    return { answers: answers ?? [] }
  }

  /** Takes the typed name of the newest request for this medicine. */
  choose = async (medicine: Medicine, packs = 1, place = 0): Promise<void> => {
    await this.post(await this.answerPath(), await this.choiceBody(medicine, packs, place), done)
  }

  choiceBody = async (medicine: Medicine, packs = 1, place = 0): Promise<AnswerBody> => {
    const { answers } = await this.answerBody('unavailable')
    return {
      answers: answers.map((each, index) =>
        index === place
          ? { lineId: each.lineId, answer: 'alternative', medicineId: medicine.id, packs }
          : each,
      ),
    }
  }

  answerPath = async (): Promise<string> => {
    const [newest] = await this.board()
    return `${this.path}/broadcasts/${newest?.id}/responses`
  }

  tryToAnswer = async (
    answer: PlainAnswer | readonly PlainAnswer[],
    broadcastId?: string,
  ): Promise<Response> => {
    const path = broadcastId
      ? `${this.path}/broadcasts/${broadcastId}/responses`
      : await this.answerPath()
    return this.send(path, await this.answerBody(answer, broadcastId))
  }

  /** Answers the newest request. */
  answer = async (answer: PlainAnswer | readonly PlainAnswer[]): Promise<void> => {
    await this.post(await this.answerPath(), await this.answerBody(answer), done)
  }

  /** The answer for one medicine of the newest request. */
  changeBody = async (answer: PlainAnswer, place = 0): Promise<LineAnswer> => {
    const [newest] = await this.board()
    return { lineId: newest?.lines[place]?.id ?? '', answer }
  }

  changePath = async (): Promise<string> => `${await this.answerPath()}/change`

  tryToChange = async (answer: PlainAnswer, place = 0): Promise<Response> =>
    this.send(await this.changePath(), await this.changeBody(answer, place))

  /** Has only some of the packs of one medicine of the newest request. */
  some = async (packs: number, place = 0): Promise<LineAnswer> => {
    const { lineId } = await this.changeBody('available', place)
    return { lineId, answer: 'partial', packs }
  }

  /** Changes the answer to the newest request. */
  change = async (answer: PlainAnswer, place = 0): Promise<void> => {
    await this.post(await this.changePath(), await this.changeBody(answer, place), done)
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

  callOff = async (reservationId: string, reason: DeclineBody['reason']): Promise<void> => {
    await this.post(`${this.path}/reservations/${reservationId}/call-off`, { reason }, done)
  }

  refuse = async (
    reservationId: string,
    code: string,
    reason: RefuseBody['reason'],
  ): Promise<void> => {
    await this.post(`${this.path}/reservations/${reservationId}/refuse`, { code, reason }, done)
  }

  leave = async (reservationId: string, code: string): Promise<void> => {
    await this.post(`${this.path}/reservations/${reservationId}/leave`, { code }, done)
  }

  setAside = async (reservationId: string): Promise<void> => {
    await this.post(`${this.path}/reservations/${reservationId}/confirm`, {}, done)
  }

  lookUp = async (code: string) => this.post(`${this.path}/pickup-lookup`, { code }, pickup)

  collect = async (reservationId: string, code: string): Promise<void> => {
    await this.post(`${this.path}/reservations/${reservationId}/collect`, { code }, done)
  }

  tryToCollect = async (
    reservationId: string,
    code: string,
    checkedRecalls: readonly string[] = [],
  ): Promise<Response> =>
    this.send(`${this.path}/reservations/${reservationId}/collect`, { code, checkedRecalls })
}

export const askingTyped = (typed: Partial<TypedName> & { name: string }, packs = 1): AskBody => ({
  lines: [{ typed: { strength: null, form: null, ...typed }, packs }],
})

export const asking = (wanted: Medicine | readonly Medicine[], packs = 1): AskBody => ({
  lines: [wanted].flat().map(({ id }) => ({ medicineId: id, packs })),
})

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
  const [one, two, three] = await read('/v1/pharmacies', registeredPharmacyList)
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
