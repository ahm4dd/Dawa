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
  'app.close': { en: 'Close', ckb: 'دابخە', ar: 'إغلاق' },
  'app.back': { en: 'Back', ckb: 'گەڕانەوە', ar: 'رجوع' },
  'live.lost': {
    en: 'Connection lost. Trying again…',
    ckb: 'پەیوەندی پچڕا. دووبارە هەوڵ دەدرێتەوە…',
    ar: 'انقطع الاتصال. تجري إعادة المحاولة…',
  },

  'settings.title': { en: 'Settings', ckb: 'ڕێکخستنەکان', ar: 'الإعدادات' },
  'settings.appearance': { en: 'Appearance', ckb: 'ڕووکار', ar: 'المظهر' },
  'settings.auto': { en: 'Automatic', ckb: 'خۆکار', ar: 'تلقائي' },
  'settings.light': { en: 'Light', ckb: 'ڕووناک', ar: 'فاتح' },
  'settings.dark': { en: 'Dark', ckb: 'تاریک', ar: 'داكن' },
  'settings.calm': { en: 'Fewer effects', ckb: 'کاریگەریی کەمتر', ar: 'تأثيرات أقل' },
  'settings.calmHint': {
    en: 'No glass and no movement. Can help on an older phone.',
    ckb: 'بێ شووشە و بێ جووڵە. بۆ مۆبایلی کۆن یارمەتیدەرە.',
    ar: 'بلا زجاج ولا حركة. قد يفيد في الهواتف القديمة.',
  },
  'settings.how': { en: 'How it works', ckb: 'چۆن کار دەکات', ar: 'كيف يعمل' },
  'settings.role': { en: 'Change role', ckb: 'گۆڕینی ڕۆڵ', ar: 'تغيير الدور' },

  'how.patient1': {
    en: 'Choose a medicine and ask. Pharmacies see the medicine, not who is asking.',
    ckb: 'دەرمانێک هەڵبژێرە و بپرسە. دەرمانخانەکان دەرمانەکە دەبینن، نازانن کێ دەپرسێت.',
    ar: 'اختر دواءً واسأل. ترى الصيدليات الدواء، ولا تعرف من يسأل.',
  },
  'how.patient2': {
    en: 'You see which pharmacies have it. Reserve it at one of them.',
    ckb: 'دەبینیت کام دەرمانخانە هەیەتی. لە یەکێکیان بۆ خۆتی دابنێ.',
    ar: 'ترى أي الصيدليات يتوفر فيها. احجزه في واحدة منها.',
  },
  'how.patient3': {
    en: 'When it is set aside, you get a code. Tell the pharmacist this code to collect it.',
    ckb: 'کاتێک بۆت دانرا، کۆدێکت پێ دەدرێت. بۆ وەرگرتنی، کۆدەکە بە دەرمانسازەکە بڵێ.',
    ar: 'عندما يوضع جانبًا تحصل على رمز. أخبر الصيدلي بالرمز لاستلام الدواء.',
  },
  'how.staff1': {
    en: 'New requests appear by themselves. Answer with one tap.',
    ckb: 'داواکاریی نوێ خۆی دەردەکەوێت. بە یەک دەستلێدان وەڵام بدەرەوە.',
    ar: 'تظهر الطلبات الجديدة تلقائيًا. أجب بلمسة واحدة.',
  },
  'how.staff2': {
    en: 'If the patient reserves the medicine, set it aside.',
    ckb: 'ئەگەر نەخۆشەکە دەرمانەکەی داوا کرد، بۆی دابنێ.',
    ar: 'إذا حجز المريض الدواء، فضعه جانبًا.',
  },
  'how.staff3': {
    en: 'At pickup, type the code from the patient and hand over the medicine.',
    ckb: 'لە کاتی وەرگرتندا، کۆدی نەخۆشەکە بنووسە و دەرمانەکەی بدەرێ.',
    ar: 'عند الاستلام، اكتب رمز المريض وسلّمه الدواء.',
  },

  'form.tablet': { en: 'tablets', ckb: 'حەب', ar: 'أقراص' },
  'form.capsule': { en: 'capsules', ckb: 'کەپسول', ar: 'كبسولات' },
  'form.inhaler': { en: 'inhaler', ckb: 'بەخاخی هەناسە', ar: 'بخاخ استنشاق' },
  'form.pen': { en: 'injection pen', ckb: 'قەڵەمی دەرزی', ar: 'قلم حقن' },
  'form.sachet': { en: 'sachets', ckb: 'کیسە', ar: 'أكياس' },
  'form.syrup': { en: 'syrup', ckb: 'شروب', ar: 'شراب' },

  'packs.count': {
    en: '{packs, plural, one {# pack} other {{packs} packs}}',
    ckb: '{packs} پاکەت',
    ar: '{packs, plural, one {علبة واحدة} two {علبتان} few {{packs} علب} other {{packs} علبة}}',
  },
  'pharmacy.name': {
    en: 'Demo Pharmacy {number}',
    ckb: 'دەرمانخانەی نموونەیی {number}',
    ar: 'الصيدلية التجريبية {number}',
  },

  'start.choose': {
    en: 'Who are you in this demo?',
    ckb: 'لەم نموونەیەدا تۆ کێیت؟',
    ar: 'من أنت في هذا العرض؟',
  },
  'start.patient': { en: 'Patient', ckb: 'نەخۆش', ar: 'مريض' },
  'start.demo': {
    en: 'All screens and phone codes',
    ckb: 'هەموو شاشەکان و کۆدی مۆبایل',
    ar: 'كل الشاشات ورموز الهواتف',
  },

  'patient.title': { en: 'Find a medicine', ckb: 'دۆزینەوەی دەرمان', ar: 'البحث عن دواء' },
  'patient.find': { en: 'Find', ckb: 'گەڕان', ar: 'بحث' },
  'patient.activity': { en: 'Activity', ckb: 'چالاکی', ar: 'النشاط' },
  'patient.now': { en: 'Now', ckb: 'ئێستا', ar: 'الآن' },
  'patient.earlier': { en: 'Earlier', ckb: 'پێشتر', ar: 'سابقًا' },
  'patient.empty': {
    en: 'You have not asked for a medicine yet.',
    ckb: 'هێشتا پرسیاری هیچ دەرمانێکت نەکردووە.',
    ar: 'لم تسأل عن أي دواء بعد.',
  },
  'patient.answers': {
    en: '{answered} of {asked} answered',
    ckb: '{answered} لە {asked} وەڵامیان دایەوە',
    ar: 'أجابت {answered} من {asked}',
  },
  'patient.choosePharmacy': {
    en: 'Choose a pharmacy',
    ckb: 'دەرمانخانەیەک هەڵبژێرە',
    ar: 'اختر صيدلية',
  },
  'patient.choose': {
    en: 'Which medicine do you need?',
    ckb: 'پێویستت بە کام دەرمانە؟',
    ar: 'ما الدواء الذي تحتاجه؟',
  },
  'patient.packs': { en: 'Number of packs', ckb: 'ژمارەی پاکەت', ar: 'عدد العلب' },
  'patient.fewer': { en: 'Fewer packs', ckb: 'پاکەتی کەمتر', ar: 'علب أقل' },
  'patient.more': { en: 'More packs', ckb: 'پاکەتی زیاتر', ar: 'علب أكثر' },
  'patient.ask': { en: 'Ask pharmacies', ckb: 'لە دەرمانخانەکان بپرسە', ar: 'اسأل الصيدليات' },
  'patient.private': {
    en: 'Pharmacies see the medicine, not who is asking.',
    ckb: 'دەرمانخانەکان تەنها دەرمانەکە دەبینن، نازانن کێ دەپرسێت.',
    ar: 'ترى الصيدليات اسم الدواء فقط، ولا تعرف من يسأل.',
  },
  'patient.progress': {
    en: '{asked} pharmacies asked, {answered} answered',
    ckb: 'پرسیار لە {asked} دەرمانخانە کرا، {answered} وەڵامیان دایەوە',
    ar: 'عدد الصيدليات التي سُئلت: {asked}، وعدد التي أجابت: {answered}',
  },
  'patient.waiting': {
    en: 'Waiting for answers…',
    ckb: 'چاوەڕوانی وەڵامین…',
    ar: 'في انتظار الإجابات…',
  },
  'patient.available': {
    en: 'These pharmacies have it',
    ckb: 'ئەم دەرمانخانانە هەیانە',
    ar: 'متوفر في هذه الصيدليات',
  },
  'patient.none': {
    en: 'No pharmacy has it right now.',
    ckb: 'لە ئێستادا هیچ دەرمانخانەیەک نییەتی.',
    ar: 'لا يتوفر في أي صيدلية الآن.',
  },
  'patient.reserve': { en: 'Reserve', ckb: 'بۆم دابنێ', ar: 'احجز' },
  'patient.pending': {
    en: 'Reserved. Waiting for the pharmacy to set it aside…',
    ckb: 'داواکرا. چاوەڕوانین دەرمانخانەکە بۆت دابنێت…',
    ar: 'تم الحجز. في انتظار أن تضعه الصيدلية جانبًا…',
  },
  'patient.confirmed': {
    en: 'It is set aside for you',
    ckb: 'بۆت دانراوە',
    ar: 'تم وضعه جانبًا لك',
  },
  'patient.code': { en: 'Your pickup code', ckb: 'کۆدی وەرگرتنت', ar: 'رمز الاستلام' },
  'patient.show': {
    en: 'Tell the pharmacist this code.',
    ckb: 'ئەم کۆدە بە دەرمانسازەکە بڵێ.',
    ar: 'أخبر الصيدلي بهذا الرمز.',
  },
  'patient.collected': { en: 'Collected', ckb: 'وەرگیرا', ar: 'تم الاستلام' },
  'patient.again': {
    en: 'Ask for another medicine',
    ckb: 'پرسیار بۆ دەرمانێکی تر بکە',
    ar: 'اسأل عن دواء آخر',
  },

  'staff.requests': { en: 'Requests', ckb: 'داواکارییەکان', ar: 'الطلبات' },
  'staff.noRequests': {
    en: 'No requests yet. New ones appear here by themselves.',
    ckb: 'هێشتا هیچ داواکارییەک نییە. داواکاریی نوێ خۆی لێرە دەردەکەوێت.',
    ar: 'لا توجد طلبات بعد. تظهر الطلبات الجديدة هنا تلقائيًا.',
  },
  'staff.toAnswer': {
    en: 'waiting for your answer',
    ckb: 'چاوەڕوانی وەڵامی تۆن',
    ar: 'بانتظار ردّك',
  },
  'staff.answered': { en: 'Answered', ckb: 'وەڵامدراوە', ar: 'تمت الإجابة' },
  'staff.available': { en: 'Available', ckb: 'هەیە', ar: 'متوفر' },
  'staff.unavailable': { en: 'Not available', ckb: 'نییە', ar: 'غير متوفر' },
  'staff.reservations': { en: 'Reserved', ckb: 'دانراوەکان', ar: 'الحجوزات' },
  'staff.noReservations': {
    en: 'Nothing is reserved. When a patient reserves a medicine, it appears here.',
    ckb: 'هیچ شتێک دانەنراوە. کاتێک نەخۆشێک دەرمانێک داوا دەکات، لێرە دەردەکەوێت.',
    ar: 'لا توجد حجوزات. عندما يحجز مريض دواءً يظهر هنا.',
  },
  'staff.toSetAside': {
    en: 'to set aside',
    ckb: 'پێویستە دابنرێن',
    ar: 'بانتظار وضعها جانبًا',
  },
  'staff.ready': { en: 'Waiting for the patient', ckb: 'چاوەڕوانی نەخۆش', ar: 'بانتظار المريض' },
  'staff.setAside': { en: 'Set aside', ckb: 'دامنا', ar: 'وضعته جانبًا' },
  'staff.pickup': { en: 'Pickup', ckb: 'وەرگرتن', ar: 'الاستلام' },
  'staff.pharmacy': { en: 'Pharmacy', ckb: 'دەرمانخانە', ar: 'الصيدلية' },
  'staff.code': { en: 'Code from the patient', ckb: 'کۆدی نەخۆشەکە', ar: 'رمز المريض' },
  'staff.codeHint': {
    en: 'The code is checked after the sixth character.',
    ckb: 'دوای پیتی شەشەم، کۆدەکە خۆی دەپشکنرێت.',
    ar: 'يُفحص الرمز تلقائيًا بعد الحرف السادس.',
  },
  'staff.handOver': {
    en: 'The code is right. Hand over:',
    ckb: 'کۆدەکە ڕاستە. ئەمەی بدەرێ:',
    ar: 'الرمز صحيح. سلّمه:',
  },
  'staff.collected': { en: 'Collected', ckb: 'وەریگرت', ar: 'تم الاستلام' },
  'staff.done': {
    en: 'Done. The patient has the medicine.',
    ckb: 'تەواو. نەخۆشەکە دەرمانەکەی وەرگرت.',
    ar: 'تم. استلم المريض الدواء.',
  },

  'demo.title': { en: 'Demo', ckb: 'نموونە', ar: 'العرض' },
  'demo.reset': {
    en: 'Reset demo',
    ckb: 'نموونەکە لە سەرەتاوە دەستپێبکەوە',
    ar: 'إعادة العرض من البداية',
  },
  'demo.phones': {
    en: 'Open a role on a phone. The phone must use the same Wi-Fi as this laptop.',
    ckb: 'ڕۆڵێک لەسەر مۆبایل بکەرەوە. دەبێت مۆبایلەکە لەسەر هەمان وایفای ئەم لاپتۆپە بێت.',
    ar: 'افتح دورًا على الهاتف. يجب أن يكون الهاتف على شبكة الواي فاي نفسها لهذا الحاسوب.',
  },
  'demo.address': {
    en: 'Address of this laptop',
    ckb: 'ناونیشانی ئەم لاپتۆپە',
    ar: 'عنوان هذا الحاسوب',
  },
  'demo.noNetwork': {
    en: 'This laptop is not connected to a network, so phones cannot open the demo.',
    ckb: 'ئەم لاپتۆپە بە هیچ تۆڕێکەوە نەبەستراوەتەوە، بۆیە مۆبایل ناتوانێت نموونەکە بکاتەوە.',
    ar: 'هذا الحاسوب غير متصل بشبكة، لذلك لا يمكن للهواتف فتح العرض.',
  },

  'error.offline': {
    en: 'No connection to the demo. Check the Wi-Fi and try again.',
    ckb: 'پەیوەندی بە نموونەکەوە نییە. وایفایەکە بپشکنە و دووبارە هەوڵ بدەرەوە.',
    ar: 'لا يوجد اتصال بالعرض. تحقق من الواي فاي وحاول مرة أخرى.',
  },
  'error.unexpected': {
    en: 'Something went wrong. Please try again.',
    ckb: 'هەڵەیەک ڕوویدا. تکایە دووبارە هەوڵ بدەرەوە.',
    ar: 'حدث خطأ ما. يرجى المحاولة مرة أخرى.',
  },
  'error.changed': {
    en: 'This has already changed. The page now shows the newest state.',
    ckb: 'ئەمە پێشتر گۆڕاوە. پەڕەکە ئێستا دوایین دۆخ پیشان دەدات.',
    ar: 'لقد تغيّر هذا من قبل. تعرض الصفحة الآن أحدث حالة.',
  },
  'error.code': {
    en: 'This code is not right for this pharmacy. Check it with the patient.',
    ckb: 'ئەم کۆدە بۆ ئەم دەرمانخانەیە ڕاست نییە. لەگەڵ نەخۆشەکە بیپشکنەوە.',
    ar: 'هذا الرمز غير صحيح لهذه الصيدلية. تحقق منه مع المريض.',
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
