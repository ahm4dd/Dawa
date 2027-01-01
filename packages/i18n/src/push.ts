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
  'push.news': {
    en: 'There is something new. Open Dawa.',
    ckb: 'شتێکی نوێ هەیە. دەوا بکەرەوە.',
    ar: 'هناك شيء جديد. افتح دوا.',
  },
} as const
