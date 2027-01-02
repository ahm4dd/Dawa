import { typedLine, typedText, withPlainDigits } from './text.ts'
import { z } from './zod.ts'

export const pharmacyRef = z.strictObject({ id: z.uuid(), number: z.int() })
export type PharmacyRef = z.infer<typeof pharmacyRef>

const inThreeLanguages = z.strictObject({ ckb: z.string(), ar: z.string(), en: z.string() })

/** The trade name is what people know it by (FR-PHA-001). The number stands in addresses of pages. */
export const namedPharmacy = pharmacyRef.extend({ name: inThreeLanguages })
export const pharmacyList = z.array(namedPharmacy)
export type NamedPharmacy = z.infer<typeof namedPharmacy>

/** What a patient sees of a pharmacy that has the medicine (FR-RSP-021). */
export const pharmacyDetails = namedPharmacy.extend({
  address: inThreeLanguages,
  /**
   * When it is open: the current period, if it is open, and those of the coming week, in order.
   * Periods that touch are one. `from` is null if it began more than a day ago, and `until` if it
   * goes on for longer than that week.
   */
  openings: z.array(
    z.strictObject({
      from: z.iso.datetime().nullable(),
      until: z.iso.datetime().nullable(),
    }),
  ),
  phone: z.string(),
})
export type PharmacyDetails = z.infer<typeof pharmacyDetails>

/**
 * A pharmacy where the patient has reserved in the last `P-18a` days. `current` is null while it does
 * not take part (INV-21): nobody may be sent there, and why is not said.
 */
export const patientPharmacy = pharmacyDetails.omit({ openings: true, phone: true }).extend({
  current: pharmacyDetails.pick({ openings: true, phone: true }).nullable(),
})
export const patientPharmacyList = z.array(patientPharmacy)
export type PatientPharmacy = z.infer<typeof patientPharmacy>

const standing = {
  /** Only an active pharmacy is asked and can answer (INV-21). */
  participation: z.enum(['active', 'waiting', 'refused', 'licence-ended', 'suspended', 'left']),
  /** Why it was refused or suspended (FR-PHA-006). */
  reason: z
    .enum(['licence-ended', 'licence-problem', 'owner-request', 'safety', 'other'])
    .nullable(),
}

/** What a pharmacy sees of itself. Patients never get the pause. */
export const pharmacyProfile = pharmacyDetails.extend({
  /** Null while the pharmacy gets new requests. `until` is null when it is paused until resumed. */
  pause: z.strictObject({ until: z.iso.datetime().nullable() }).nullable(),
  ...standing,
  /** The last day of the licence, once that is close (FR-PHA-009, `P-34`). */
  licenceEndsOn: z.iso.date().nullable(),
  /** After how long a reservation that nobody has seen rings again (FR-NOT-016, `P-67`). */
  ringAgainMinutes: z.int().positive(),
  /** Whether pharmacists and owners see their numbers. Not while the study runs (CR-39). */
  showsNumbers: z.boolean(),
})
export type PharmacyProfile = z.infer<typeof pharmacyProfile>

/**
 * On any weekday. Without them it gets requests only on special days, and only its owner knows them
 * (FR-PHA-015).
 */
const hasHours = z.boolean()

/** For administrators, in the order in which they were registered (FR-ADM-001). */
export const registeredPharmacy = namedPharmacy.extend({
  participation: standing.participation,
  /** The last day of the licence, once that is close (FR-PHA-009, `P-34`). */
  licenceEndsOn: z.iso.date().nullable(),
  hasHours,
})
export const registeredPharmacyList = z.array(registeredPharmacy)
export type RegisteredPharmacy = z.infer<typeof registeredPharmacy>

const decision = z.enum([
  'verify',
  'reject',
  'renew',
  'correct',
  'suspend',
  'reinstate',
  'deactivate',
])
export type PharmacyDecision = z.infer<typeof decision>

/** What administrators have from its papers (FR-ADM-002). Nobody else gets it. */
export const pharmacyRegistration = namedPharmacy.extend({
  ...standing,
  address: inThreeLanguages,
  phone: z.string(),
  /** Null, like the papers, for a pharmacy from before they were asked for. */
  licence: z
    .strictObject({ number: z.string(), authority: z.string(), expiresOn: z.iso.date() })
    .nullable(),
  papers: z
    .strictObject({
      legalName: z.string(),
      /** The pharmacist who answers for it (DR-01). */
      ownerName: z.string(),
      syndicateNumber: z.string(),
      district: z.string(),
      latitude: z.number(),
      longitude: z.number(),
    })
    .nullable(),
  /** What the administrator who asks can decide now (FR-ADM-003). */
  may: z.array(decision),
  /** Who decided last, or registered it. Null for the clock, and for one from before. */
  decidedBy: z.string().nullable(),
  isLicenceOver: z.boolean(),
  hasHours,
  /** Others that take part and have the same name. Patients could not tell them apart. */
  sameName: z.array(z.int()),
  /** What a decision now would be about. It goes back with the decision. */
  version: z.string(),
})
export type PharmacyRegistration = z.infer<typeof pharmacyRegistration>

const givenReason = z.enum(['licence-problem', 'owner-request', 'safety', 'other'])
export type GivenReason = z.infer<typeof givenReason>

/** The command on the server takes no longer text either. */
export const PAPER_LENGTH = 200

/** What somebody copies from the licence. */
export const writtenLicence = z.strictObject({
  number: typedLine(60),
  authority: typedLine(120),
  /** The last day on which it is valid. */
  expiresOn: z.iso.date().refine((day) => day <= '2100-01-01', 'No licence lasts so long'),
})

/** What somebody copies from the other papers (FR-PHA-001, DR-01). */
export const writtenPapers = z.strictObject({
  legalName: typedLine(PAPER_LENGTH),
  ownerName: typedLine(PAPER_LENGTH),
  syndicateNumber: typedLine(PAPER_LENGTH),
  district: typedLine(PAPER_LENGTH),
  /** In degrees, and roughly in Iraq. Whoever mixes up the two lands far outside. */
  latitude: z.number().min(29).max(37.5),
  longitude: z.number().min(38.7).max(48.7),
})
export type WrittenPapers = z.infer<typeof writtenPapers>

/** What an administrator decides (FR-ADM-002, FR-ADM-004, FR-PHA-009). */
const pharmacyDecision = z.discriminatedUnion('to', [
  z.strictObject({ to: z.enum(['verify', 'reinstate', 'deactivate']) }),
  z.strictObject({ to: z.enum(['reject', 'suspend']), reason: givenReason }),
  z.strictObject({ to: z.literal('renew'), licence: writtenLicence }),
  z.strictObject({ to: z.literal('correct'), papers: writtenPapers }),
])
export type DecidedPharmacy = z.infer<typeof pharmacyDecision>

/** With `version`, nobody decides about something else than what they have read. */
export const pharmacyDecisionBody = z.strictObject({
  version: z.string().max(4000),
  decision: pharmacyDecision,
})
export type PharmacyDecisionBody = z.infer<typeof pharmacyDecisionBody>

/** The database takes no longer name. An address has to fit under it on a phone. */
export const DETAIL_LENGTHS = { name: 80, address: 160, phone: 24 } as const
const typedInThree = (most: number) =>
  z.strictObject({ ckb: typedLine(most), ar: typedLine(most), en: typedLine(most) })

/** What its owner changes without a new check (FR-PHA-018). What is in its papers is not here. */
export const changedDetails = z.strictObject({
  name: typedInThree(DETAIL_LENGTHS.name),
  address: typedInThree(DETAIL_LENGTHS.address),
  /** As people write it. Somebody has to be able to dial it. */
  phone: typedText()
    .overwrite((text) =>
      withPlainDigits(text)
        .replaceAll(/\s+/gu, ' ')
        .replaceAll(/\p{Pd}/gu, '-'),
    )
    .max(DETAIL_LENGTHS.phone)
    .regex(/^(?=(?:\D*\d){6,15}$)\+?[\d(][\d ().-]*$/u),
})
export type ChangedDetails = z.infer<typeof changedDetails>

/** A pharmacy as an administrator writes it down. Another one compares it (FR-PHA-001). */
export const newPharmacy = changedDetails.extend({
  licence: writtenLicence,
  papers: writtenPapers,
})
export type NewPharmacy = z.infer<typeof newPharmacy>

/** `HH:MM` in Baghdad. Closing at or before opening means the next day, and equal means 24 hours. */
const timeOfDay = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/u)
const openPeriod = z.strictObject({ opensAt: timeOfDay, closesAt: timeOfDay })
export type OpenPeriod = z.infer<typeof openPeriod>

/** P-35 can never be higher. How many there may be now is said by `periodsPerDay`. */
const openPeriods = z.array(openPeriod).max(5)

const specialDay = z.strictObject({
  /** In Baghdad. A period belongs to the date on which it begins. */
  day: z.iso.date().refine((day) => day >= '2000-01-01', 'Nobody needs a day so long ago'),
  /** Null: as usual on that weekday. Empty: closed. */
  hours: openPeriods.nullable(),
  /** Night duty. It comes on top, also when the day is closed (FR-PHA-017). */
  duty: openPeriods,
})
export type SpecialDay = z.infer<typeof specialDay>

/** What its owner sees and changes (FR-PHA-015, FR-PHA-016). Patients get `openings`. */
export const pharmacyHours = z.strictObject({
  /** From Monday to Sunday. Empty: closed. */
  week: z.array(openPeriods).length(7),
  /** Dates that are not as usual, from yesterday on, because a night duty may still run. */
  days: z.array(specialDay),
  periodsPerDay: z.int().positive(),
})
export type PharmacyHours = z.infer<typeof pharmacyHours>

/** The usual hours of some weekdays, or one date. What is not there stays as it is. */
export const changedHours = z.union([
  z.strictObject({
    /** 1 is Monday, 7 is Sunday. */
    weekdays: z.array(z.int().min(1).max(7)).min(1).max(7),
    hours: openPeriods,
  }),
  specialDay.extend({
    hours: specialDay.shape.hours.exactOptional(),
    duty: specialDay.shape.duty.exactOptional(),
  }),
])
export type ChangedHours = z.infer<typeof changedHours>

/** FR-PHA-020. Null means until resumed. */
export const pauseBody = z.strictObject({ minutes: z.literal([15, 30, 60]).nullable() })
export type PauseBody = z.infer<typeof pauseBody>
