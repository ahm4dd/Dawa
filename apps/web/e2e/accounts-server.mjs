// Starts a server with real sign-in and an empty database, as the authors do on the first day:
// first the command that invites an administrator, then the server.
import { execFile, spawn } from 'node:child_process'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'

const DATA_DIR = await mkdtemp(join(tmpdir(), 'dawa-accounts-'))
const env = { ...process.env, DATA_DIR }
const { stdout } = await promisify(execFile)(
  process.execPath,
  ['../api/dist/cli/invite-administrator.js', 'Shilan'],
  { env },
)
await writeFile('.first-invitation', /https?:\S+/u.exec(stdout)?.[0] ?? '')

const server = spawn(process.execPath, ['../api/dist/main.js'], { env, stdio: 'inherit' })
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal))
server.on('exit', (code) => process.exit(code ?? 0))
