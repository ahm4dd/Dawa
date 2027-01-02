import type { ProblemCode } from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'

/** What went wrong in the app itself, before or after the server could say something. */
const OWN_TEXTS = {
  'offline': 'error.offline',
  'passkey-stopped': 'error.passkeyStopped',
  'passkey-exists': 'error.passkeyExists',
  'passkey-unsupported': 'error.passkeyUnsupported',
  'alerts-blocked': 'push.blocked',
  'alerts-failed': 'error.alertsFailed',
} as const satisfies Record<string, MessageKey>

/** A new code of the server does not compile until it has a text (docs/guides/errors.md). */
const SERVER_TEXTS: Record<ProblemCode, MessageKey> = {
  'signed-out': 'error.signedOut',
  'forbidden': 'error.forbidden',
  'passkey-refused': 'error.passkeyRefused',
  'invitation-invalid': 'error.invitation',
  'adults-only': 'error.adults',
  'wrong-address': 'error.address',
  'last-passkey': 'error.lastKey',
  'owner-exists': 'error.ownerExists',
  'licence-taken': 'error.licenceTaken',
  'owner-needed': 'error.ownerNeeded',
  'too-many-tries': 'error.tooMany',
  'code-unknown': 'error.code',
  'too-many-packs': 'error.tooManyPacks',
  'too-many-medicines': 'error.tooManyMedicines',
  'already-answered': 'error.changed',
  'already-reserved': 'error.changed',
  'not-offered': 'error.changed',
  'wrong-state': 'error.changed',
  'not-found': 'error.changed',
  'pharmacy-not-active': 'error.notActive',
  'pharmacy-closed': 'error.pharmacyClosed',
  'no-pharmacy-available': 'error.noPharmacy',
  'request-invalid': 'error.invalid',
  'medicine-twice': 'error.medicineTwice',
  'name-controlled': 'find.controlled',
  'name-nearly-controlled': 'error.nameNearly',
  'name-not-a-medicine': 'error.nameOnly',
  'name-not-blockable': 'error.notBlockable',
  'name-listed': 'error.nameListed',
  'name-recalled': 'error.nameRecalled',
  'recalled-already': 'error.recalledAlready',
  'recall-unchecked': 'error.recallUnchecked',
  'all-recalled': 'error.allRecalled',
  'asking-paused': 'error.askingPaused',
  'asked-already': 'error.askedAlready',
  'too-many-open': 'error.tooManyOpen',
  'too-many-reserved': 'error.tooManyReserved',
  'too-many-requests': 'error.tooManyRequests',
  'too-many-typed-names': 'error.tooManyNames',
  'offer-changed': 'error.offerChanged',
  'wrong-hours': 'error.hours',
  'push-unknown': 'error.pushUnknown',
  'too-many-devices': 'error.tooManyDevices',
  'key-used': 'error.keyUsed',
  // The app asks for the passkey by itself. The person sees this only if that did not help.
  'confirm-first': 'error.passkeyStopped',
  'unexpected': 'error.unexpected',
}

export const ERROR_TEXTS: Partial<Record<string, MessageKey>> = { ...OWN_TEXTS, ...SERVER_TEXTS }
