import 'reflect-metadata'
import { readSettings } from '@/app/config/settings.js'

import { openCommand, stop } from './open-command.js'
import { explain, readCommand, runCommand, servicesOf } from './pharmacy-command.js'

import type { Input } from './pharmacy-command.js'

function readInput(): Input {
  try {
    return readCommand(process.argv.slice(2))
  } catch (error) {
    return stop(error instanceof Error ? error.message : String(error))
  }
}

/** `pnpm pharmacy`: registers and corrects papers, and decides when nobody can sign in (SRS F.3). */
const asked = readInput()
const app = await openCommand(readSettings(process.env))
try {
  const lines = await runCommand(servicesOf(app), asked)
  process.stdout.write(`\n${lines.map((line) => `  ${line}\n`).join('')}\n`)
} catch (error) {
  process.stderr.write(`${explain(error)}\n`)
  process.exitCode = 1
} finally {
  await app.close()
}
