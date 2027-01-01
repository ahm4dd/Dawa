import 'reflect-metadata'
import { readSettings } from '@/app/config/settings.js'
import { ParameterService } from '@/modules/administration/index.js'

import { openCommand, stop } from './open-command.js'
import { explain, readCommand, runCommand } from './parameter-command.js'

import type { Input } from './parameter-command.js'

function readInput(): Input {
  try {
    return readCommand(process.argv.slice(2))
  } catch (error) {
    return stop(error instanceof Error ? error.message : String(error))
  }
}

/** `pnpm parameters`: the same as the page of the administrators, for who can run commands on the server. */
const asked = readInput()
const app = await openCommand(readSettings(process.env))
try {
  const lines = await runCommand(app.get(ParameterService), asked)
  process.stdout.write(`\n${lines.map((line) => `  ${line}\n`).join('')}\n`)
} catch (error) {
  process.stderr.write(`${explain(error)}\n`)
  process.exitCode = 1
} finally {
  await app.close()
}
