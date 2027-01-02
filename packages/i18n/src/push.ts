/**
 * What a locked phone shows. In a file of its own, because the service worker needs only this. An
 * alert never names a medicine, and says nothing about a patient (INV-20).
 */
export const pushTexts = {
  'push.test.title': {
    en: 'Alerts are working',
    ckb: 'ئاگادارکردنەوەکان کار دەکەن',
    ar: 'التنبيهات تعمل',
  },
  'push.test.text': {
    en: 'This was a test from Dawa. You have nothing to do.',
    ckb: 'ئەمە تاقیکردنەوەیەکی دەوا بوو. پێویست ناکات هیچ بکەیت.',
    ar: 'كان هذا اختبارًا من دوا. ليس عليك فعل شيء.',
  },
  'push.check.text': {
    en: 'Daily check of pharmacy {number}. You have nothing to do.',
    ckb: 'پشکنینی ڕۆژانەی دەرمانخانەی ژمارە {number}. پێویست ناکات هیچ بکەیت.',
    ar: 'فحص يومي للصيدلية رقم {number}. ليس عليك فعل شيء.',
  },
  'push.recall': {
    en: 'A reserved medicine was recalled. Please check it now.',
    ckb: 'دەرمانێکی دانراو کشێنراوەتەوە. تکایە ئێستا بیپشکنە.',
    ar: 'سُحب دواء محجوز. يرجى فحصه الآن.',
  },
  // An open page says these too.
  'news.request': { en: 'New request', ckb: 'داواکاریی نوێ', ar: 'طلب جديد' },
  'news.reserved': {
    en: 'Reserved. Please set it aside.',
    ckb: 'نەخۆشێک داوای کرد. تکایە دایبنێ.',
    ar: 'تم حجزه. يرجى وضعه جانبًا.',
  },
  'pharmacy.name': {
    en: 'Pharmacy {number}',
    ckb: 'دەرمانخانەی ژمارە {number}',
    ar: 'الصيدلية رقم {number}',
  },
  'push.news': {
    en: 'There is something new. Open Dawa.',
    ckb: 'شتێکی نوێ هەیە. دەوا بکەرەوە.',
    ar: 'هناك شيء جديد. افتح دوا.',
  },
} as const
