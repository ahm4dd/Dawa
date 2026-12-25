/**
 * Every text the user sees, in the three languages side by side.
 *
 * To correct a translation, change only the text between the quotes. Keep the parts
 * in {braces}: the app replaces them. Kurdish and Arabic are drafts until a native
 * speaker and a pharmacist have read them (NFR-LOC-05).
 */
export const messages = {
  'app.name': { en: 'Dawa', ckb: 'دەوا', ar: 'دوا' },
  'app.demo': {
    en: 'Demo – invented data',
    ckb: 'نموونەی تاقیکاری – زانیارییەکان دروستکراون',
    ar: 'عرض تجريبي – بيانات غير حقيقية',
  },
  'app.language': { en: 'Language', ckb: 'زمان', ar: 'اللغة' },
  'app.loading': { en: 'Loading…', ckb: 'چاوەڕوان بە…', ar: 'جارٍ التحميل…' },
  'live.lost': {
    en: 'Connection lost. Trying again…',
    ckb: 'پەیوەندی پچڕا. دووبارە هەوڵ دەدرێتەوە…',
    ar: 'انقطع الاتصال. تجري إعادة المحاولة…',
  },

  'form.tablet': { en: 'tablets', ckb: 'حەب', ar: 'أقراص' },
  'form.capsule': { en: 'capsules', ckb: 'کەپسول', ar: 'كبسولات' },
  'form.inhaler': { en: 'inhaler', ckb: 'بەخاخی هەناسە', ar: 'بخاخ استنشاق' },
  'form.pen': { en: 'injection pen', ckb: 'قەڵەمی دەرزی', ar: 'قلم حقن' },
  'form.sachet': { en: 'sachets', ckb: 'کیسە', ar: 'أكياس' },
  'form.syrup': { en: 'syrup', ckb: 'شروب', ar: 'شراب' },

  'start.medicines': {
    en: 'Medicines in this demo',
    ckb: 'دەرمانەکانی ئەم نموونەیە',
    ar: 'الأدوية في هذا العرض',
  },
} as const satisfies Record<string, Record<Language, string>>

export const languages = ['ckb', 'ar', 'en'] as const
export type Language = (typeof languages)[number]
export type MessageKey = keyof typeof messages

/** Each language in its own name, which is not translated. */
export const languageNames: Record<Language, string> = {
  ckb: 'کوردی',
  ar: 'العربية',
  en: 'English',
}

export const direction = (language: Language): 'ltr' | 'rtl' => (language === 'en' ? 'ltr' : 'rtl')

export function messagesIn(language: Language): Record<MessageKey, string> {
  const entries = Object.entries(messages).map(([key, texts]) => [key, texts[language]])
  return Object.fromEntries(entries) as Record<MessageKey, string>
}
