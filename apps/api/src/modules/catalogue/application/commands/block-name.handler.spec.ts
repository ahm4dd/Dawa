import { describe, expect, it } from 'vitest'

import { fakeTime, fakeTransactions } from '@/shared-kernel/testing/kernel-fakes.js'

import { AllowNameHandler } from './allow-name.handler.js'
import { BlockNameHandler } from './block-name.handler.js'

import type { BlockedNameRepository } from '@/modules/catalogue/application/ports/blocked-name.repository.js'

const AT = '2027-01-09T12:00:00.000Z'

const fakeNames = ({ hits = false, wasBlocked = true } = {}) => {
  const blocked: unknown[] = []
  const allowed: unknown[] = []
  const names: BlockedNameRepository = {
    list: async () => [],
    block: async (name) => {
      blocked.push(name)
    },
    hitsOffered: async () => hits,
    allow: async (name) => {
      allowed.push(name)
      return wasBlocked
    },
  }
  return { names, blocked, allowed }
}

describe('FR-CAT-021 BlockNameHandler', () => {
  it('blocks the simplified name and keeps how and by whom it was written', async () => {
    const { names, blocked } = fakeNames()
    const handler = new BlockNameHandler(names, fakeTransactions(), fakeTime(AT))
    await handler.execute('admin-1', 'Zorva-Qil')
    expect(blocked).toEqual([
      { key: 'zorva qil', written: 'Zorva-Qil', by: 'admin-1', at: new Date(AT) },
    ])
  })

  it('refuses a name that a medicine of the list has', async () => {
    const { names } = fakeNames({ hits: true })
    const handler = new BlockNameHandler(names, fakeTransactions(), fakeTime())
    await expect(handler.execute('admin-1', 'Zorvaqil')).rejects.toMatchObject({
      code: 'name-not-blockable',
    })
  })

  it.each(['ab', 'a 1 b', '12345', '---', 'Tab', 'caps.', 'حبوب', 'حەب', 'tab box'])(
    'refuses "%s" before it asks anybody',
    async (name) => {
      const { names, blocked } = fakeNames()
      const handler = new BlockNameHandler(names, fakeTransactions(), fakeTime())
      await expect(handler.execute('admin-1', name)).rejects.toMatchObject({
        code: 'name-not-blockable',
      })
      expect(blocked).toEqual([])
    },
  )

  it('takes three letters', async () => {
    const { names, blocked } = fakeNames()
    await new BlockNameHandler(names, fakeTransactions(), fakeTime()).execute('admin-1', 'abc')
    expect(blocked).toHaveLength(1)
  })
})

describe('FR-CAT-021 AllowNameHandler', () => {
  it('takes the block back, and says who did it', async () => {
    const { names, allowed } = fakeNames()
    await new AllowNameHandler(names, fakeTransactions(), fakeTime(AT)).execute('admin-2', 'abc')
    expect(allowed).toEqual([{ key: 'abc', by: 'admin-2', at: new Date(AT) }])
  })

  it('refuses when no administrator blocks it any more', async () => {
    const { names } = fakeNames({ wasBlocked: false })
    const handler = new AllowNameHandler(names, fakeTransactions(), fakeTime())
    await expect(handler.execute('admin-2', 'abc')).rejects.toMatchObject({ code: 'wrong-state' })
  })
})
