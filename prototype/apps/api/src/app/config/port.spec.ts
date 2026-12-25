import { createServer } from 'node:net'

import { expect, it } from 'vitest'

import { assertPortIsFree } from './port.js'

import type { AddressInfo } from 'node:net'

it('says that the demo may already be running', async () => {
  const other = createServer()
  await new Promise<void>((resolve) => {
    other.listen(0, '127.0.0.1', resolve)
  })
  const { port } = other.address() as AddressInfo
  await expect(assertPortIsFree(port, '127.0.0.1')).rejects.toThrow('already running')

  await new Promise((resolve) => {
    other.close(resolve)
  })
  await expect(assertPortIsFree(port, '127.0.0.1')).resolves.toBeUndefined()
})
