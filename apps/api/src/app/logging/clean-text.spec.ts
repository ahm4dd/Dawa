import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { cleanText } from './clean-text.js'

describe('NFR-OBS-06 text in the log', () => {
  it.each([
    '07701234567',
    '7701234567',
    '+9647701234567',
    '0770 123 45 67',
    '+964 (770) 123-4567',
    '0533201267',
    '0770.123.4567',
    '0770/1234567',
    '٠٧٧٠١٢٣٤٥٦٧',
    '۰۷۷۰۱۲۳۴۵۶۷',
  ])('NFR-PRIV-04 keeps only the last two digits of %s', (phone) => {
    const [seven = ''] = phone.slice(-1)
    expect(cleanText(`calls ${phone}.`)).toBe(`calls •••${phone.slice(-2, -1)}${seven}.`)
  })

  it('takes out IDs and the values of a query', () => {
    expect(cleanText(`session of user ${randomUUID()} failed`)).toBe('session of user <id> failed')
    expect(cleanText('Saving failed: Failed query: select $1\nparams: insulin')).toBe(
      'Saving failed: Failed query',
    )
  })

  it('takes out what somebody searched for', () => {
    expect(cleanText('Sent twice in "/v1/medicines?text=insulin&form=x".')).toBe(
      'Sent twice in "/v1/medicines?…".',
    )
  })

  it('leaves an ordinary text alone', () => {
    const text = 'Mapped {/v1/pharmacies/:pharmacyId, GET} route, 40P01, 2026-12-27T07:01:23.456Z'
    expect(cleanText(text)).toBe(text)
  })
})
