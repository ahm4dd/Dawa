import 'reflect-metadata'
import { readSettings } from '@/app/config/settings.js'
import { HoursService, LicenceService } from '@/modules/pharmacy/index.js'

import { openCommand, stop } from './open-command.js'
import { explain, readCommand, runCommand } from './pharmacy-command.js'

import type { Input } from './pharmacy-command.js'

function readInput(): Input {
  try {
    return readCommand(process.argv.slice(2))
  } catch (error) {
    return stop(error instanceof Error ? error.message : String(error))
  }
}

/** `pnpm pharmacy`: in the pilot, only who can run commands on the server decides (SRS F.2). */
const asked = readInput()
const app = await openCommand(readSettings(process.env))
try {
  const lines = await runCommand(
    { licences: app.get(LicenceService), hours: app.get(HoursService) },
    asked,
  )
  process.stdout.write(`\n${lines.map((line) => `  ${line}\n`).join('')}\n`)
} catch (error) {
  process.stderr.write(`${explain(error)}\n`)
  process.exitCode = 1
} finally {
  await app.close()
}
