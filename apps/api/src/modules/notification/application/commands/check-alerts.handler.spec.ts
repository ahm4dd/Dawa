import { expect, it } from 'vitest'

import { DEFAULT_PARAMETERS, fakeTransactions } from '@/shared-kernel/testing/kernel-fakes.js'

import { CheckAlertsHandler } from './check-alerts.handler.js'

import type { AlertStaff } from './alert-staff.js'
import type { PushGateway } from '@/modules/notification/application/ports/push-gateway.js'
import type {
  AlertReach,
  AlertReachQuery,
} from '@/modules/notification/application/queries/alert-reach.js'
import type { PharmacyAlerts } from '@/modules/pharmacy/index.js'

const MORNING = new Date('2027-01-09T06:00:00.000Z')
const EVENING = new Date('2027-01-09T14:00:00.000Z')
const NIGHT = new Date('2027-01-09T19:00:00.000Z')

function fakes({ serverKey = 'key' }: { readonly serverKey?: string | null } = {}) {
  const open = new Map<string, Date>()
  const states = new Map<string, AlertReach>()
  const failing = new Set<string>()
  const checked: string[] = []
  const told: string[][] = []
  const clock = { now: MORNING }
  const pharmacies: Partial<PharmacyAlerts> = {
    listOpen: async () => [...open].map(([id, since]) => ({ id, number: 1, since, until: NIGHT })),
  }
  const staff: Partial<AlertStaff> = {
    about: async (work, until) => {
      if (failing.has(work.pharmacyId)) throw new Error('The database is busy')
      if (work.kind !== 'check') throw new Error('This is not a check')
      checked.push(`${work.pharmacyId} ${work.dueAt.toISOString()} to ${until.toISOString()}`)
    },
  }
  const reach: Partial<AlertReachQuery> = { all: async () => new Map(states) }
  const handler = new CheckAlertsHandler(
    pharmacies as PharmacyAlerts,
    staff as AlertStaff,
    reach as AlertReachQuery,
    { serverKey } as PushGateway,
    { current: async () => DEFAULT_PARAMETERS, at: async () => DEFAULT_PARAMETERS },
    { now: async () => clock.now },
    fakeTransactions(),
    {
      publish: async (audiences) => void told.push([...audiences]),
      publishToEveryone: async () => undefined,
    },
  )
  return { handler, open, states, failing, checked, told, clock }
}

it('FR-NOT-015 checks a pharmacy once for each opening', async () => {
  const { handler, open, checked, clock } = fakes()
  open.set('one', MORNING)
  await handler.execute()
  await handler.execute()
  expect(checked).toEqual([`one ${MORNING.toISOString()} to ${NIGHT.toISOString()}`])
  // Closed for lunch, and open again.
  clock.now = EVENING
  open.set('one', EVENING)
  await handler.execute()
  expect(checked).toHaveLength(2)
})

it('one that fails does not hold up the others, and is tried again', async () => {
  const { handler, open, failing, checked } = fakes()
  open.set('one', MORNING).set('two', MORNING)
  failing.add('one')
  await expect(handler.execute()).rejects.toThrow('The database is busy')
  expect(checked).toEqual([expect.stringMatching(/^two /u)])
  failing.clear()
  await handler.execute()
  expect(checked).toEqual([expect.stringMatching(/^two /u), expect.stringMatching(/^one /u)])
})

it('FR-PHA-037 open pages hear of each change, also of the first state after a start, and nothing else', async () => {
  const { handler, states, told } = fakes()
  const round = async (state: AlertReach | 'closed'): Promise<string[][]> => {
    told.length = 0
    if (state === 'closed') states.delete('one')
    else states.set('one', state)
    await handler.execute()
    return [...told]
  }
  const news = [['pharmacy:one']]
  // The server was away at the opening. A page that came back first has read `silent`.
  expect(await round('unknown')).toEqual(news)
  expect(await round('unknown')).toEqual([])
  expect(await round('works')).toEqual(news)
  expect(await round('silent')).toEqual(news)
  expect(await round('silent')).toEqual([])
  expect(await round('none')).toEqual(news)
  expect(await round('closed')).toEqual(news)
  expect(await round('closed')).toEqual([])
  // NFR-SEC-10: news makes an open page ask, which counts as somebody at work.
  for (const state of ['works', 'unknown'] as const) {
    expect(await round(state)).toEqual(news)
    expect(await round('closed')).toEqual([])
  }
})

it('a server that sends no alerts checks nothing', async () => {
  const { handler, open, checked } = fakes({ serverKey: null })
  open.set('one', MORNING)
  await handler.execute()
  expect(checked).toEqual([])
})
