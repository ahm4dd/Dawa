import { readdirSync, readFileSync } from 'node:fs'

import { expect, it } from 'vitest'

const FOLDER = new URL('.', import.meta.url)
const styles = readdirSync(FOLDER)
  .filter((name) => name.endsWith('.css'))
  .map((name) => ({ name, text: readFileSync(new URL(name, FOLDER), 'utf8') }))

/** The names in `tokens.css` that say how something moves. */
const curves = new Set(
  styles.flatMap(({ text }) =>
    [...text.matchAll(/(--[\w-]+):\s*(?:linear|cubic-bezier|steps)\(/gu)].map(([, name]) => name),
  ),
)

it('moves only with curves: with a colour in its place the browser ignores the whole rule', () => {
  const used = styles.flatMap(({ name, text }) =>
    // The first value after a time is the curve, for example "transform 0.4s var(--spring)".
    [...text.matchAll(/\d(?:ms|s) var\((--[\w-]+)\)/gu)].map(([, curve]) => ({ name, curve })),
  )
  expect(used.length).toBeGreaterThan(10)
  expect(used.filter(({ curve }) => !curves.has(curve))).toEqual([])
})
