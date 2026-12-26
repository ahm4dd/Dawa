import { describe, expect, it } from 'vitest'

import { csvLine } from './csv.js'

describe('a line of the export', () => {
  it('keeps commas, quotes, lines and empty values apart', () => {
    const time = new Date('2026-12-26T10:00:00Z')
    expect(csvLine([1, time, null, undefined, 'a,b', 'say "hi"', 'two\nlines'])).toBe(
      '1,2026-12-26T10:00:00.000Z,,,"a,b","say ""hi""","two\nlines"\r\n',
    )
    expect(csvLine([{ state: 'OPEN' }])).toBe('"{""state"":""OPEN""}"\r\n')
  })

  it.each(['=1+1', '+964', '-1', '@name'])('does not let %s become a formula', (text) => {
    expect(csvLine([text])).toBe(`'${text}\r\n`)
  })
})
