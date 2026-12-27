import { expect, it } from 'vitest'

import {
  fakeActingAs,
  fakeParameters,
  fakeTransactions,
} from '@/modules/discovery/application/testing/discovery-fakes.js'

import { ForgetTypedNamesHandler } from './forget-typed-names.handler.js'

import type { RequestRepository } from '@/modules/discovery/application/ports/request.repository.js'

it('P-69 forgets typed names after the days of the parameter, as the system', async () => {
  const days: number[] = []
  const requests = {
    forgetTypedNames: async (after: number) => {
      days.push(after)
    },
  } as unknown as RequestRepository
  const acting = fakeActingAs()
  await new ForgetTypedNamesHandler(
    requests,
    fakeParameters({ typedNameDays: 9 }),
    fakeTransactions(),
    acting,
  ).execute()
  expect(days).toEqual([9])
  expect(acting.counts.system).toBe(1)
})
