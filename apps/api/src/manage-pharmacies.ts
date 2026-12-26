import 'reflect-metadata'
import { parseArgs } from 'node:util'

import { z } from 'zod'

import { readSettings } from '@/app/config/settings.js'
import { LicenceService, REASONS } from '@/modules/pharmacy/index.js'

import { openCommand, stop } from './open-command.js'

import type { AskedDecision, RegisteredPharmacy } from '@/modules/pharmacy/index.js'

const USAGE = `Usage: pnpm pharmacy <what> [number] --as "Your name" [options] [--yes]

  list                                  every pharmacy with its licence
  register   --licence --authority --expires --phone --opens 08:00 --closes 22:00
             --address-ckb --address-ar --address-en
  verify     <number>                   you have compared the licence with the paper
  reject     <number> --reason          the registration is refused
  renew      <number> --expires [--licence] [--authority]
  suspend    <number> --reason          ends its reservations and tells the patients
  reinstate  <number>                   it takes part again
  deactivate <number>                   it leaves for good, which cannot be undone

  --as       the name of your administrator account, which is written into the record
  --expires  the last day of the licence, for example 2027-12-31
  --reason   licence-problem, owner-request, safety or other
  --yes      do it. Without it, you only see what would happen, for the other author to check

Give this pharmacy's own data only: nothing about patients.`

const text = z.string().trim().min(1)
const time = z.iso.time({ precision: -1 })
const reason = z
  .string()
  .transform((name) => name.toUpperCase().replaceAll('-', '_'))
  .pipe(z.enum(REASONS))
const given = { as: text, yes: z.boolean().default(false) }
const known = z.coerce.number().int().positive()

const input = z.discriminatedUnion('what', [
  z.strictObject({ what: z.literal('list') }),
  z.strictObject({
    'what': z.literal('register'),
    ...given,
    'licence': text,
    'authority': text,
    'expires': z.iso.date(),
    'phone': text,
    'opens': time,
    'closes': time,
    'address-ckb': text,
    'address-ar': text,
    'address-en': text,
  }),
  z.strictObject({
    what: z.literal('renew'),
    number: known,
    ...given,
    licence: text.optional(),
    authority: text.optional(),
    expires: z.iso.date(),
  }),
  z.strictObject({ what: z.enum(['reject', 'suspend']), number: known, ...given, reason }),
  z.strictObject({
    what: z.enum(['verify', 'reinstate', 'deactivate']),
    number: known,
    ...given,
  }),
])
type Input = z.infer<typeof input>
type DecisionInput = Exclude<Input, { what: 'list' | 'register' }>

const TEXTS = [
  'as',
  'licence',
  'authority',
  'expires',
  'phone',
  'opens',
  'closes',
  'address-ckb',
  'address-ar',
  'address-en',
  'reason',
]

function readInput(): Input {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: {
        yes: { type: 'boolean' },
        ...Object.fromEntries(TEXTS.map((name) => [name, { type: 'string' as const }])),
      },
    })
    const [what, number, ...more] = positionals
    if (more.length > 0) throw new Error(`Too much: ${more.join(' ')}`)
    return input.parse({ what, ...(number !== undefined && { number }), ...values })
  } catch (error) {
    const problem = error instanceof z.ZodError ? z.prettifyError(error) : String(error)
    return stop(`${problem}\n\n${USAGE}`)
  }
}

function toDecision(asked: DecisionInput): AskedDecision {
  switch (asked.what) {
    case 'renew': {
      const { licence: number, authority, expires } = asked
      return {
        to: 'renew',
        licence: { expiresOn: expires, ...(number && { number }), ...(authority && { authority }) },
      }
    }
    case 'reject':
    case 'suspend':
      return { to: asked.what, reason: asked.reason }
    default:
      return { to: asked.what }
  }
}

function show({ number, state, reason: why, licence, daysLeft, hasOwner }: RegisteredPharmacy) {
  const paper = licence
    ? `licence ${licence.number} from ${licence.authority}, until ${licence.expiresOn} (${daysLeft} days)`
    : 'no licence'
  return `Pharmacy ${number}: ${state}${why ? ` (${why})` : ''}, ${paper}${hasOwner ? '' : ', nobody has an account there yet'}`
}

async function run(licences: LicenceService, asked: Input): Promise<string[]> {
  if (asked.what === 'list') return (await licences.list()).map((pharmacy) => show(pharmacy))
  const store = asked.yes
  const last = store ? 'Done.' : 'Nothing was changed. Add --yes to do it.'
  if (asked.what === 'register') {
    const registered = await licences.register(
      asked.as,
      {
        licence: { number: asked.licence, authority: asked.authority, expiresOn: asked.expires },
        phone: asked.phone,
        opensAt: asked.opens,
        closesAt: asked.closes,
        addressCkb: asked['address-ckb'],
        addressAr: asked['address-ar'],
        addressEn: asked['address-en'],
      },
      { store },
    )
    return [show(registered), last]
  }
  const { changed, pharmacy, endedReservations } = await licences.decide(
    asked.as,
    asked.number,
    toDecision(asked),
    { store },
  )
  if (!changed) return [show(pharmacy), 'It was so already. Nothing was changed.']
  return [show(pharmacy), `Reservations that end: ${endedReservations}`, last]
}

/** `pnpm pharmacy`: in the pilot, only who can run commands on the server decides (SRS F.2). */
const asked = readInput()
const app = await openCommand(readSettings(process.env))
try {
  const lines = await run(app.get(LicenceService), asked)
  process.stdout.write(`\n${lines.map((line) => `  ${line}\n`).join('')}\n`)
} catch (error) {
  // A refusal by the database says more in its cause.
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error
  const message = cause instanceof Error ? cause.message : String(cause)
  process.stderr.write(
    message.includes('inv18') ? 'Another pharmacy has this licence\n' : `${message}\n`,
  )
  process.exitCode = 1
} finally {
  await app.close()
}
