import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'

import { AppModule } from '@/app/app.module.js'
import { assertPortIsFree } from '@/app/config/port.js'
import { readSettings } from '@/app/config/settings.js'
import { Addresses, InvitationService } from '@/modules/identity/index.js'

/** `pnpm invite:administrator "Name"`: only who can run commands on the server can do this. */
const name = process.argv.slice(2).join(' ').trim()
if (!name || name.length > 60) {
  process.stderr.write('Usage: pnpm invite:administrator "Name"\n')
  process.exit(1)
}
const settings = readSettings(process.env)
if (settings.demo) {
  process.stderr.write('The demo has no accounts. Run this without DEMO=on.\n')
  process.exit(1)
}
// Two programs in one folder of the embedded database would damage it.
if (!settings.databaseUrl) await assertPortIsFree(settings.port, settings.host)
const app = await NestFactory.createApplicationContext(AppModule.with(settings), {
  logger: ['error', 'warn'],
  abortOnError: false,
})
const { code, kind, expiresAt } = await app.get(InvitationService).inviteAdministrator(name)
const link = app.get(Addresses).joinLink(kind, code)
process.stdout.write(
  `\n  Invitation for ${name}, administrator\n  Code  ${code}\n  Link  ${link}\n  Works once, until ${expiresAt.toISOString()}\n\n`,
)
await app.close()
