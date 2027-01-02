import { DomainError } from '@/shared-kernel/domain-error.js'

/** In degrees (WGS 84). */
export interface Place {
  readonly latitude: number
  readonly longitude: number
}

/** What a person has compared with the papers, besides the licence (FR-PHA-001, DR-01). */
export interface Papers extends Place {
  readonly legalName: string
  /** The pharmacist who answers for it. */
  readonly ownerName: string
  readonly syndicateNumber: string
  readonly district: string
}

/** A little larger than the country. Whoever types the longitude first lands far outside. */
const IRAQ = { latitude: [29, 37.5], longitude: [38.7, 48.7] } as const

/** FR-PHA-001: a typing mistake must not put a pharmacy where nobody finds it. */
export function assertInIraq(place: Place): void {
  const isInside = (['latitude', 'longitude'] as const).every((name) => {
    const [least, most] = IRAQ[name]
    return place[name] >= least && place[name] <= most
  })
  if (!isInside) {
    throw new DomainError('request-invalid', 'This place is not in Iraq. The latitude comes first')
  }
}
