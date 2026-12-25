import 'reflect-metadata'
import { readSettings } from '@/app/config/settings.js'

import { createApp } from './create-app.js'

const settings = readSettings(process.env)
const app = await createApp(settings)
await app.listen(settings.port, settings.host)

process.stdout.write(
  `\n  Dawa prototype (invented data only)\n  Open http://localhost:${settings.port}/demo\n\n`,
)
