import { expect, it } from 'vitest'

import { failureOf } from '@/app/logging/failure.js'

import { asError } from './as-error.js'

const copyOf = (error: Error) => ({ ...error, message: error.message, stack: error.stack })

it('NFR-OBS-06 the log says why the queue cannot reach the database', () => {
  const error = Object.assign(new Error('connect refused'), { code: 'ECONNREFUSED' })
  const failure = failureOf(asError(copyOf(error)))
  expect(failure).toMatchObject({ code: 'ECONNREFUSED', message: 'connect refused' })
  expect(failure.stack).toContain('as-error.spec.ts')
})

it('NFR-OBS-06 the copy of a query error still says nothing about its values', () => {
  const error = Object.assign(new Error('Failed: Zorvaqil'), { params: ['Zorvaqil'] })
  expect(JSON.stringify(failureOf(asError(copyOf(error))))).not.toContain('Zorvaqil')
})

it('leaves everything else as it is', () => {
  const error = new Error('whole')
  expect(asError(error)).toBe(error)
  expect(asError('text')).toBe('text')
})
