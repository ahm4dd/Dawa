import { expect, it } from 'vitest'

import { describeDevice } from './device.js'

it.each([
  ['Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/143.0 Mobile Safari/537.36', 'Chrome, Android'],
  [
    'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Version/26.0 Safari/604.1',
    'Safari, iPhone',
  ],
  ['Mozilla/5.0 (Windows NT 10.0) Chrome/143.0 Safari/537.36 Edg/143.0', 'Edge, Windows'],
  ['Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0', 'Firefox, Linux'],
  ['curl/8.0', undefined],
  ['', undefined],
  [undefined, undefined],
])('names the device but keeps nothing else: %s', (userAgent, name) => {
  expect(describeDevice(userAgent)).toBe(name)
})
