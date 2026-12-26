import { randomUUID } from 'node:crypto'

import {
  done,
  DOCUMENTS,
  invitationOffer,
  issuedInvitation,
  KEY_HEADER,
  passkeyOptions,
  signedIn,
} from '@dawa/contracts'

import { InvitationService } from '@/modules/identity/index.js'

import { Authenticator } from './authenticator.js'

import type { Tricks } from './authenticator.js'
import type { TestServer } from './server.js'
import type {
  InvitationOffer,
  InvitePersonBody,
  IssuedInvitation,
  Person,
  StaffRole,
  UsedPasskey,
  ZodType,
} from '@dawa/contracts'

export const ACCEPTED = { ...DOCUMENTS }

let nextAddress = 1

/** One browser with its cookies and one passkey, as a person uses it. */
export class Browser {
  readonly cookies = new Map<string, string>()
  readonly phone: Authenticator
  /** Every person has their own network address. */
  readonly #address = `10.${[16, 8, 0].map((shift) => (nextAddress >> shift) & 255).join('.')}`

  constructor(
    readonly server: TestServer,
    private readonly extra: Record<string, string> = {},
    origin?: string,
    domain?: string,
  ) {
    nextAddress += 1
    this.phone = new Authenticator(origin, domain)
  }

  /** The same phone in another browser, for example after signing out. */
  another(): Browser {
    const copy = new Browser(this.server, this.extra)
    Object.assign(copy, { phone: this.phone })
    return copy
  }

  headers(): Record<string, string> {
    const cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ')
    return { 'x-forwarded-for': this.#address, ...this.extra, ...(cookie && { cookie }) }
  }

  async request(path: string, init: RequestInit = {}): Promise<Response> {
    const response = await fetch(this.server.url + path, {
      ...init,
      headers: { ...this.headers(), ...(init.headers as Record<string, string>) },
    })
    for (const line of response.headers.getSetCookie()) {
      const [, name = '', value = ''] = /^([^=]+)=([^;]*)/u.exec(line) ?? []
      if (value) this.cookies.set(name, value)
      else this.cookies.delete(name)
    }
    return response
  }

  async send(path: string, body: unknown = {}): Promise<Response> {
    return this.request(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [KEY_HEADER]: randomUUID() },
      body: JSON.stringify(body),
    })
  }

  async post<T>(path: string, shape: ZodType<T>, body?: unknown): Promise<T> {
    const response = await this.send(path, body)
    const answer: unknown = await response.json()
    if (!response.ok) throw new Error(JSON.stringify(answer))
    return shape.parse(answer)
  }

  async get<T>(path: string, shape: ZodType<T>): Promise<T> {
    return shape.parse(await (await this.request(path)).json())
  }

  person = async (): Promise<Person | null> => (await this.get('/v1/session', signedIn)).person

  lookUp = async (code: string): Promise<InvitationOffer> =>
    this.post('/v1/join/look-up', invitationOffer, { code })

  async joinBody(code: string, isAdult = true, tricks?: Tricks) {
    const options = await this.post('/v1/join/options', passkeyOptions, { code })
    return { code, isAdult, accepted: ACCEPTED, passkey: this.phone.create(options, tricks) }
  }

  join = async (code: string): Promise<this> => {
    await this.post('/v1/join', done, await this.joinBody(code))
    return this
  }

  /** What the phone would send to sign in. */
  async proof(tricks?: Tricks): Promise<UsedPasskey> {
    return this.phone.use(await this.post('/v1/session/options', passkeyOptions), tricks)
  }

  signIn = async (tricks?: Tricks): Promise<Response> =>
    this.send('/v1/session', await this.proof(tricks))

  confirm = async (): Promise<Response> => {
    const options = await this.post('/v1/session/confirm/options', passkeyOptions)
    return this.send('/v1/session/confirm', this.phone.use(options))
  }

  invite = async (body: InvitePersonBody): Promise<IssuedInvitation> =>
    this.post('/v1/invitations', issuedInvitation, body)

  inviteStaff = async (
    pharmacyId: string,
    name: string,
    role: StaffRole,
  ): Promise<IssuedInvitation> =>
    this.post(`/v1/pharmacies/${pharmacyId}/staff/invitations`, issuedInvitation, { name, role })
}

/** The first administrator, invited by the command on the server. */
export async function firstAdministrator(server: TestServer): Promise<Browser> {
  const { code } = await server.app.get(InvitationService).inviteAdministrator('First')
  return new Browser(server).join(code)
}
