import { randomUUID } from 'node:crypto'
import { link, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

import { generateVAPIDKeys } from 'web-push'

export interface PushKeys {
  readonly publicKey: string
  readonly privateKey: string
}

/**
 * With these keys the push services know us. They are made once and then stay: with other keys,
 * every browser would have to subscribe again. Without a file, they last as long as the server.
 */
export async function findPushKeys(file: string | undefined): Promise<PushKeys> {
  if (file === undefined) return generateVAPIDKeys()
  await mkdir(dirname(file), { recursive: true })
  // Written beside it and then put there whole, so that nobody reads half a file.
  const made = `${file}.${randomUUID()}`
  await writeFile(made, JSON.stringify(generateVAPIDKeys()), { mode: 0o600 })
  try {
    await link(made, file)
  } catch (error) {
    // If it is there already, also because another server was faster, that one counts.
    if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error
  } finally {
    await rm(made)
  }
  const { publicKey, privateKey } = JSON.parse(await readFile(file, 'utf8')) as Partial<PushKeys>
  if (!publicKey || !privateKey) throw new Error(`There are no keys for alerts in ${file}`)
  return { publicKey, privateKey }
}
