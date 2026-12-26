import type { PharmacyCard } from '@/modules/pharmacy/application/pharmacy-directory.js'
import type { PharmacyDetails } from '@dawa/contracts'

const HOURS_AND_MINUTES = 5

/** Names every field, so that nothing else about a pharmacy can reach a patient by accident. */
export const toPharmacyDetails = (card: PharmacyCard): PharmacyDetails => ({
  id: card.id,
  number: card.number,
  address: { ckb: card.addressCkb, ar: card.addressAr, en: card.addressEn },
  hours: {
    opens: card.opensAt.slice(0, HOURS_AND_MINUTES),
    closes: card.closesAt.slice(0, HOURS_AND_MINUTES),
  },
  phone: card.phone,
})
