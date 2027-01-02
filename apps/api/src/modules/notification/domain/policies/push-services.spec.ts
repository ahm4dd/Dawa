import { describe, expect, it } from 'vitest'

import { isPushService } from './push-services.js'

describe('T-26 alerts go only to the services of the browsers', () => {
  it.each([
    'https://fcm.googleapis.com/fcm/send/abc:def',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://wns2-par02p.notify.windows.com/w/?token=abc',
    'https://web.push.apple.com/abc',
  ])('knows %s', (endpoint) => {
    expect(isPushService(endpoint)).toBe(true)
  })

  it.each([
    'http://fcm.googleapis.com/fcm/send/abc',
    'https://fcm.googleapis.com:8443/fcm/send/abc',
    'https://fcm.googleapis.com.example.com/abc',
    'https://fcm.googleapis.com@example.com/abc',
    'https://me:secret@fcm.googleapis.com/abc',
    'https://evilpush.apple.com/abc',
    'https://push.apple.com/abc',
    'https://notify.windows.com.example/abc',
    'https://fcm.googleapis.com./abc',
    'https://127.0.0.1/abc',
    'https://[::1]/abc',
    'https://localhost/abc',
    'https://metadata.google.internal/abc',
    'file:///etc/passwd',
    'not an address',
    '',
  ])('refuses %s', (endpoint) => {
    expect(isPushService(endpoint)).toBe(false)
  })

  it('knows the service of the tests only when it was told', () => {
    const test = 'http://localhost:4180'
    expect(isPushService(`${test}/abc`)).toBe(false)
    expect(isPushService(`${test}/abc`, test)).toBe(true)
    expect(isPushService('http://localhost:4181/abc', test)).toBe(false)
    expect(isPushService('http://a:b@localhost:4180/abc', test)).toBe(false)
  })
})
