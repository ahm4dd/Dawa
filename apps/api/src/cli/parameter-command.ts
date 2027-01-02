import { parseArgs } from 'node:util'

import { z } from 'zod'

import type { ParameterRow, ParameterService } from '@/modules/administration/index.js'

const USAGE = `Usage: pnpm parameters list
       pnpm parameters set <parameter> <value> --as "Your name" --reason "Why" [--yes]

  list      every limit and time, with the values that are allowed (SRS Appendix B)
  set       for example: set P-04 90. What already runs keeps its deadline

  --as      the name of your administrator account, which is written into the record
  --reason  why, for whoever reads the record later. Nothing about patients
  --yes     do it. Without it, you only see what would happen`

const input = z.discriminatedUnion('what', [
  z.strictObject({ what: z.literal('list') }),
  z.strictObject({
    what: z.literal('set'),
    id: z.string().regex(/^p-\d+[a-z]*$/iu, 'Give a parameter like P-04'),
    value: z.string().regex(/^\d+$/u, 'Give a whole number').transform(Number),
    as: z.string().trim().min(1),
    reason: z.string().trim().min(3).max(300),
    yes: z.boolean().default(false),
  }),
])
export type Input = z.infer<typeof input>

/** Throws with a text for the person who has typed it. */
export function readCommand(args: readonly string[]): Input {
  try {
    const { values, positionals } = parseArgs({
      args: [...args],
      allowPositionals: true,
      options: {
        as: { type: 'string' },
        reason: { type: 'string' },
        yes: { type: 'boolean' },
      },
    })
    const [what, id, value, ...more] = positionals
    if (more.length > 0) throw new Error(`Too much: ${more.join(' ')}`)
    return input.parse({
      what,
      ...(id !== undefined && { id }),
      ...(value !== undefined && { value }),
      ...values,
    })
  } catch (error) {
    const problem = error instanceof z.ZodError ? z.prettifyError(error) : String(error)
    throw new Error(`${problem}\n\n${USAGE}`, { cause: error })
  }
}

const NAMES: Readonly<Record<string, string>> = {
  'P-03': 'how long a request is open',
  'P-04': 'how long a pharmacy keeps a medicine',
  'P-05': 'medicines in one request',
  'P-06': 'requests per patient in 24 hours',
  'P-07': 'open requests per patient',
  'P-08': 'time before the same medicines can be asked for again',
  'P-09': 'reservations per patient at the same time',
  'P-10a': 'medicines not collected in 30 days before a pause',
  'P-10b': 'how long that pause is',
  'P-11': 'answers that a patient sees',
  'P-18a': 'how far back patients see their requests',
  'P-22': 'time to set a medicine aside',
  'P-23': 'packs per medicine',
  'P-27': 'wrong pickup codes per member of staff in 15 minutes',
  'P-34': 'warning before a licence ends',
  'P-35': 'opening periods per day',
  'P-44': 'reminder before the time to collect ends',
  'P-45': 'how often an alert that failed is tried again',
  'P-53': 'different medicines per patient in 7 days',
  'P-61': 'how long a device counts as working after an alert has arrived',
  'P-63': 'more time after a pharmacy has refused',
  'P-66': 'how often there is more time',
  'P-67': 'a reservation rings again',
  'P-68': 'typed medicine names per patient and day',
  'P-69': 'how long typed medicine names are kept',
  'P-71': 'how far back staff can search closed requests',
}

const show = ({ id, value, standard, least, most, unit, mode }: ParameterRow): string =>
  [
    id.padEnd(6),
    `${value} ${unit}`.padEnd(12),
    `${least} to ${most}`.padEnd(12),
    `${mode === 'LIVE' ? 'counts at once' : 'only for what begins later'}: ${NAMES[id] ?? ''}`,
    value === standard ? '' : ` (standard: ${standard})`,
  ].join('')

/** Returns what to print. */
export async function runCommand(service: ParameterService, asked: Input): Promise<string[]> {
  if (asked.what === 'list') return (await service.list()).map((row) => show(row))
  const { changed, before, after } = await service.change(asked.as, asked, { store: asked.yes })
  if (!changed) return [show(after), 'It was so already. Nothing was changed.']
  return [
    `Before: ${show(before)}`,
    `After:  ${show(after)}`,
    asked.yes ? 'Done.' : 'Nothing was changed. Add --yes to do it.',
  ]
}

/** A refusal by the database says more in its cause. */
export function explain(error: unknown): string {
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error
  return cause instanceof Error ? cause.message : String(cause)
}
