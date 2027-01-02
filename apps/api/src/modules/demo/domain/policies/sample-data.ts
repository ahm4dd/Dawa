/** Invented pharmacies. No real one may appear (AGENTS.md, rule 4). Their names say so. */
// Nobody can dial these numbers: no network in Iraq starts with 000.
export const SAMPLE_PHARMACIES = [
  {
    number: 1,
    tradeNameCkb: 'دەرمانخانەی نموونەیی 1',
    tradeNameAr: 'الصيدلية التجريبية 1',
    tradeNameEn: 'Demo Pharmacy 1',
    addressCkb: 'شەقامی نموونە 1، گەڕەکی دیمۆ',
    addressAr: 'شارع المثال 1، حي العرض',
    addressEn: '1 Example Street, Demo Quarter',
    phone: '+964 000 000 0001',
  },
  {
    number: 2,
    tradeNameCkb: 'دەرمانخانەی نموونەیی 2',
    tradeNameAr: 'الصيدلية التجريبية 2',
    tradeNameEn: 'Demo Pharmacy 2',
    addressCkb: 'شەقامی نموونە 22، گەڕەکی دیمۆ',
    addressAr: 'شارع المثال 22، حي العرض',
    addressEn: '22 Example Street, Demo Quarter',
    phone: '+964 000 000 0002',
  },
  {
    number: 3,
    tradeNameCkb: 'دەرمانخانەی نموونەیی 3',
    tradeNameAr: 'الصيدلية التجريبية 3',
    tradeNameEn: 'Demo Pharmacy 3',
    addressCkb: 'گۆڕەپانی تاقیکردنەوە 3، گەڕەکی دیمۆ',
    addressAr: 'ساحة التجربة 3، حي العرض',
    addressEn: '3 Test Square, Demo Quarter',
    phone: '+964 000 000 0003',
  },
] as const

/** Day and night, because a demo can be at any time of the day. */
export const SAMPLE_HOURS = { opensAt: '00:00', closesAt: '00:00' } as const

/** No authority has this name, and no licence this number. */
export const SAMPLE_LICENCE = {
  prefix: 'DEMO-',
  authority: 'Demo',
  expiresOn: '2099-12-31',
} as const

/** What an administrator would have from the papers. The place is an empty one in the desert. */
export const SAMPLE_PAPERS = {
  legalName: 'Demo',
  ownerName: 'Demo owner',
  syndicateNo: 'DEMO',
  district: 'Demo Quarter',
  latitude: 31,
  longitude: 42,
} as const

/** Nobody is called that. */
export const DEMO_NAMES = { staff: 'Demo owner', admin: 'Demo administrator' } as const
