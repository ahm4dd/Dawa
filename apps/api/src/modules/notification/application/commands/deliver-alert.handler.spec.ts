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

const request = { kind: 'request', requestId: 'request', pharmacyId: 'pharmacy' } as const
const reservation = {
  kind: 'reservation',
  reservationId: 'reservation',
  pharmacyId: 'pharmacy',
} as const

it.each([
  [request, 'send request at 3 token-1 for 120 s'],
  [reservation, 'send reservation at 3 token-1 for 120 s'],
])('INV-20 a %o says only what it is, and where', async (about, sent) => {
  const { handler, steps } = fakeDelivery({ about })
  await handler.execute('alert')
  expect(steps).toEqual(['take hash-1', sent, 'sent'])
})

it.each([
  ['the request is over', request, { until: undefined }],
  ['the reservation is decided', reservation, { until: undefined }],
  ['the pharmacy is closed or paused', request, { takesRequests: false }],
  ['the person does not work there any more', request, { staff: [] }],
  ['the person does not work there any more', reservation, { staff: [] }],
])('FR-NOT-032 when %s, it is written down and not sent', async (_why, about, facts) => {
  const { handler, steps } = fakeDelivery({ about, facts })
  await handler.execute('alert')
  expect(steps).toEqual(['take hash-1', 'failed not needed'])
})

it('FR-NOT-031 a pause does not hold up a reservation', async () => {
  const { handler, steps } = fakeDelivery({ about: reservation, facts: { takesRequests: false } })
  await handler.execute('alert')
  expect(steps.at(-1)).toBe('sent')
})
