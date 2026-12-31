import { expect, it } from 'vitest'

import { isApplePhone } from './install'

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15'
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile'

it('OE-01 an iPhone and an iPad get their own steps', () => {
  expect(isApplePhone({ userAgent: IPHONE, maxTouchPoints: 5 })).toBe(true)
  expect(isApplePhone({ userAgent: MAC, maxTouchPoints: 5 })).toBe(true)
  expect(isApplePhone({ userAgent: MAC, maxTouchPoints: 0 })).toBe(false)
  expect(isApplePhone({ userAgent: ANDROID, maxTouchPoints: 5 })).toBe(false)
})
