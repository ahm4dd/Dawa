import { mkdir, readFile, writeFile } from 'node:fs/promises'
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
  const made = JSON.stringify(generateVAPIDKeys())
  await mkdir(dirname(file), { recursive: true })
  // If it is there already, also because another server was faster, that one counts.
  await writeFile(file, made, { flag: 'wx', mode: 0o600 }).catch((error: unknown) => {
    if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error
  })
  const { publicKey, privateKey } = JSON.parse(await readFile(file, 'utf8')) as Partial<PushKeys>
  if (!publicKey || !privateKey) throw new Error(`There are no keys for alerts in ${file}`)
  return { publicKey, privateKey }
}
