import { expect, it } from 'vitest'

import { PushFailure } from '@/modules/notification/application/ports/push-failure.js'
import { fakeDelivery } from '@/modules/notification/application/testing/notification-fakes.js'

it('FR-NOT-011 sends the receipt with the alert, and writes down that it is sent', async () => {
  const { handler, steps } = fakeDelivery({})
  await handler.execute('alert')
  expect(steps).toEqual(['take hash-1', 'send test token-1 for 120 s', 'sent'])
})

it('sends nothing if nothing is left to send', async () => {
  const { handler, steps } = fakeDelivery({ isReady: false })
  await handler.execute('alert')
  expect(steps).toEqual(['take hash-1'])
})

it('sends nothing in the last moment of an alert', async () => {
  const { handler, steps } = fakeDelivery({ now: '2027-01-09T12:02:00.000Z' })
  await handler.execute('alert')
  expect(steps).toEqual(['take hash-1'])
})

it('FR-NOT-013 marks a device as broken that the push service does not know any more', async () => {
  const { handler, steps } = fakeDelivery({ send: async () => 'gone' })
  await handler.execute('alert')
  expect(steps.slice(1)).toEqual(['broken phone', 'failed gone'])
})

it('FR-NOT-012 writes down a failure, and lets the queue try again', async () => {
  const failure = new PushFailure('503')
  const { handler, steps } = fakeDelivery({
    send: async () => {
      throw failure
    },
  })
  await expect(handler.execute('alert')).rejects.toBe(failure)
  expect(steps.slice(1)).toEqual(['failed 503'])
})

it('never writes down the text of another error, which could hold an address', async () => {
  const { handler, steps } = fakeDelivery({
    send: async () => {
      throw new Error('https://push.example/secret')
    },
  })
  await expect(handler.execute('alert')).rejects.toThrow('secret')
  expect(steps.slice(1)).toEqual(['failed unexpected'])
})
