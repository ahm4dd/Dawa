import { withPlainDigits, writtenLicence, writtenPapers } from '@dawa/contracts'

import type { PharmacyRegistration, WrittenPapers } from '@dawa/contracts'

/** What somebody has typed so far. The place is one text, because a map gives it as one. */
export interface TypedPapers {
  readonly legalName: string
  readonly ownerName: string
  readonly syndicateNumber: string
  readonly district: string
  readonly place: string
}
export interface TypedLicence {
  readonly number: string
  readonly authority: string
  readonly expiresOn: string
}

/**
 * `35.5600, 45.4300` as a map writes it, also with the digits and the comma of an Arabic keyboard.
 * Both need a point: `35,45` is most likely one number, and a whole degree is 100 km wide.
 */
const PLACE = /^(?<latitude>-?\d{1,2}\.\d+)\s*[,\s]\s*(?<longitude>-?\d{1,3}\.\d+)$/u

export function readPlace(text: string): Pick<WrittenPapers, 'latitude' | 'longitude'> | undefined {
  const plain = withPlainDigits(text)
    .replaceAll('٫', '.')
    .replaceAll('،', ',')
    .replaceAll(/[\u200E\u200F\u202A-\u202E\u2066-\u2069°()]/gu, '')
    .trim()
  const { latitude, longitude } = PLACE.exec(plain)?.groups ?? {}
  const shape = writtenPapers.pick({ latitude: true, longitude: true })
  const read = shape.safeParse({ latitude: Number(latitude), longitude: Number(longitude) })
  return read.success ? read.data : undefined
}

export const typedPapersOf = (papers: PharmacyRegistration['papers']): TypedPapers => ({
  legalName: papers?.legalName ?? '',
  ownerName: papers?.ownerName ?? '',
  syndicateNumber: papers?.syndicateNumber ?? '',
  district: papers?.district ?? '',
  place: papers ? `${papers.latitude}, ${papers.longitude}` : '',
})

/** What nobody has touched stays as it is, however it is written. */
export const placeFrom = (
  text: string,
  now: PharmacyRegistration['papers'],
): Pick<WrittenPapers, 'latitude' | 'longitude'> | undefined =>
  now && text === typedPapersOf(now).place
    ? { latitude: now.latitude, longitude: now.longitude }
    : readPlace(text)

/** Undefined as long as something is missing or wrong. */
export const papersFrom = (
  { place, ...texts }: TypedPapers,
  now: PharmacyRegistration['papers'],
): WrittenPapers | undefined => writtenPapers.safeParse({ ...texts, ...placeFrom(place, now) }).data

/** Undefined as long as something is missing, or if it has ended already. */
export function licenceFrom(
  typed: TypedLicence,
  today: string,
): ReturnType<typeof writtenLicence.parse> | undefined {
  const { data } = writtenLicence.safeParse(typed)
  return data && data.expiresOn >= today ? data : undefined
}

const PARTS = ['legalName', 'ownerName', 'syndicateNumber', 'district', 'latitude', 'longitude']

export const areOther = (
  now: PharmacyRegistration['papers'],
  wanted: WrittenPapers | undefined,
): boolean =>
  wanted !== undefined &&
  PARTS.some((part) => Reflect.get(wanted, part) !== (now ? Reflect.get(now, part) : undefined))
