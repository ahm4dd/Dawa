import { describe, expect, it } from 'vitest'

import { failureOf } from './failure.js'

describe('NFR-OBS-06 what the log says about an error', () => {
  it('takes the error of the database and not the one with the values of the query', () => {
    const cause = Object.assign(new Error('INV-05: one answer'), {
      code: 'P0001',
      detail: 'Key (phone)=(0770) exists',
    })
    const failure = failureOf(new Error('Failed query … params: 0770', { cause }))
    expect(failure).toMatchObject({ type: 'Error', code: 'P0001', message: 'INV-05: one answer' })
    expect(JSON.stringify(failure)).not.toContain('0770')
  })

  it('leaves out a message that repeats a value', () => {
    const wrongValue = Object.assign(new Error('invalid input syntax: "0770"'), { code: '22P02' })
    const query = Object.assign(new Error('Failed query … params: 0770'), { params: ['0770'] })
    for (const error of [wrongValue, query]) {
      expect(failureOf(error).message).toBeUndefined()
      expect(JSON.stringify(failureOf(error))).not.toContain('0770')
      expect(failureOf(error).stack).toContain('at ')
    }
  })

  it('says of something that is no error only what it is', () => {
    expect(failureOf('0770')).toEqual({ type: 'string', stack: '' })
  })
})
