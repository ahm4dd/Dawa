/**
 * Invented demo data. Generic names only, no controlled medicines, no real pharmacies.
 * The Kurdish and Arabic spellings are drafts until a pharmacist has read them. They are
 * used for searching only.
 */
export const SAMPLE_MEDICINES = [
  medicine('Insulin glargine', '100 units/ml', 'pen', {
    ckb: ['ئەنسۆلین گلارجین', 'ئینسولین گلارجین'],
    ar: ['أنسولين غلارجين', 'إنسولين جلارجين'],
  }),
  medicine('Salbutamol', '100 mcg', 'inhaler', { ckb: ['سالبوتامۆڵ'], ar: ['سالبوتامول'] }),
  medicine('Budesonide + formoterol', '160/4.5 mcg', 'inhaler', {
    ckb: ['بودێسۆناید فۆرمۆتێرۆڵ'],
    ar: ['بوديزونيد فورموتيرول', 'بوديسونايد فورموتيرول'],
  }),
  medicine('Levothyroxine', '50 mcg', 'tablet', {
    ckb: ['لیڤۆتایرۆکسین'],
    ar: ['ليفوثيروكسين', 'ليفوثايروكسين'],
  }),
  medicine('Levetiracetam', '500 mg', 'tablet', {
    ckb: ['لیڤێتیراسیتام'],
    ar: ['ليفيتيراسيتام'],
  }),
  medicine('Warfarin', '5 mg', 'tablet', { ckb: ['وارفارین'], ar: ['وارفارين'] }),
  medicine('Metformin', '850 mg', 'tablet', { ckb: ['مێتفۆرمین'], ar: ['ميتفورمين'] }),
  medicine('Tamoxifen', '20 mg', 'tablet', { ckb: ['تامۆکسیفین'], ar: ['تاموكسيفين'] }),
  medicine('Omeprazole', '20 mg', 'capsule', {
    ckb: ['ئۆمیپرازۆڵ'],
    ar: ['أوميبرازول', 'اوميبرازول'],
  }),
  medicine('Amoxicillin', '500 mg', 'capsule', {
    ckb: ['ئەمۆکسیسیلین', 'ئامۆکسیسیلین'],
    ar: ['أموكسيسيلين'],
  }),
  medicine('Paracetamol', '120 mg/5 ml', 'syrup', {
    ckb: ['پاراسیتامۆڵ'],
    ar: ['باراسيتامول'],
  }),
  medicine('Oral rehydration salts', '20.5 g', 'sachet', {
    ckb: ['خوێی شلەدانەوە', 'ئۆ ئاڕ ئێس'],
    ar: ['أملاح الإماهة الفموية', 'محلول معالجة الجفاف'],
  }),
  medicine('Insulin aspart', '100 units/ml', 'pen', {
    ckb: ['ئەنسۆلین ئەسپارت', 'ئینسولین ئەسپارت'],
    ar: ['أنسولين أسبارت', 'إنسولين أسبارت'],
  }),
  medicine('Beclometasone', '100 mcg', 'inhaler', {
    ckb: ['بێکلۆمێتازۆن'],
    ar: ['بيكلوميتازون'],
  }),
  medicine('Ipratropium', '20 mcg', 'inhaler', {
    ckb: ['ئیپراترۆپیۆم'],
    ar: ['إبراتروبيوم'],
  }),
  medicine('Amlodipine', '5 mg', 'tablet', { ckb: ['ئەملۆدیپین'], ar: ['أملوديبين'] }),
  medicine('Bisoprolol', '5 mg', 'tablet', { ckb: ['بیسۆپرۆلۆڵ'], ar: ['بيسوبرولول'] }),
  medicine('Losartan', '50 mg', 'tablet', { ckb: ['لۆسارتان'], ar: ['لوسارتان'] }),
  medicine('Enalapril', '10 mg', 'tablet', { ckb: ['ئینالاپریل'], ar: ['إنالابريل'] }),
  medicine('Furosemide', '40 mg', 'tablet', {
    ckb: ['فیورۆسیماید', 'فرۆسیماید'],
    ar: ['فوروسيميد', 'فروسيمايد'],
  }),
  medicine('Spironolactone', '25 mg', 'tablet', {
    ckb: ['سپیرۆنۆلاکتۆن'],
    ar: ['سبيرونولاكتون'],
  }),
  medicine('Atorvastatin', '20 mg', 'tablet', {
    ckb: ['ئەتۆرڤاستاتین'],
    ar: ['أتورفاستاتين'],
  }),
  medicine('Clopidogrel', '75 mg', 'tablet', { ckb: ['کلۆپیدۆگرێل'], ar: ['كلوبيدوغريل'] }),
  medicine('Gliclazide', '80 mg', 'tablet', { ckb: ['گلیکلازاید'], ar: ['غليكلازيد'] }),
  medicine('Glimepiride', '2 mg', 'tablet', { ckb: ['گلیمیپیراید'], ar: ['غليميبيريد'] }),
  medicine('Carbamazepine', '200 mg', 'tablet', {
    ckb: ['کاربامازیپین'],
    ar: ['كاربامازيبين'],
  }),
  medicine('Sodium valproate', '200 mg/5 ml', 'syrup', {
    ckb: ['سۆدیۆم ڤالپرۆات'],
    ar: ['فالبروات الصوديوم'],
  }),
  medicine('Lamotrigine', '25 mg', 'tablet', { ckb: ['لامۆتریجین'], ar: ['لاموتريجين'] }),
  medicine('Prednisolone', '5 mg', 'tablet', { ckb: ['پرێدنیزۆلۆن'], ar: ['بريدنيزولون'] }),
  medicine('Methotrexate', '2.5 mg', 'tablet', {
    ckb: ['میتۆترێکسات'],
    ar: ['ميثوتريكسات', 'ميتوتريكسات'],
  }),
  medicine('Hydroxychloroquine', '200 mg', 'tablet', {
    ckb: ['هایدرۆکسی کلۆرۆکوین'],
    ar: ['هيدروكسي كلوروكين'],
  }),
  medicine('Azathioprine', '50 mg', 'tablet', { ckb: ['ئازاسیۆپرین'], ar: ['آزاثيوبرين'] }),
  medicine('Allopurinol', '100 mg', 'tablet', { ckb: ['ئەلۆپیورینۆڵ'], ar: ['ألوبيورينول'] }),
  medicine('Folic acid', '5 mg', 'tablet', {
    ckb: ['فۆلیک ئەسید', 'ترشی فۆلیک'],
    ar: ['حمض الفوليك', 'فوليك أسيد'],
  }),
  medicine('Carbimazole', '5 mg', 'tablet', { ckb: ['کاربیمازۆڵ'], ar: ['كاربيمازول'] }),
  medicine('Levodopa + carbidopa', '250/25 mg', 'tablet', {
    ckb: ['لیڤۆدۆپا کاربیدۆپا'],
    ar: ['ليفودوبا كاربيدوبا'],
  }),
  medicine('Azithromycin', '250 mg', 'capsule', {
    ckb: ['ئەزیسرۆمایسین'],
    ar: ['أزيثرومايسين', 'أزيثروميسين'],
  }),
  medicine('Amoxicillin + clavulanic acid', '500/125 mg', 'tablet', {
    ckb: ['ئەمۆکسیسیلین کلاڤولانیک'],
    ar: ['أموكسيسيلين كلافولانيك'],
  }),
  medicine('Ibuprofen', '100 mg/5 ml', 'syrup', {
    ckb: ['ئیبوپرۆفین'],
    ar: ['إيبوبروفين', 'ايبوبروفين'],
  }),
  medicine('Cetirizine', '5 mg/5 ml', 'syrup', { ckb: ['سێتیریزین'], ar: ['سيتيريزين'] }),
] as const

/** Nobody can dial these numbers: no network in Iraq starts with 000. */
export const SAMPLE_PHARMACIES = [
  {
    number: 1,
    addressCkb: 'شەقامی نموونە ١، گەڕەکی دیمۆ',
    addressAr: 'شارع المثال ١، حي العرض',
    addressEn: '1 Example Street, Demo Quarter',
    opensAt: '08:00',
    closesAt: '22:00',
    phone: '+964 000 000 0001',
  },
  {
    number: 2,
    addressCkb: 'شەقامی نموونە ٢٢، گەڕەکی دیمۆ',
    addressAr: 'شارع المثال ٢٢، حي العرض',
    addressEn: '22 Example Street, Demo Quarter',
    opensAt: '09:30',
    closesAt: '21:00',
    phone: '+964 000 000 0002',
  },
  {
    number: 3,
    addressCkb: 'گۆڕەپانی تاقیکردنەوە ٣، گەڕەکی دیمۆ',
    addressAr: 'ساحة التجربة ٣، حي العرض',
    addressEn: '3 Test Square, Demo Quarter',
    opensAt: '16:00',
    closesAt: '02:00',
    phone: '+964 000 000 0003',
  },
] as const

type Form = 'tablet' | 'capsule' | 'inhaler' | 'pen' | 'sachet' | 'syrup'

function medicine(
  name: string,
  strength: string,
  form: Form,
  spellings: { readonly ckb: string[]; readonly ar: string[] },
) {
  return { name, strength, form, searchCkb: spellings.ckb, searchAr: spellings.ar }
}
