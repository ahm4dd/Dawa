import { Logger } from '@nestjs/common'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { codeUnknown } from '@/modules/reservation/domain/aggregates/reservation.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

import { PickupAttempts } from './pickup-attempts.js'

import type { Attempt, WrongCodes } from '@/modules/reservation/application/ports/wrong-codes.js'
import type { ParameterSet, Parameters } from '@/shared-kernel/parameters.js'
import type { Time } from '@/shared-kernel/time.js'

const MEMBER = { accountId: 'staff-1', pharmacyId: 'pharmacy-1' }
const NOW = new Date('2027-01-09T12:00:00.000Z')
const OLDEST = new Date('2027-01-09T11:50:00.000Z')

/** Remembers what was counted and what was given back. */
function makeAttempts({ isFull = false } = {}) {
  const steps: string[] = []
  const wrongCodes: WrongCodes = {
    take: ({ accountId, since, most }: Attempt) => {
      steps.push(`take ${accountId} ${most} since ${since.toISOString()}`)
      return isFull ? { oldest: OLDEST } : undefined
    },
    giveBack: () => {
      steps.push('give back')
    },
    clear: () => {},
  }
  const parameters = {
    current: async () => ({ wrongCodes: 5 }) as ParameterSet,
  } as unknown as Parameters
  const time: Time = { now: async () => NOW }
  return { attempts: new PickupAttempts(wrongCodes, parameters, time), steps }
}

const TAKEN = 'take staff-1 5 since 2027-01-09T11:45:00.000Z'
const failWith = (error: Error) => async (): Promise<never> => {
  throw error
}

describe('FR-RES-021 PickupAttempts', () => {
  const warned = vi.spyOn(Logger.prototype, 'warn')
  beforeAll(() => {
    warned.mockImplementation(() => {})
  })
  afterAll(() => warned.mockRestore())

  it('gives a right code back, and passes it on as it is stored', async () => {
    const { attempts, steps } = makeAttempts()
    expect(await attempts.check(MEMBER, 'abc-def', async (code) => code)).toBe('ABCDEF')
    expect(steps).toEqual([TAKEN, 'give back'])
  })

  it('keeps a wrong code', async () => {
    const { attempts, steps } = makeAttempts()
    const check = attempts.check(MEMBER, 'ABCDEF', failWith(codeUnknown()))
    await expect(check).rejects.toMatchObject({ code: 'code-unknown' })
    expect(steps).toEqual([TAKEN])
  })

  it.each([
    ['a refusal for another reason', new DomainError('pharmacy-not-active', 'Not now')],
    ['a fault', new Error('The database is gone')],
  ])('gives back what failed because of %s', async (_, error) => {
    const { attempts, steps } = makeAttempts()
    await expect(attempts.check(MEMBER, 'ABCDEF', failWith(error))).rejects.toBe(error)
    expect(steps).toEqual([TAKEN, 'give back'])
  })

  it('does not count what can never be a code', async () => {
    const { attempts, steps } = makeAttempts()
    const check = attempts.check(MEMBER, 'ABC', async () => 'never')
    await expect(check).rejects.toMatchObject({ code: 'code-unknown' })
    expect(steps).toEqual([])
  })

  it('looks for nothing after too many, says until when, and names nobody in the log', async () => {
    const { attempts, steps } = makeAttempts({ isFull: true })
    const work = vi.fn(async () => 'never')
    await expect(attempts.check(MEMBER, 'ABCDEF', work)).rejects.toMatchObject({
      code: 'too-many-tries',
      help: { until: new Date('2027-01-09T12:05:00.000Z') },
    })
    expect(work).not.toHaveBeenCalled()
    expect(steps).toEqual([TAKEN])
    expect(warned).toHaveBeenCalledExactlyOnceWith('Too many wrong pickup codes')
  })
})
