// The demo, together with a door that only this test has: what an administrator otherwise does with
// `pnpm pharmacy` on the server. The embedded database allows no second program beside the server.
/* oxlint-disable import/no-relative-parent-imports -- the server as it was built */
import { createServer } from 'node:http'
import process from 'node:process'

import { readSettings } from '../../api/dist/app/config/settings.js'
import { createApp } from '../../api/dist/create-app.js'
import {
  ChangeHoursHandler,
  DecideOnPharmacyHandler,
} from '../../api/dist/modules/pharmacy/index.js'

const settings = readSettings(process.env)
const app = await createApp(settings)
await app.listen(settings.port, settings.host)

const door = createServer(async (request, response) => {
  const parts = []
  for await (const part of request) parts.push(part)
  const { number, hours, ...asked } = JSON.parse(Buffer.concat(parts).toString())
  try {
    const store = { store: true }
    const name = 'Demo administrator'
    const outcome = hours
      ? await app.get(ChangeHoursHandler).execute(name, number, hours, store)
      : await app.get(DecideOnPharmacyHandler).execute(name, number, asked, store)
    response.end(JSON.stringify(outcome))
  } catch (error) {
    response.writeHead(500).end(String(error))
  }
})
door.listen(Number(process.env.DOOR_PORT), '127.0.0.1')
