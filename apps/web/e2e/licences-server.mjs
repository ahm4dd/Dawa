// The demo, together with a door that only this test has: what an administrator otherwise does with
// `pnpm pharmacy` on the server, and time that passes at once. The embedded database allows no second program beside the server.
/* oxlint-disable import/no-relative-parent-imports -- the server as it was built */
import { createServer } from 'node:http'
import process from 'node:process'

import { Database } from '../../../packages/database/src/index.ts'
import { readSettings } from '../../api/dist/app/config/settings.js'
import { createApp } from '../../api/dist/create-app.js'
import {
  ChangeHoursHandler,
  DecideOnPharmacyHandler,
} from '../../api/dist/modules/pharmacy/index.js'

const settings = readSettings(process.env)
const app = await createApp(settings)
await app.listen(settings.port, settings.host)

/** All reservations and their requests were made that much earlier. */
async function passTime(minutes) {
  const { current } = app.get(Database)
  const by = `interval '${Number(minutes)} minutes'`
  await current.execute(`
    UPDATE discovery.request
    SET created_at = created_at - ${by}, submitted_at = submitted_at - ${by},
        expires_at = expires_at - ${by}`)
  await current.execute(`UPDATE discovery.broadcast SET answer_until = answer_until - ${by}`)
  await current.execute(`UPDATE discovery.response SET created_at = created_at - ${by}`)
  await current.execute(`
    UPDATE reservation.reservation
    SET created_at = created_at - ${by}, confirm_by = confirm_by - ${by},
        confirmed_at = confirmed_at - ${by}, expires_at = expires_at - ${by},
        remind_at = remind_at - ${by}`)
  return {}
}

const door = createServer(async (request, response) => {
  const parts = []
  for await (const part of request) parts.push(part)
  const { minutes, number, hours, ...asked } = JSON.parse(Buffer.concat(parts).toString())
  try {
    const store = { store: true }
    const name = 'Demo administrator'
    const outcome = minutes
      ? await passTime(minutes)
      : hours
        ? await app.get(ChangeHoursHandler).execute(name, number, hours, store)
        : await app.get(DecideOnPharmacyHandler).execute(name, number, asked, store)
    response.end(JSON.stringify(outcome))
  } catch (error) {
    response.writeHead(500).end(String(error))
  }
})
door.listen(Number(process.env.DOOR_PORT), '127.0.0.1')
