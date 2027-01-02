// Starts a server with real sign-in and an empty database, as the authors do on the first day:
// first the command that invites an administrator, then the server.
import { execFile, spawn } from 'node:child_process'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'

// Always the same folder, emptied at the start: Playwright kills this program, so it cannot tidy up at
// the end, and each database takes 66 MB. Two runs at once are impossible anyway, for their ports.
const DATA_DIR = join(tmpdir(), 'dawa-accounts')
await rm(DATA_DIR, { recursive: true, force: true })
await mkdir(DATA_DIR, { mode: 0o700 })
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
