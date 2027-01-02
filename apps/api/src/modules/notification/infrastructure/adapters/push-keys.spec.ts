import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

import { findPushKeys } from './push-keys.js'

let folder = ''
beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'dawa-keys-'))
})
afterAll(async () => rm(folder, { recursive: true, force: true }))

it('makes the keys once, also for two servers that start together, and only for their owner', async () => {
  const file = join(folder, 'new', 'keys.json')
  const [first, second] = await Promise.all([findPushKeys(file), findPushKeys(file)])
  expect(second).toEqual(first)
  expect(await findPushKeys(file)).toEqual(first)
  expect(first.publicKey).toHaveLength(87)
  const { mode } = await stat(file)
  expect(mode & 0o777).toBe(0o600)
})

it('without a file, the keys last as long as the server', async () => {
  const [first, second] = await Promise.all([findPushKeys(undefined), findPushKeys(undefined)])
  expect(second).not.toEqual(first)
})

it('does not go on with a file that has no keys', async () => {
  const file = join(folder, 'broken.json')
  await writeFile(file, '{}')
  await expect(findPushKeys(file)).rejects.toThrow('There are no keys')
})
