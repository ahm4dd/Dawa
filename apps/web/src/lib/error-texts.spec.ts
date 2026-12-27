import { readFileSync } from 'node:fs'

import { problemCode } from '@dawa/contracts'
import { messagesIn } from '@dawa/i18n'
import { expect, it } from 'vitest'

import { ERROR_TEXTS } from './error-texts'

const guide = readFileSync(new URL('../../../../docs/guides/errors.md', import.meta.url), 'utf8')
const section = (title: string): string => guide.split(`## ${title}\n`)[1]?.split('\n## ')[0] ?? ''
const [server, app] = [section('Codes of the server'), section('Codes of the web app')]
/** Code and text: the first and the last cell of each line. */
const textsIn = (table: string): Record<string, string> =>
  Object.fromEntries(
    table
      .split('\n')
      .filter((line) => line.startsWith('| `'))
      .map((line) => line.split('|').map((cell) => cell.trim()))
      .map((cells) => [cells[1]?.replaceAll('`', '') ?? '', cells.at(-2) ?? '']),
  )

it('NFR-USE-04 every error has the text that docs/guides/errors.md shows', () => {
  const english = messagesIn('en')
  const shown = Object.entries(ERROR_TEXTS).map(([code, key]) => [code, key && english[key]])
  expect({ ...textsIn(server), ...textsIn(app) }).toEqual(Object.fromEntries(shown))
})

it('the guide knows which codes come from the server and which from the app', () => {
  expect(Object.keys(textsIn(server)).toSorted()).toEqual(problemCode.options.toSorted())
  expect(Object.keys(textsIn(app)).filter((code) => code in textsIn(server))).toEqual([])
})
