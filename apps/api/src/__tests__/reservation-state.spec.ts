import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { ReservationRepository } from '@/modules/reservation/application/ports/reservation.repository.js'
import { Reservation } from '@/modules/reservation/domain/aggregates/reservation.js'

import { Patient, sampleData } from './people.js'
import { bySystem, startServer } from './server.js'

import type { TestServer } from './server.js'
import type { ReservationState } from '@/modules/reservation/domain/aggregates/reservation.js'

/** `Record`, so that a new state cannot be forgotten here. */
const STATES: Record<ReservationState, true> = {
  PENDING_CONFIRMATION: true,
  CONFIRMED: true,
  COLLECTED: true,
  DECLINED: true,
  LAPSED: true,
  EXPIRED: true,
  NOT_DISPENSED: true,
  CANCELLED_BY_PATIENT: true,
  CANCELLED_BY_PHARMACY: true,
}
const STEPS: readonly ((reservation: Reservation) => unknown)[] = [
  (one) => one.confirm('staff', { minutes: 2, reminderMinutes: 1, paramVersion: 1 }),
  (one) => one.decline('staff', 'OTHER'),
  (one) => one.collect('staff', 'ABCDEF', { inForce: [], checked: [] }),
  (one) => one.cancel(),
  (one) => one.callOff('staff', 'OTHER'),
  (one) => one.refuse('staff', 'ABCDEF', 'OTHER'),
  (one) => one.leave('staff', 'ABCDEF'),
  (one) => one.stop(),
  (one) => one.endIfOver(),
]

let server: TestServer
beforeAll(async () => {
  server = await startServer()
})
afterAll(async () => server.stop())

/** Every step that the application can take, as `FROM TO`. */
function stepsInCode(isOver: boolean): string[] {
  return (Object.keys(STATES) as ReservationState[]).flatMap((state) =>
    STEPS.flatMap((step) => {
      const reservation = new Reservation(
        {
          id: 'id',
          requestId: 'request',
          patientId: 'patient',
          pharmacyId: 'pharmacy',
          state,
          pickupCode: 'ABCDEF',
          lineIds: ['line'],
          medicineIds: ['medicine'],
        },
        { at: new Date(), endsAt: new Date(), isOver },
      )
      try {
        step(reservation)
      } catch {
        return []
      }
      const { changes } = reservation
      return changes ? [`${changes.from} ${changes.to.state}`] : []
    }),
  )
}

describe('SRS §7.3.3 the states of a reservation', () => {
  it('INV-08 the application takes exactly the steps that the database allows', async () => {
    const { rows } = (await server.database.current.execute(sql`
      SELECT from_state || ' ' || to_state AS step FROM kernel.allowed_transition
      WHERE entity = 'reservation'`)) as { rows: { step: string }[] }
    // Two commands may take the same step.
    expect([...new Set([false, true].flatMap((isOver) => stepsInCode(isOver)))].toSorted()).toEqual(
      rows.map(({ step }) => step).toSorted(),
    )
  })

  it('SAD §10.5 is not changed without its lock, and only by its owner', async () => {
    const { medicines, pharmacies } = await sampleData(server)
    const [medicine] = medicines
    const [one, two] = pharmacies
    if (!medicine || !two) throw new Error('No samples')
    const patient = new Patient(server)
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    const id = await patient.reserve(requestId, one)
    const reservations = server.app.get(ReservationRepository, { strict: false })
    const own = { pharmacyId: one.id }
    await expect(reservations.load(id, own)).rejects.toThrow('inside a transaction')
    const change = bySystem(server, async () =>
      server.database.transaction(async () => {
        expect(await reservations.load(id, { pharmacyId: two.id })).toBeUndefined()
        expect(await reservations.load(id, { patientId: two.id })).toBeUndefined()
        const [first, second] = [await reservations.load(id, own), await reservations.load(id, own)]
        first?.cancel()
        if (first) await reservations.save(first)
        second?.stop()
        if (second) await reservations.save(second)
      }),
    )
    await expect(change).rejects.toThrow('without its lock')
  })
})
