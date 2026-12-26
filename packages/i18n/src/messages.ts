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
    en: 'Demo – invented pharmacies',
    ckb: 'نموونەی تاقیکاری – دەرمانخانەکان دروستکراون',
    ar: 'عرض تجريبي – صيدليات غير حقيقية',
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

  'time.now': { en: 'just now', ckb: 'هەر ئێستا', ar: 'الآن' },
  'time.minutes': {
    en: '{minutes} min ago',
    ckb: 'پێش {minutes} خولەک',
    ar: '{minutes, plural, one {قبل دقيقة} two {قبل دقيقتين} few {قبل {minutes} دقائق} other {قبل {minutes} دقيقة}}',
  },
  'time.left': {
    en: '{minutes} minutes left',
    ckb: '{minutes} خولەک ماوە',
    ar: '{minutes, plural, two {بقيت دقيقتان} few {بقيت {minutes} دقائق} other {بقيت {minutes} دقيقة}}',
  },
  'time.leftSoon': {
    en: 'Less than a minute left',
    ckb: 'کەمتر لە خولەکێک ماوە',
    ar: 'بقي أقل من دقيقة',
  },

  'sound.title': { en: 'Sound', ckb: 'دەنگ', ar: 'الصوت' },
  'sound.staff': {
    en: 'For new requests and reservations. A reservation rings again every 2 minutes until you answer it.',
    ckb: 'بۆ داواکاریی نوێ و دانراوەکان. دانراوێک هەر ٢ خولەک جارێک زەنگ لێ دەداتەوە تا وەڵامی دەدەیتەوە.',
    ar: 'للطلبات الجديدة والحجوزات. يتكرر رنين الحجز كل دقيقتين حتى ترد عليه.',
  },
  'sound.patient': {
    en: 'When a pharmacy has your medicine or sets it aside. It works while this page is open.',
    ckb: 'کاتێک دەرمانخانەیەک دەرمانەکەتی هەبێت یان بۆت دابنێت. تەنها کاتێک ئەم پەڕەیە کراوە بێت کار دەکات.',
    ar: 'عندما يتوفر دواؤك في صيدلية أو تضعه جانبًا. يعمل ما دامت هذه الصفحة مفتوحة.',
  },
  'sound.blocked': {
    en: 'This page is silent until you touch it once.',
    ckb: 'ئەم پەڕەیە بێدەنگە تا جارێک دەستی لێ دەدەیت.',
    ar: 'هذه الصفحة صامتة حتى تلمسها مرة واحدة.',
  },
  'sound.allow': { en: 'Turn on sound', ckb: 'دەنگ بکەرەوە', ar: 'تشغيل الصوت' },

  'news.all': {
    en: 'All notices',
    ckb: 'هەموو ئاگادارکردنەوەکان',
    ar: 'كل الإشعارات',
  },
  'news.request': { en: 'New request', ckb: 'داواکاریی نوێ', ar: 'طلب جديد' },
  'news.reserved': {
    en: 'Reserved. Please set it aside.',
    ckb: 'نەخۆشێک داوای کرد. تکایە دایبنێ.',
    ar: 'تم حجزه. يرجى وضعه جانبًا.',
  },
  'news.cancelled': {
    en: 'The patient cancelled. You can put it back.',
    ckb: 'نەخۆشەکە هەڵیوەشاندەوە. دەتوانیت بیگەڕێنیتەوە شوێنی خۆی.',
    ar: 'ألغى المريض الحجز. يمكنك إعادته إلى مكانه.',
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
  'form.injection': { en: 'injection', ckb: 'دەرزی', ar: 'حقن' },
  'form.sachet': { en: 'sachets', ckb: 'کیسە', ar: 'أكياس' },
  'form.syrup': { en: 'syrup', ckb: 'شروب', ar: 'شراب' },
  'form.drops': { en: 'drops', ckb: 'دڵۆپە', ar: 'قطرة' },
  'form.cream': { en: 'cream or ointment', ckb: 'کرێم یان مەرهەم', ar: 'كريم أو مرهم' },
  'form.suppository': { en: 'suppositories', ckb: 'شیاف', ar: 'تحاميل' },
  'form.other': { en: 'other form', ckb: 'جۆری تر', ar: 'شكل آخر' },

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

  'pharmacy.details': { en: 'Details', ckb: 'وردەکاری', ar: 'التفاصيل' },
  'pharmacy.address': { en: 'Address', ckb: 'ناونیشان', ar: 'العنوان' },
  'pharmacy.hours': { en: 'Opening hours', ckb: 'کاتی کارکردن', ar: 'ساعات العمل' },
  'pharmacy.phone': { en: 'Phone', ckb: 'ژمارەی تەلەفۆن', ar: 'رقم الهاتف' },
  'pharmacy.openUntil': {
    en: 'Open until {time}',
    ckb: 'کراوەیە تا {time}',
    ar: 'مفتوحة حتى {time}',
  },
  'pharmacy.opensAt': {
    en: 'Closed, opens at {time}',
    ckb: 'داخراوە، کاتژمێر {time} دەکرێتەوە',
    ar: 'مغلقة، تفتح الساعة {time}',
  },
  'pharmacy.invented': {
    en: 'Invented for this demo. The number does not work.',
    ckb: 'بۆ ئەم نموونەیە دروستکراوە. ژمارەکە کار ناکات.',
    ar: 'بيانات مختلقة لهذا العرض. الرقم لا يعمل.',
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
  'find.search': { en: 'Search for a medicine', ckb: 'بۆ دەرمانێک بگەڕێ', ar: 'ابحث عن دواء' },
  'find.clear': { en: 'Clear the search', ckb: 'گەڕانەکە بسڕەوە', ar: 'مسح البحث' },
  'find.form': { en: 'Form', ckb: 'جۆر', ar: 'الشكل' },
  'find.allForms': { en: 'All forms', ckb: 'هەموو جۆرەکان', ar: 'كل الأشكال' },
  'find.count': {
    en: '{count, plural, one {# medicine} other {{count} medicines}}',
    ckb: '{count} دەرمان',
    ar: 'عدد الأدوية: {count}',
  },
  'find.more': {
    en: 'The first {shown} of {count} medicines. Type to find yours.',
    ckb: 'یەکەم {shown} لە {count} دەرمان. بنووسە بۆ دۆزینەوەی دەرمانەکەت.',
    ar: 'أول {shown} من {count} دواء. اكتب للعثور على دوائك.',
  },
  'find.none': {
    en: 'No medicine found. Try another spelling or form.',
    ckb: 'هیچ دەرمانێک نەدۆزرایەوە. بە شێوەیەکی تر بینووسە یان جۆرێکی تر هەڵبژێرە.',
    ar: 'لم يُعثر على دواء. جرّب كتابة أخرى أو شكلًا آخر.',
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
  'patient.cancel': { en: 'Cancel reservation', ckb: 'هەڵوەشاندنەوەی دانان', ar: 'إلغاء الحجز' },
  'patient.cancelAsk': {
    en: 'Cancel this reservation?',
    ckb: 'ئەم دانانە هەڵدەوەشێنیتەوە؟',
    ar: 'هل تريد إلغاء هذا الحجز؟',
  },
  'patient.cancelText': {
    en: 'The pharmacy will be told. A code you already have stops working. You can then choose a pharmacy again.',
    ckb: 'دەرمانخانەکە ئاگادار دەکرێتەوە. ئەگەر کۆدت هەبێت، چیتر کار ناکات. دواتر دەتوانیت دووبارە دەرمانخانەیەک هەڵبژێریت.',
    ar: 'ستُبلَّغ الصيدلية. وإذا كان لديك رمز فسيتوقف عن العمل. يمكنك بعدها اختيار صيدلية من جديد.',
  },
  'patient.cancelYes': { en: 'Yes, cancel', ckb: 'بەڵێ، هەڵیبوەشێنەوە', ar: 'نعم، ألغِ الحجز' },
  'patient.keep': { en: 'No, keep it', ckb: 'نەخێر، با بمێنێت', ar: 'لا، أبقِه' },
  'patient.close': { en: 'Close request', ckb: 'داخستنی داواکاری', ar: 'إغلاق الطلب' },
  'patient.closeAsk': {
    en: 'Close this request?',
    ckb: 'ئەم داواکارییە دادەخەیت؟',
    ar: 'هل تريد إغلاق هذا الطلب؟',
  },
  'patient.closeText': {
    en: 'Pharmacies can no longer answer it. You can ask again at any time.',
    ckb: 'ئیتر دەرمانخانەکان ناتوانن وەڵامی بدەنەوە. هەر کاتێک بتەوێت دەتوانیت دووبارە بپرسیت.',
    ar: 'لن تتمكن الصيدليات من الرد عليه. يمكنك السؤال مجددًا في أي وقت.',
  },
  'patient.closeYes': { en: 'Yes, close', ckb: 'بەڵێ، دایبخە', ar: 'نعم، أغلقه' },
  'patient.closed': {
    en: 'You closed this request.',
    ckb: 'ئەم داواکارییەت داخست.',
    ar: 'لقد أغلقت هذا الطلب.',
  },
  'patient.ended': {
    en: 'The time of this request is over.',
    ckb: 'کاتی ئەم داواکارییە تەواو بوو.',
    ar: 'انتهى وقت هذا الطلب.',
  },
  'patient.declined': {
    en: '{pharmacy} could not hold it for you.',
    ckb: '{pharmacy} نەیتوانی بۆت دابنێت.',
    ar: 'لم تتمكن {pharmacy} من حجزه لك.',
  },
  'patient.cancelled': {
    en: 'You cancelled the reservation at {pharmacy}.',
    ckb: 'دانانەکەت لە {pharmacy} هەڵوەشاندەوە.',
    ar: 'ألغيت الحجز في {pharmacy}.',
  },
  'patient.history': { en: 'What happened', ckb: 'چی ڕوویدا', ar: 'ما الذي حدث' },
  'patient.keepOpen': {
    en: 'Keep this page open to hear when a pharmacy has it.',
    ckb: 'ئەم پەڕەیە بە کراوەیی بهێڵەوە، تا گوێت لێ بێت کاتێک دەرمانخانەیەک هەیەتی.',
    ar: 'أبقِ هذه الصفحة مفتوحة لتسمع عندما يتوفر في صيدلية.',
  },
  'event.asked': {
    en: 'You asked {count} pharmacies',
    ckb: 'پرسیارت لە {count} دەرمانخانە کرد',
    ar: 'عدد الصيدليات التي سألتها: {count}',
  },
  'event.offer': { en: '{pharmacy} has it', ckb: '{pharmacy} هەیەتی', ar: 'متوفر في {pharmacy}' },
  'event.withdrawn': {
    en: '{pharmacy} no longer has it',
    ckb: '{pharmacy} چیتر نییەتی',
    ar: 'لم يعد متوفرًا في {pharmacy}',
  },
  'event.reserved': {
    en: 'You reserved it at {pharmacy}',
    ckb: 'داوات کرد {pharmacy} بۆت دابنێت',
    ar: 'حجزته في {pharmacy}',
  },
  'event.ready': {
    en: '{pharmacy} set it aside for you',
    ckb: '{pharmacy} بۆی دانایت',
    ar: 'وضعته {pharmacy} جانبًا لك',
  },
  'event.collected': {
    en: 'You collected it at {pharmacy}',
    ckb: 'لە {pharmacy} وەرتگرت',
    ar: 'استلمته من {pharmacy}',
  },
  'status.offers': {
    en: '{count} pharmacies have it',
    ckb: '{count} دەرمانخانە هەیانە',
    ar: 'عدد الصيدليات التي يتوفر فيها: {count}',
  },
  'status.pending': {
    en: 'Waiting for {pharmacy} to set it aside',
    ckb: 'چاوەڕوانیت {pharmacy} بۆت دابنێت',
    ar: 'في انتظار أن تضعه {pharmacy} جانبًا',
  },
  'status.ready': {
    en: 'Ready at {pharmacy}',
    ckb: 'لە {pharmacy} ئامادەیە',
    ar: 'جاهز في {pharmacy}',
  },
  'legend.yes': {
    en: '{count, plural, one {{count} has it} other {{count} have it}}',
    ckb: '{count} هەیەتی',
    ar: 'متوفر: {count}',
  },
  'legend.no': {
    en: '{count} not available',
    ckb: '{count} نییەتی',
    ar: 'غير متوفر: {count}',
  },
  'legend.waiting': {
    en: '{count} still to answer',
    ckb: '{count} هێشتا وەڵامی نەداوەتەوە',
    ar: 'لم تُجب بعد: {count}',
  },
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
  'staff.changeAnswer': { en: 'Change answer', ckb: 'گۆڕینی وەڵام', ar: 'تغيير الإجابة' },
  'staff.closed': { en: 'Request closed', ckb: 'داواکارییەکە داخراوە', ar: 'أُغلق الطلب' },
  'staff.closedOnes': { en: 'Closed', ckb: 'داخراوەکان', ar: 'المغلقة' },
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
  'staff.cannotHold': { en: "Can't hold", ckb: 'ناتوانم دایبنێم', ar: 'لا يمكنني حجزه' },
  'staff.outOfStock': { en: 'Out of stock', ckb: 'نەماوە', ar: 'نفد من المخزون' },
  'staff.notNow': {
    en: "Can't set it aside now",
    ckb: 'ئێستا ناتوانم لای خۆم دایبنێم',
    ar: 'لا يمكن وضعه جانبًا الآن',
  },
  'staff.otherReason': { en: 'Other reason', ckb: 'هۆکاری تر', ar: 'سبب آخر' },
  'staff.ended': { en: 'Earlier', ckb: 'پێشتر', ar: 'سابقًا' },
  'staff.handedOver': { en: 'Handed over', ckb: 'بە نەخۆشەکە درا', ar: 'تم التسليم' },
  'staff.waitingToSetAside': {
    en: '{count, plural, one {{count} reservation} other {{count} reservations}} to set aside',
    ckb: '{count} دانراو پێویستە دابنرێت',
    ar: 'حجوزات بانتظار وضعها جانبًا: {count}',
  },
  'staff.cancelled': {
    en: 'Cancelled by the patient',
    ckb: 'نەخۆشەکە هەڵیوەشاندەوە',
    ar: 'ألغاه المريض',
  },
  'staff.declined': {
    en: 'You could not hold it',
    ckb: 'نەتانتوانی دایبنێن',
    ar: 'لم تتمكنوا من حجزه',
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

  'pause.title': { en: 'New requests', ckb: 'داواکاریی نوێ', ar: 'الطلبات الجديدة' },
  'pause.running': {
    en: 'You receive new requests.',
    ckb: 'داواکاریی نوێت بۆ دێت.',
    ar: 'تصلك الطلبات الجديدة.',
  },
  'pause.hint': {
    en: 'Reservations still arrive during a pause.',
    ckb: 'لە کاتی ڕاگرتندا دانراوەکان هەر دێن.',
    ar: 'تستمر الحجوزات في الوصول أثناء الإيقاف.',
  },
  'pause.start': { en: 'Pause', ckb: 'ڕایبگرە', ar: 'إيقاف مؤقت' },
  'pause.minutes': { en: '{minutes} minutes', ckb: '{minutes} خولەک', ar: '{minutes} دقيقة' },
  'pause.open': { en: 'Until I resume', ckb: 'تا خۆم دەستی پێ دەکەمەوە', ar: 'حتى أستأنف' },
  'pause.until': {
    en: 'Paused until {time}, {minutes} min left',
    ckb: 'تا کاتژمێر {time} ڕاگیراوە، {minutes} خولەک ماوە',
    ar: 'متوقفة حتى الساعة {time}، المتبقي بالدقائق: {minutes}',
  },
  'pause.untilResumed': {
    en: 'Paused until you resume',
    ckb: 'ڕاگیراوە تا خۆت دەستی پێ دەکەیتەوە',
    ar: 'متوقفة حتى تستأنف',
  },
  'pause.resume': { en: 'Resume', ckb: 'دەستی پێ بکەوە', ar: 'استئناف' },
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
  'error.noPharmacy': {
    en: 'No pharmacy takes new requests at the moment. Please try again later.',
    ckb: 'لە ئێستادا هیچ دەرمانخانەیەک داواکاریی نوێ وەرناگرێت. تکایە دواتر هەوڵ بدەرەوە.',
    ar: 'لا تستقبل أي صيدلية طلبات جديدة الآن. يرجى المحاولة لاحقًا.',
  },
  'error.answer': {
    en: 'This answer cannot be changed now.',
    ckb: 'لە ئێستادا ئەم وەڵامە ناگۆڕدرێت.',
    ar: 'لا يمكن تغيير هذه الإجابة الآن.',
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
