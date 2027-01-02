import { pharmacyRef } from './pharmacy.ts'
import { z } from './zod.ts'

/** What a person can do. The server decides; the web app only hides what would be refused. */
export const capability = z.enum([
  'account.manage',
  'medicines.search',
  'requests.manage',
  'alerts.manage',
  'live.listen',
  'pharmacy.serve',
  'pharmacy.pause',
  'pharmacy.edit',
  'metrics.view',
  'staff.manage',
  'pharmacies.list',
  'pharmacies.decide',
  'people.invite',
  'parameters.manage',
  'catalogue.manage',
  'recalls.manage',
])
export type Capability = z.infer<typeof capability>

export const accountKind = z.enum(['patient', 'staff', 'admin', 'researcher'])
export type AccountKind = z.infer<typeof accountKind>
export const staffRole = z.enum(['assistant', 'pharmacist', 'owner'])
export type StaffRole = z.infer<typeof staffRole>

/** Who is signed in. A patient has no name here, because nobody asks for one. */
export const person = z.strictObject({
  id: z.uuid(),
  kind: accountKind,
  name: z.string().nullable(),
  may: z.array(capability),
  pharmacies: z.array(pharmacyRef.extend({ role: staffRole, may: z.array(capability) })),
})
export type Person = z.infer<typeof person>

/** In the demo nobody signs in: every page says itself who it is. */
export const signedIn = z.strictObject({ demo: z.boolean(), person: person.nullable() })
export type SignedIn = z.infer<typeof signedIn>

/** The versions of the texts that people accept (FR-ACC-008). A new text needs a new version. */
export const DOCUMENTS = { privacy: 'draft-1', terms: 'draft-1' } as const

/** Three groups of four, typed as people like. The server reads it (FR-ACC-025). */
const invitationCode = z.string().min(12).max(40)
export const invitationBody = z.strictObject({ code: invitationCode })
export type InvitationBody = z.infer<typeof invitationBody>

/** What an invitation is for, before anything is accepted. */
export const invitationOffer = z.strictObject({
  kind: accountKind,
  /** True when a person who already has an account gets a new device. */
  newDevice: z.boolean(),
  name: z.string().nullable(),
  role: staffRole.nullable(),
  pharmacyNumber: z.int().nullable(),
})
export type InvitationOffer = z.infer<typeof invitationOffer>

const encoded = z
  .string()
  .regex(/^[\w-]*$/u)
  .max(12_000)
const credential = { id: encoded.min(1), rawId: encoded.min(1), type: z.literal('public-key') }
/** What the browser makes of a new passkey. It adds more fields, which nobody needs. */
export const newPasskey = z.object({
  ...credential,
  response: z.object({
    clientDataJSON: encoded,
    attestationObject: encoded,
    transports: z.array(z.string().max(32)).max(8).optional(),
  }),
})
export type NewPasskey = z.infer<typeof newPasskey>
export const usedPasskey = z.object({
  ...credential,
  response: z.object({
    clientDataJSON: encoded,
    authenticatorData: encoded,
    signature: encoded,
    userHandle: encoded.nullish(),
  }),
})
export type UsedPasskey = z.infer<typeof usedPasskey>

/** Handed to the browser as it is. */
export const passkeyOptions = z.looseObject({ challenge: z.string() })
export type PasskeyOptions = z.infer<typeof passkeyOptions>

export const joinBody = z.strictObject({
  code: invitationCode,
  /** Only asked from patients (FR-ACC-009). */
  isAdult: z.boolean(),
  accepted: z.strictObject({
    privacy: z.literal(DOCUMENTS.privacy),
    terms: z.literal(DOCUMENTS.terms),
  }),
  passkey: newPasskey,
})
export type JoinBody = z.infer<typeof joinBody>

/** A name for colleagues, not an official one. */
const personName = z.string().trim().min(1).max(60)
export const invitePersonBody = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('patient') }),
  z.strictObject({ kind: z.literal('admin'), name: personName }),
  z.strictObject({
    kind: z.literal('staff'),
    name: personName,
    role: staffRole,
    pharmacyId: z.uuid(),
  }),
])
export type InvitePersonBody = z.infer<typeof invitePersonBody>
export const inviteStaffBody = z.strictObject({ name: personName, role: staffRole })
export type InviteStaffBody = z.infer<typeof inviteStaffBody>
export const changeRoleBody = z.strictObject({ role: z.enum(['assistant', 'pharmacist']) })
export type ChangeRoleBody = z.infer<typeof changeRoleBody>

/** The only moment when the code can be seen. */
export const issuedInvitation = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  link: z.url(),
  expiresAt: z.iso.datetime(),
})
export type IssuedInvitation = z.infer<typeof issuedInvitation>

export const openInvitation = invitationOffer.extend({
  id: z.uuid(),
  issuedAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
})
export const openInvitationList = z.array(openInvitation)
export type OpenInvitation = z.infer<typeof openInvitation>

export const staffMember = z.strictObject({
  accountId: z.uuid(),
  name: z.string(),
  role: staffRole,
  joinedAt: z.iso.datetime(),
})
export const staffList = z.strictObject({
  members: z.array(staffMember),
  invitations: openInvitationList,
})
export type StaffMember = z.infer<typeof staffMember>
export type StaffList = z.infer<typeof staffList>

export const administrator = z.strictObject({ accountId: z.uuid(), name: z.string() })
export const administratorList = z.array(administrator)
export type Administrator = z.infer<typeof administrator>

/** Where the person is signed in. `device` is only as exact as "Chrome, Android". */
export const signInPlace = z.strictObject({
  id: z.string(),
  device: z.string().nullable(),
  signedInAt: z.iso.datetime(),
  lastActiveAt: z.iso.datetime(),
  isThis: z.boolean(),
})
export const signInPlaceList = z.array(signInPlace)
export type SignInPlace = z.infer<typeof signInPlace>

export const ownPasskey = z.strictObject({
  id: z.string(),
  createdAt: z.iso.datetime(),
  lastUsedAt: z.iso.datetime().nullable(),
})
export const ownPasskeyList = z.array(ownPasskey)
export type OwnPasskey = z.infer<typeof ownPasskey>

/** Who a page of the demo pretends to be. */
export const demoActor = z.union([
  z.templateLiteral(['patient:', z.uuid()]),
  z.templateLiteral(['pharmacy:', z.int().positive()]),
  z.literal('admin'),
])
export type DemoActor = z.infer<typeof demoActor>
