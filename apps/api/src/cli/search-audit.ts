import 'reflect-metadata'
import { open } from 'node:fs/promises'
import { parseArgs } from 'node:util'

import { z } from 'zod'

import { readSettings } from '@/app/config/settings.js'
import { AuditService } from '@/modules/audit/index.js'

import { openCommand, stop } from './open-command.js'

const USAGE = `Usage: pnpm audit:search --as "Your name" --out file.csv [conditions]

  --as       the name of your administrator account; the search itself is recorded
  --out      the new file; an existing one is never overwritten
  --from     2026-12-01 or 2026-12-01T08:00:00Z, in UTC
  --until    the same, not included
  --person   the ID of an account: what this person did, and what was done to the account
  --entity   request, reservation, pharmacy, staff, account, invitation, passkey or audit
  --id       the ID of that entity
  --action   created, changed, removed, signed-in, sign-in-refused, …`

const time = z.union([z.iso.date(), z.iso.datetime()]).transform((text) => new Date(text))
const input = z.strictObject({
  as: z.string().min(1),
  out: z.string().min(1),
  from: time.optional(),
  until: time.optional(),
  person: z.uuid().optional(),
  entity: z.string().optional(),
  id: z.string().optional(),
  action: z.string().optional(),
})

function readInput(): z.infer<typeof input> {
  try {
    const options = Object.fromEntries(
      Object.keys(input.shape).map((name) => [name, { type: 'string' as const }]),
    )
    return input.parse(parseArgs({ options }).values)
  } catch (error) {
    const reason = error instanceof z.ZodError ? z.prettifyError(error) : String(error)
    return stop(`${reason}\n\n${USAGE}`)
  }
}

/** `pnpm audit:search`: only who can run commands on the server can do this (FR-AUD-005). */
const { as, out, entity, id, ...conditions } = readInput()
// Made before anything is read, and only for the person who runs this.
const file = await open(out, 'wx', 0o600).catch((error: unknown) => stop(String(error)))
const app = await openCommand(readSettings(process.env))
try {
  const search = { ...conditions, entityType: entity, entityId: id }
  for await (const part of app.get(AuditService).export(as, search)) await file.write(part)
  process.stdout.write(`\n  Written to ${out}\n\n`)
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
} finally {
  await file.close()
  await app.close()
}
