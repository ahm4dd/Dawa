import { readFileSync } from 'node:fs'

import { expect, it } from 'vitest'

type Colour = readonly number[]

const tokens = readFileSync(new URL('tokens.css', import.meta.url), 'utf8')

/** The values of one theme. Only plain colours are read. */
function coloursOf(scheme: string): (name: string) => Colour {
  const [, block = ''] = tokens.split(`[data-mantine-color-scheme='${scheme}'] {`)
  const [own = ''] = block.split('}')
  return (name) => {
    const [, hex = ''] = new RegExp(`--${name}: #([0-9a-f]{6});`, 'u').exec(own) ?? []
    if (!hex) throw new Error(`${scheme} has no plain colour --${name}`)
    return [0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16))
  }
}

const light = (colour: Colour): number => {
  const [red = 0, green = 0, blue = 0] = colour.map((value) => {
    const part = value / 255
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

const contrast = (one: Colour, two: Colour): number => {
  const [low = 0, high = 0] = [light(one), light(two)].toSorted((a, b) => a - b)
  return (high + 0.05) / (low + 0.05)
}

/** Where the shadow of a floating bar ends, the ground is about this much darker. */
const SHADOW = 0.07

it('NFR-ACC-01 text on the ground stays readable in the shadow of a floating bar', () => {
  const weak = ['light', 'dark'].flatMap((scheme) => {
    const colour = coloursOf(scheme)
    const shaded = colour('ground').map((value) => value * (1 - SHADOW))
    return ['ink', 'ink-soft', 'accent', 'danger']
      .filter((name) => contrast(colour(name), shaded) < 4.5)
      .map((name) => `${scheme}: ${name}`)
  })
  expect(weak).toEqual([])
})
