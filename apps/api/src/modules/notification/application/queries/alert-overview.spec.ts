import { describe, expect, it } from 'vitest'

import { AlertOverviewQuery } from './alert-overview.js'

import type { AlertOverviewReader } from '@/modules/notification/application/ports/alert-overview-reader.js'
import type { PushGateway } from '@/modules/notification/application/ports/push-gateway.js'

const counts = { arrived: 1, failed: 2, silent: 3, brokenDevices: 4 }

describe('FR-ADM-008 whether this server sends alerts', () => {
  it.each([
    ['our key', true],
    [null, false],
  ])('with %s: %s', async (serverKey, isOn) => {
    const asked: (string | null)[] = []
    const reader: AlertOverviewReader = {
      lastDay: async (key) => {
        asked.push(key)
        return counts
      },
    }
    const query = new AlertOverviewQuery(reader, { serverKey } as PushGateway)
    expect(await query.lastDay()).toEqual({ isOn, ...counts })
    expect(asked).toEqual([serverKey])
  })
})
