import { randomUUID } from 'node:crypto'

import { KEY_HEADER } from '@dawa/contracts'
import { auditRecord } from '@dawa/database/audit'
import { desc, eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { ChangeDetailsHandler } from '@/modules/pharmacy/application/commands/change-details.handler.js'
import { DecideOnPharmacyHandler, RegisterPharmacyHandler } from '@/modules/pharmacy/index.js'
import { LiveNews } from '@/shared-kernel/live-news.js'

import { asAdministrator, Patient, refusal, sampleData } from './people.js'
import { bySystem, resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { ChangedDetails, Medicine } from '@dawa/contracts'

const DETAILS = {
  name: { ckb: 'دەرمانخانەی بەهار', ar: 'صيدلية الربيع', en: 'Spring Pharmacy' },
  address: { ckb: 'شەقامی نموونە 9', ar: 'شارع المثال 9', en: '9 Example Street' },
  phone: '+964 000 000 0009',
} satisfies ChangedDetails

let server: TestServer
let medicine: Medicine
let another: Medicine
let one: Pharmacy

beforeAll(async () => {
  server = await startServer()
  const sample = await sampleData(server)
  ;[medicine, another] = sample.medicines as [Medicine, Medicine]
  ;[one] = sample.pharmacies
})
beforeEach(async () => {
  vi.restoreAllMocks()
  await resetDemo(server.url)
})
afterAll(async () => server.stop())

const change = async (details: unknown): Promise<Response> =>
  one.send(`${one.path}/details`, details)

const lastRecord = async () => {
  const [last] = await server.database.current
    .select()
    .from(auditRecord)
    .where(eq(auditRecord.entityId, one.id))
    .orderBy(desc(auditRecord.seq))
    .limit(1)
  return last
}

const shown = async () => {
  const { name, address, phone } = await one.profile()
  return { name, address, phone }
}

describe('FR-PHA-018 the owner changes what patients read', () => {
  it('INV-14 at once, without a check, and the record says what it was', async () => {
    const before = await one.profile()
    expect((await change(DETAILS)).status).toBe(200)
    expect(await one.profile()).toEqual({ ...before, ...DETAILS })
    const record = await lastRecord()
    expect(record).toMatchObject({
      actorType: 'staff',
      before: { trade_name_en: before.name.en, phone: before.phone },
      after: { trade_name_en: 'Spring Pharmacy', address_ar: 'شارع المثال 9' },
    })
  })

  it('is news for a patient who is on the way there, and not twice', async () => {
    const patient = new Patient(server)
    const requestId = await patient.ask([medicine, another])
    await one.answer('available')
    await patient.reserve(requestId, one, [0])
    // The patient looks for nothing else, and is on the way with the code.
    await patient.send(`/v1/requests/${requestId}/close`)
    const publish = vi.spyOn(server.app.get(LiveNews, { strict: false }), 'publish')
    await change(DETAILS)
    const told = publish.mock.calls.flatMap(([topics]) => topics)
    expect(told.toSorted()).toEqual([`patient:${patient.id}`, `pharmacy:${one.id}`])
    const [reservation] = await patient.reservations()
    expect(reservation?.pharmacy).toMatchObject(DETAILS)
    publish.mockClear()
    expect((await change(DETAILS)).status).toBe(200)
    expect(publish).not.toHaveBeenCalled()
  })

  it('NFR-LOC-02 takes away what nobody sees, and reads every keyboard', async () => {
    const pasted = await change({
      ...DETAILS,
      name: { ...DETAILS.name, en: ' \u202ESpring\n Pharmacy\u202C ' },
      address: { ...DETAILS.address, ckb: 'شەقامی\u200C نموونە\t9' },
      phone: '٠٧٧٠ ۱۲۳ ٤٥٦٧',
    })
    expect(pasted.status).toBe(200)
    expect(await shown()).toEqual({
      name: DETAILS.name,
      // The sign between two letters belongs to the writing of Kurdish.
      address: { ...DETAILS.address, ckb: 'شەقامی\u200C نموونە 9' },
      phone: '0770 123 4567',
    })
  })

  it('FR-PHA-001 takes the longest ones', async () => {
    const [name, address] = ['ن'.repeat(80), 'ن'.repeat(160)]
    const long = {
      name: { ckb: name, ar: name, en: name },
      address: { ckb: address, ar: address, en: address },
      phone: '+964 000 000 0009',
    }
    expect((await change(long)).status).toBe(200)
    expect(await shown()).toEqual(long)
  })

  it.each([
    ['0770\u00A0123  4567', '0770 123 4567'],
    ['0770\u2011123\u20134567', '0770-123-4567'],
    ['(053) 312 1234', '(053) 312 1234'],
    ['+964 (0)770.123.4567', '+964 (0)770.123.4567'],
    ['123456', '123456'],
    ['+123456789012345', '+123456789012345'],
  ])('takes the phone number %s', async (typed, stored) => {
    expect((await change({ ...DETAILS, phone: typed })).status).toBe(200)
    expect((await shown()).phone).toBe(stored)
  })

  it.each([
    ['a language without a name', { ...DETAILS, name: { ...DETAILS.name, ar: '\u200F ' } }],
    ['a name that nobody sees', { ...DETAILS, name: { ...DETAILS.name, en: '\u200B' } }],
    ['a name of one dot', { ...DETAILS, name: { ...DETAILS.name, en: '.' } }],
    ['a name of 81 letters', { ...DETAILS, name: { ...DETAILS.name, en: 'x'.repeat(81) } }],
    ['no address', { ...DETAILS, address: { ...DETAILS.address, ckb: '' } }],
    ['an address of 161', { ...DETAILS, address: { ...DETAILS.address, en: 'x'.repeat(161) } }],
    ['a phone number in words', { ...DETAILS, phone: 'call me' }],
    ['a phone number of five digits', { ...DETAILS, phone: '12345' }],
    ['a phone number of sixteen', { ...DETAILS, phone: '1234567890123456' }],
    ['two phone numbers', { ...DETAILS, phone: '0770123456, 0750123456' }],
    ['INV-18 the legal name', { ...DETAILS, legalName: 'Another' }],
    ['INV-18 the place', { ...DETAILS, latitude: 35 }],
  ])('refuses %s, and changes nothing', async (_, details) => {
    const before = await shown()
    expect(await refusal(await change(details))).toMatchObject({
      status: 400,
      code: 'request-invalid',
    })
    expect(await shown()).toEqual(before)
  })

  it('§5.13 is not for an administrator', async () => {
    const asked = fetch(`${server.url}${one.path}/details`, {
      method: 'POST',
      headers: {
        ...asAdministrator.headers,
        'content-type': 'application/json',
        [KEY_HEADER]: randomUUID(),
      },
      body: JSON.stringify(DETAILS),
    })
    expect(await refusal(asked)).toMatchObject({ status: 403, code: 'forbidden' })
  })

  it('works while the pharmacy waits for its check, and not after it was refused', async () => {
    const names = { addressCkb: 'نموونە', addressAr: 'مثال', addressEn: 'Example' }
    const fresh = { name: DETAILS.name, ...names, phone: DETAILS.phone }
    const { id, number } = await server.app.get(RegisterPharmacyHandler).execute(
      'Demo administrator',
      {
        ...fresh,
        papers: {
          legalName: 'Example Ltd',
          ownerName: 'Example pharmacist',
          syndicateNumber: 'S-1',
          district: 'Example district',
          latitude: 35.56,
          longitude: 45.43,
        },
        licence: { number: 'WAIT-1', authority: 'Example authority', expiresOn: '2099-12-31' },
        hours: { opensAt: '00:00', closesAt: '00:00' },
      },
      { store: true },
    )
    const handler = server.app.get(ChangeDetailsHandler, { strict: false })
    const rename = async (phone: string): Promise<void> =>
      bySystem(server, async () => handler.execute(id, { ...fresh, phone }))
    await expect(rename('0770 000 0000')).resolves.toBeUndefined()
    await server.app
      .get(DecideOnPharmacyHandler)
      .execute('Demo administrator', number, { to: 'reject', reason: 'OTHER' }, { store: true })
    await expect(rename('0770 000 0001')).rejects.toMatchObject({ code: 'wrong-state' })
  })

  it('a fresh demo has its own names again', async () => {
    const before = await shown()
    await change(DETAILS)
    await resetDemo(server.url)
    expect(await shown()).toEqual(before)
  })
})
