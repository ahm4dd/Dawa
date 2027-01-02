import 'reflect-metadata'
import { assertPortIsFree } from '@/app/config/port.js'
import { readSettings } from '@/app/config/settings.js'
import { writeCrashesToLog } from '@/app/logging/start-log.js'

import { createApp } from './create-app.js'

writeCrashesToLog()
const settings = readSettings(process.env)
await assertPortIsFree(settings.port, settings.host)
const app = await createApp(settings)
await app.listen(settings.port, settings.host)

process.stdout.write(
  settings.demo
    ? `\n  Dawa demo (invented pharmacies and patients)\n  Open http://localhost:${settings.port}/demo\n\n`
    : `\n  Dawa\n  Open ${settings.origins.patient}\n\n`,
)
