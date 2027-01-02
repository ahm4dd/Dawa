import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { PharmacyRepository } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
import { Pharmacy } from '@/modules/pharmacy/domain/aggregates/pharmacy.js'

import { bySystem, startServer } from './server.js'

import type { TestServer } from './server.js'
import type { Decision, PharmacyState } from '@/modules/pharmacy/domain/policies/licence.js'

/** `Record`, so that a new state cannot be forgotten here. */
const STATES: Record<PharmacyState, true> = {
  PENDING: true,
  VERIFIED: true,
  REJECTED: true,
  SUSPENDED: true,
  DEACTIVATED: true,
}
const licence = { number: 'T-1', authority: 'Example authority', expiresOn: '2098-12-31' }
const papers = {
  legalName: 'Example',
  ownerName: 'Example pharmacist',
  syndicateNumber: 'S-1',
  district: 'Example',
  latitude: 35.56,
  longitude: 45.43,
}
const DECISIONS: Record<Decision['to'], Decision> = {
  verify: { to: 'verify' },
  reject: { to: 'reject', reason: 'OTHER' },
  renew: { to: 'renew', licence, daysLeft: 9 },
  correct: { to: 'correct', papers },
  suspend: { to: 'suspend', reason: 'OTHER' },
  reinstate: { to: 'reinstate' },
  deactivate: { to: 'deactivate' },
}

let server: TestServer
beforeAll(async () => {
  server = await startServer()
})
afterAll(async () => server.stop())

/** Every step that the application can take from here, as `FROM TO`. */
function stepsFrom(state: PharmacyState): string[] {
  const reason = state === 'REJECTED' || state === 'SUSPENDED' ? 'LICENCE_EXPIRED' : null
  const load = (daysLeft: number) =>
    new Pharmacy({ id: 'id', number: 1, state, reason, daysLeft, licence, papers, decidedBy: null })
  const taken = [load(-1)]
  taken[0]?.endLicence()
  for (const decision of Object.values(DECISIONS)) {
    const pharmacy = load(1)
    try {
      pharmacy.decide(decision, 'somebody')
      taken.push(pharmacy)
    } catch {
      // Not from this state.
    }
  }
  return taken.flatMap(({ changes }) =>
    changes && changes.from.state !== changes.to.state
      ? [`${changes.from.state} ${changes.to.state}`]
      : [],
  )
}

describe('SRS §7.3.6 the states of a pharmacy', () => {
  it('INV-08 the application takes exactly the steps that the database allows', async () => {
    const { rows } = (await server.database.current.execute(sql`
      SELECT from_state || ' ' || to_state AS step FROM kernel.allowed_transition
      WHERE entity = 'pharmacy'`)) as unknown as { rows: { step: string }[] }
    const inCode = new Set((Object.keys(STATES) as PharmacyState[]).flatMap(stepsFrom))
    expect([...inCode].toSorted()).toEqual(rows.map(({ step }) => step).toSorted())
  })
})

type Step = (pharmacy: Pharmacy, accountId: string) => unknown

/** Both load the same pharmacy, decide, and save one after the other. */
async function twice(
  [first, second]: [Step, Step],
  { hasEnded = false } = {},
): Promise<{ saved: boolean[]; after: Pharmacy | undefined }> {
  const pharmacies = server.app.get(PharmacyRepository, { strict: false })
  const db = server.database
  const { rows } = (await db.current.execute(
    sql`SELECT id FROM identity.account WHERE kind = 'admin'`,
  )) as unknown as { rows: { id: string }[] }
  const accountId = rows[0]?.id ?? ''
  return bySystem(server, async () =>
    db.transaction(async () => {
      if (hasEnded) {
        // Without the triggers, because no command can write such a day.
        await db.current.execute(sql`SET LOCAL session_replication_role = replica`)
        await db.current.execute(sql`
          UPDATE pharmacy.pharmacy SET licence_expires_on = pharmacy.today() - 1 WHERE number = 1`)
        await db.current.execute(sql`SET LOCAL session_replication_role = origin`)
      }
      const [one, two] = [await pharmacies.load(1), await pharmacies.load(1)]
      if (!one || !two) throw new Error('No samples')
      first(one, accountId)
      second(two, accountId)
      const saved = [await pharmacies.save(one), await pharmacies.save(two)]
      return { saved, after: await pharmacies.load(1) }
    }),
  )
}

const renewUntil =
  (expiresOn: string): Step =>
  (pharmacy, accountId) =>
    pharmacy.decide({ to: 'renew', licence: { ...licence, expiresOn }, daysLeft: 9 }, accountId)

const moveTo =
  (latitude: number): Step =>
  (pharmacy, accountId) =>
    pharmacy.decide({ to: 'correct', papers: { ...papers, latitude } }, accountId)

const clock: Step = (pharmacy) => {
  if (!pharmacy.endLicence()) throw new Error('Its licence has not ended')
}

describe('two decide at the same moment', () => {
  it('INV-18 the second renewal does not replace the first one', async () => {
    const { saved, after } = await twice([renewUntil('2097-12-31'), renewUntil('2096-12-31')])
    expect(saved).toEqual([true, false])
    expect(after?.licence?.expiresOn).toBe('2097-12-31')
  })

  it('INV-18 the second place does not replace the first one, nor a renewal', async () => {
    const places = await twice([moveTo(35.1), moveTo(35.2)])
    expect(places.saved).toEqual([true, false])
    expect(places.after?.papers?.latitude).toBe(35.1)
    const both = await twice([moveTo(35.3), renewUntil('2094-12-31')])
    expect(both.saved).toEqual([true, false])
  })

  it('FR-PHA-009 the clock does not suspend a pharmacy that was renewed just before', async () => {
    const { saved, after } = await twice([renewUntil('2095-12-31'), clock], { hasEnded: true })
    expect(saved).toEqual([true, false])
    expect(after?.standing.state).toBe('VERIFIED')
  })

  it('SAD §10.5 is neither loaded nor saved outside a transaction', async () => {
    const pharmacies = server.app.get(PharmacyRepository, { strict: false })
    const pharmacy = new Pharmacy({
      id: '00000000-0000-4000-8000-000000000000',
      number: 1,
      state: 'VERIFIED',
      reason: null,
      daysLeft: -1,
      licence,
      papers,
      decidedBy: null,
    })
    pharmacy.endLicence()
    const attempts = [
      async () => pharmacies.load(1),
      async () => pharmacies.loadById(pharmacy.id),
      async () => pharmacies.save(pharmacy),
    ]
    for (const attempt of attempts) {
      await expect(attempt()).rejects.toThrow('inside a transaction')
    }
  })
})
