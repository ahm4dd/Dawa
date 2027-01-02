import { describe, expect, it } from 'vitest'

import { assertInIraq } from './papers.js'

describe('FR-PHA-001 the place of a pharmacy', () => {
  it.each([
    ['in the middle of Sulaymaniyah', 35.56, 45.43],
    ['in the south', 30.5, 47.8],
    ['at the edge', 29, 48.7],
  ])('may be %s', (_, latitude, longitude) => {
    expect(() => assertInIraq({ latitude, longitude })).not.toThrow()
  })

  it.each([
    ['with the longitude first', 45.43, 35.56],
    ['in another country', 52.5, 13.4],
    ['a little too far south', 28.99, 45],
    ['a little too far east', 35, 48.71],
  ])('is refused %s', (_, latitude, longitude) => {
    expect(() => assertInIraq({ latitude, longitude })).toThrow('not in Iraq')
  })
})
