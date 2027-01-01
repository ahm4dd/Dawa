import { describe, expect, it } from 'vitest'

import { fakeTime, fakeTransactions } from '@/shared-kernel/testing/kernel-fakes.js'

import { CheckTypedNameHandler } from './check-typed-name.handler.js'

const AT = '2027-01-09T12:00:00.000Z'
const SEEN = { key: 'zorvaqil', isReported: false }

const makeHandler = (waits: boolean) => {
  const checked: unknown[] = []
  const names = {
    waiting: async () => [],
    markChecked: async (...args: unknown[]) => {
      checked.push(args)
      return waits
    },
  }
  return { handler: new CheckTypedNameHandler(names, fakeTransactions(), fakeTime(AT)), checked }
}

describe('FR-CAT-021 CheckTypedNameHandler', () => {
  it('says who has looked at the name, and when', async () => {
    const { handler, checked } = makeHandler(true)
    await handler.execute('admin-1', SEEN)
    expect(checked).toEqual([[SEEN, 'admin-1', new Date(AT)]])
  })

  it('refuses what does not wait any more', async () => {
    const { handler } = makeHandler(false)
    await expect(handler.execute('admin-1', SEEN)).rejects.toMatchObject({
      code: 'wrong-state',
    })
  })
})
