import 'reflect-metadata'
import { readSettings } from '@/app/config/settings.js'
import { Addresses, InvitationService } from '@/modules/identity/index.js'

import { openCommand, stop } from './open-command.js'

/** `pnpm invite:administrator "Name"`: only who can run commands on the server can do this. */
const name = process.argv.slice(2).join(' ').trim()
if (!name || name.length > 60) stop('Usage: pnpm invite:administrator "Name"')
const settings = readSettings(process.env)
if (settings.demo) stop('The demo has no accounts. Run this without DEMO=on.')
const app = await openCommand(settings)
const { code, kind, expiresAt } = await app.get(InvitationService).inviteAdministrator(name)
const link = app.get(Addresses).joinLink(kind, code)
process.stdout.write(
  `\n  Invitation for ${name}, administrator\n  Code  ${code}\n  Link  ${link}\n  Works once, until ${expiresAt.toISOString()}\n\n`,
)
await app.close()
