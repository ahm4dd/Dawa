import { describe, expect, it } from 'vitest'

import { failureOf } from './failure.js'
import { toLogLine } from './log-line.js'

const SECRET = 'insulin 0770 patient@example'
const query = (): Error =>
  Object.assign(new Error(`Failed query: select $1\nparams: ${SECRET}`), {
    params: [SECRET],
    cause: Object.assign(new Error('no connection'), { code: '08006', detail: SECRET }),
  })

function notJson(): unknown {
  try {
    return JSON.parse(SECRET)
  } catch (error) {
    return error
  }
}

describe('NFR-OBS-06 a line of the log', () => {
  it.each([
    ['an error alone', query(), undefined],
    ['an error in a line', { err: query() }, undefined],
    ['the text of an error', {}, query().message],
    ['a stack in the place of the module', { module: query().stack }, 'Stopping'],
    ['an object that looks like an error', { err: { detail: SECRET, params: [SECRET] } }, 'x'],
    ['a stack that has the text in it', { err: { stack: query().stack, type: SECRET } }, 'x'],
    ['text that is no JSON', notJson(), undefined],
    ['a field that nobody has allowed', { patient: SECRET, body: { SECRET } }, 'x'],
    ['an address instead of a route', { route: `/v1/medicines?text=${SECRET}` }, 'x'],
    ['something that is no text', {}, { SECRET }],
  ])('holds no value: %s', (_, given, text) => {
    const line = JSON.stringify(toLogLine(given, text))
    for (const part of SECRET.split(' ')) expect(line).not.toContain(part)
  })

  it('keeps what helps to find a mistake', () => {
    const line = { module: 'Errors', msg: 'Unexpected error', err: failureOf(query()) }
    expect(toLogLine(line, undefined)).toMatchObject({
      module: 'Errors',
      msg: 'Unexpected error',
      err: { type: 'Error', code: '08006', message: 'no connection' },
    })
  })
})
