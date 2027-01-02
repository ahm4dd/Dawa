import { parseArgs } from 'node:util'

import { z } from 'zod'

import {
  ChangeHoursHandler,
  DecideOnPharmacyHandler,
  HoursViews,
  PharmacyViews,
  REASONS,
  RegisterPharmacyHandler,
  soundsLike,
} from '@/modules/pharmacy/index.js'

import type {
  AskedDecision,
  HoursChange,
  HoursView,
  Period,
  RegisteredPharmacy,
} from '@/modules/pharmacy/index.js'
import type { INestApplicationContext } from '@nestjs/common'

const USAGE = `Usage: pnpm pharmacy <what> [number] --as "Your name" [options] [--yes]

  list                                  every pharmacy with its licence
  register   --licence --authority --expires --phone --opens 08:00 --closes 22:00
             --name-ckb --name-ar --name-en --address-ckb --address-ar --address-en
             --legal-name --owner --syndicate --district --place 35.5600,45.4300
  verify     <number>                   another administrator has compared it with the paper
  reject     <number> --reason          the registration is refused
  renew      <number> --expires [--licence] [--authority]
  correct    <number> [--legal-name] [--owner] [--syndicate] [--district] [--place]
                                        after you have read the new papers
  suspend    <number> --reason          ends its reservations and tells the patients
  reinstate  <number>                   it takes part again
  deactivate <number>                   it leaves for good, which cannot be undone
  hours      <number>                   shows when it is open, and changes nothing
  hours      <number> --weekdays all --open 08:00-13:00,16:00-22:00
  hours      <number> --weekdays fri --open closed
  hours      <number> --day 2027-03-21 --open closed --duty 22:00-08:00

  --as       the name of your administrator account, which is written into the record
  --name-…   the trade name, which patients read
  --owner    the pharmacist who answers for it, with the number in the --syndicate
  --place    latitude and longitude of the door, as a map shows them
  --expires  the last day of the licence, for example 2027-12-31
  --reason   licence-problem, owner-request, safety or other
  --weekdays all, or some of sat,sun,mon,tue,wed,thu,fri
  --day      one date that is not as usual, for example a holiday
  --open     closed, or up to three periods. 22:00-02:00 ends the next day, 00:00-00:00 is 24 hours.
             For a date also: usual
  --duty     night duty on this date, on top of the other hours, or none
  --yes      do it. Without it, you only see what would happen, for the other author to check

Give this pharmacy's own data only: nothing about patients.`

const text = z.string().trim().min(1)
const tradeName = text.max(80)
const time = z.iso.time({ precision: -1 })
const reason = z
  .string()
  .transform((name) => name.toUpperCase().replaceAll('-', '_'))
  .pipe(z.enum(REASONS))
const PERIOD = /^(?<opensAt>([01]\d|2[0-3]):[0-5]\d)-(?<closesAt>([01]\d|2[0-3]):[0-5]\d)$/u
/** `08:00-13:00,16:00-22:00`, or one word that stands for no period. */
const toPeriods = (typed: string, none: string, context: z.RefinementCtx): Period[] =>
  typed === none
    ? []
    : typed.split(',').map((period) => {
        const { opensAt, closesAt } = PERIOD.exec(period.trim())?.groups ?? {}
        if (opensAt && closesAt) return { opensAt, closesAt }
        context.addIssue(`"${period}" is not a period like 08:00-22:00, and not "${none}"`)
        return z.NEVER
      })
/** As in ISO 8601: 1 is Monday. */
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
const weekdays = z
  .string()
  .transform((typed) => (typed === 'all' ? [...WEEKDAYS] : typed.split(',')))
  .pipe(z.array(z.enum(WEEKDAYS)))
  .transform((names) => names.map((name) => WEEKDAYS.indexOf(name) + 1))
/** As every map writes it: the latitude first. */
const place = z
  .string()
  .regex(/^-?\d{1,2}(\.\d+)?, ?-?\d{1,3}(\.\d+)?$/u, 'Write it like 35.5600,45.4300')
  .transform((typed) => {
    const [latitude = Number.NaN, longitude = Number.NaN] = typed.split(',').map(Number)
    return { latitude, longitude }
  })
const papers = { 'legal-name': text, 'owner': text, 'syndicate': text, 'district': text, place }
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
    'name-ckb': tradeName,
    'name-ar': tradeName,
    'name-en': tradeName,
    ...papers,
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
  z
    .strictObject({ what: z.literal('correct'), number: known, ...given })
    .extend(z.strictObject(papers).partial().shape)
    .refine(
      (asked) => Object.keys(papers).some((key) => key in asked),
      'Say what was wrong, for example --place',
    ),
  z.strictObject({ what: z.enum(['reject', 'suspend']), number: known, ...given, reason }),
  z.strictObject({
    what: z.enum(['verify', 'reinstate', 'deactivate']),
    number: known,
    ...given,
  }),
  z
    .strictObject({
      what: z.literal('hours'),
      number: known,
      as: text.optional(),
      yes: given.yes,
      weekdays: weekdays.optional(),
      day: z.iso.date().optional(),
      open: z
        .string()
        .transform((typed, context) =>
          typed === 'usual' ? null : toPeriods(typed, 'closed', context),
        )
        .optional(),
      duty: z
        .string()
        .transform((typed, context) => toPeriods(typed, 'none', context))
        .optional(),
    })
    .refine(({ open, duty, ...asked }) => {
      const isChange = open !== undefined || duty !== undefined
      return isChange === (asked.weekdays !== undefined || asked.day !== undefined)
    }, 'Say both: the day and its hours')
    .refine((asked) => !(asked.weekdays && asked.day), 'Give either --weekdays or --day')
    .refine(
      ({ open, duty, ...asked }) => !asked.weekdays || (open && !duty),
      'For --weekdays, give --open with periods or closed. Duty and usual belong to a --day',
    )
    .refine((asked) => !asked.yes || asked.weekdays || asked.day, 'Nothing to do with --yes')
    .refine(
      (asked) => asked.as !== undefined || !(asked.weekdays || asked.day),
      'Say who you are, with --as',
    ),
])
export type Input = z.infer<typeof input>
type HoursInput = Extract<Input, { what: 'hours' }>
type DecisionInput = Exclude<Input, { what: 'list' | 'register' | 'hours' }>

const TEXTS = [
  'as',
  'licence',
  'authority',
  'expires',
  'phone',
  'opens',
  'closes',
  'name-ckb',
  'name-ar',
  'name-en',
  'legal-name',
  'owner',
  'syndicate',
  'district',
  'place',
  'address-ckb',
  'address-ar',
  'address-en',
  'reason',
  'weekdays',
  'day',
  'open',
  'duty',
]

/** Throws with a text for the person who has typed it. */
export function readCommand(args: readonly string[]): Input {
  try {
    const { values, positionals } = parseArgs({
      args: [...args],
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
    throw new Error(`${problem}\n\n${USAGE}`, { cause: error })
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
    case 'correct': {
      const { 'legal-name': legalName, owner, syndicate, district, 'place': door } = asked
      return {
        to: 'correct',
        papers: {
          ...(legalName && { legalName }),
          ...(owner && { ownerName: owner }),
          ...(syndicate && { syndicateNumber: syndicate }),
          ...(district && { district }),
          ...door,
        },
      }
    }
    case 'reject':
    case 'suspend':
      return { to: asked.what, reason: asked.reason }
    default:
      return { to: asked.what }
  }
}

function show(found: RegisteredPharmacy): string {
  const { number, name: called, state, reason: why, licence, daysLeft, hasOwner } = found
  const paper = licence
    ? `licence ${licence.number} from ${licence.authority}, until ${licence.expiresOn} (${daysLeft} days)`
    : 'no licence'
  return `Pharmacy ${number} (${called.en}): ${state}${why ? ` (${why})` : ''}, ${paper}${hasOwner ? '' : ', nobody has an account there yet'}`
}

/** All of it, so that somebody can compare it with the papers. */
function showWhole(found: RegisteredPharmacy): string[] {
  const { name: called, papers: read } = found
  const names = `Called ${called.en}, ${called.ckb}, ${called.ar}`
  if (!read) return [show(found), names, 'No legal name, no pharmacist and no place yet']
  const { legalName, ownerName, syndicateNumber, district, latitude, longitude } = read
  return [
    show(found),
    names,
    `In its papers: ${legalName}, pharmacist ${ownerName}, syndicate ${syndicateNumber}`,
    `In ${district}, at ${latitude},${longitude}`,
  ]
}

function toHoursChange({ weekdays: days, day, open, duty }: HoursInput): HoursChange | undefined {
  if (days && open) return { weekdays: days, hours: open }
  if (day === undefined) return undefined
  return { day, ...(open !== undefined && { hours: open }), ...(duty && { duty }) }
}

/** Once it takes part, no command changes its name. */
function sayWhoElse({ id, name: called }: RegisteredPharmacy, all: RegisteredPharmacy[]): string[] {
  return all
    .filter(
      (other) => other.id !== id && other.state !== 'REJECTED' && other.state !== 'DEACTIVATED',
    )
    .filter((other) => soundsLike({ ...called }, { ...other.name }))
    .map(
      ({ number }) =>
        `Pharmacy ${number} has the same name. Add the street or the district to one.`,
    )
}

/** The next day is written out, so that whoever types 08:00-02:00 by mistake notices it. */
const showPeriods = (hours: readonly Period[]): string =>
  hours
    .map(({ opensAt, closesAt }) => {
      if (opensAt === closesAt) return `${opensAt} for 24 hours`
      return `${opensAt} to ${closesAt}${closesAt < opensAt ? ' the next day' : ''}`
    })
    .join(' and ') || 'closed'

function showHours(number: number, { schedule, isOpen }: HoursView): string[] {
  // The week begins on Saturday here.
  const week = [6, 7, 1, 2, 3, 4, 5].map((weekday) => {
    const name = WEEKDAYS[weekday - 1] ?? ''
    return `${name.padEnd(10)}  ${showPeriods(schedule.week[weekday - 1] ?? [])}`
  })
  const days = schedule.days.map(({ day, hours, duty }) => {
    const said = hours ? showPeriods(hours) : 'as usual'
    return `${day}  ${said}${duty.length > 0 ? `, and on duty ${showPeriods(duty)}` : ''}`
  })
  return [`Pharmacy ${number} is ${isOpen ? 'open' : 'closed'} now`, ...week, ...days]
}

async function runHours({ hours, changeHours }: Services, asked: HoursInput): Promise<string[]> {
  const change = toHoursChange(asked)
  if (!change || asked.as === undefined)
    return showHours(asked.number, await hours.show(asked.number))
  const { changed, ...view } = await changeHours.execute(asked.as, asked.number, change, {
    store: asked.yes,
  })
  return [...showHours(asked.number, view), changed ? lastLine(asked.yes) : UNCHANGED]
}

const UNCHANGED = 'It was so already. Nothing was changed.'
const lastLine = (store: boolean): string =>
  store ? 'Done.' : 'Nothing was changed. Add --yes to do it.'

export interface Services {
  readonly pharmacies: PharmacyViews
  readonly hours: HoursViews
  readonly register: RegisterPharmacyHandler
  readonly decide: DecideOnPharmacyHandler
  readonly changeHours: ChangeHoursHandler
}

export const servicesOf = (app: INestApplicationContext): Services => ({
  pharmacies: app.get(PharmacyViews),
  hours: app.get(HoursViews),
  register: app.get(RegisterPharmacyHandler),
  decide: app.get(DecideOnPharmacyHandler),
  changeHours: app.get(ChangeHoursHandler),
})

/** Returns what to print. */
export async function runCommand(services: Services, asked: Input): Promise<string[]> {
  if (asked.what === 'hours') return runHours(services, asked)
  if (asked.what === 'list')
    return (await services.pharmacies.listRegistered()).map((pharmacy) => show(pharmacy))
  const store = asked.yes
  if (asked.what === 'register') {
    const registered = await services.register.execute(
      asked.as,
      {
        name: { ckb: asked['name-ckb'], ar: asked['name-ar'], en: asked['name-en'] },
        papers: {
          legalName: asked['legal-name'],
          ownerName: asked.owner,
          syndicateNumber: asked.syndicate,
          district: asked.district,
          ...asked.place,
        },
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
    const namesakes = sayWhoElse(registered, await services.pharmacies.listRegistered())
    const everyDay = showPeriods([{ opensAt: asked.opens, closesAt: asked.closes }])
    return [...showWhole(registered), ...namesakes, `Open every day ${everyDay}`, lastLine(store)]
  }
  const { changed, pharmacy, endedReservations } = await services.decide.execute(
    asked.as,
    asked.number,
    toDecision(asked),
    { store },
  )
  if (!changed) return [show(pharmacy), UNCHANGED]
  const namesakes =
    asked.what === 'verify' ? sayWhoElse(pharmacy, await services.pharmacies.listRegistered()) : []
  return [
    ...showWhole(pharmacy),
    ...namesakes,
    `Reservations that end: ${endedReservations}`,
    lastLine(store),
  ]
}

/** A refusal by the database says more in its cause. */
export function explain(error: unknown): string {
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error
  const message = cause instanceof Error ? cause.message : String(cause)
  return message.includes('inv18') ? 'Another pharmacy has this licence' : message
}
