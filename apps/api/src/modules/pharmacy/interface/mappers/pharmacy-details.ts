import type { OpenCard } from '@/modules/pharmacy/application/ports/pharmacy-directory.js'
import type { PharmacyDetails } from '@dawa/contracts'

/** Names every field, so that nothing else about a pharmacy can reach a patient by accident. */
export const toPharmacyDetails = (card: OpenCard): PharmacyDetails => ({
  id: card.id,
  number: card.number,
  name: card.name,
  address: { ckb: card.addressCkb, ar: card.addressAr, en: card.addressEn },
  openings: card.openings.map(({ from, until }) => ({
    from: from?.toISOString() ?? null,
    until: until?.toISOString() ?? null,
  })),
  phone: card.phone,
})
