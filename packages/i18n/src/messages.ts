import { pushTexts } from './push.ts'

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
    en: '{minutes, plural, one {# minute} other {# minutes}} left',
    ckb: '{minutes} خولەک ماوە',
    ar: '{minutes, plural, one {بقيت دقيقة واحدة} two {بقيت دقيقتان} few {بقيت {minutes} دقائق} other {بقيت {minutes} دقيقة}}',
  },
  'time.leftSoon': {
    en: 'Less than a minute left',
    ckb: 'کەمتر لە خولەکێک ماوە',
    ar: 'بقي أقل من دقيقة',
  },

  'sound.title': { en: 'Sound', ckb: 'دەنگ', ar: 'الصوت' },
  'sound.staff': {
    en: 'For new requests and reservations. A reservation rings again and again until you answer it.',
    ckb: 'بۆ داواکاریی نوێ و دانراوەکان. دانراوێک دووبارە و دووبارە زەنگ لێ دەداتەوە تا وەڵامی دەدەیتەوە.',
    ar: 'للطلبات الجديدة والحجوزات. يتكرر رنين الحجز حتى ترد عليه.',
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
  'news.lapsed': {
    en: 'Not set aside in time. The patient can choose another pharmacy.',
    ckb: 'لە کاتی دیاریکراودا دانەنرا. نەخۆشەکە دەتوانێت دەرمانخانەیەکی تر هەڵبژێرێت.',
    ar: 'لم يوضع جانبًا في الوقت المحدد. يمكن للمريض اختيار صيدلية أخرى.',
  },
  'news.expired': {
    en: 'The patient did not come in time. You can put it back.',
    ckb: 'نەخۆشەکە لە کاتی دیاریکراودا نەهات. دەتوانیت بیگەڕێنیتەوە شوێنی خۆی.',
    ar: 'لم يأتِ المريض في الوقت المحدد. يمكنك إعادته إلى مكانه.',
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
  'install.title': { en: 'Install Dawa', ckb: 'دامەزراندنی دەوا', ar: 'تثبيت دوا' },
  'install.apple1': {
    en: 'Tap the Share button of the browser. On some iPhones it is behind the three dots.',
    ckb: 'دوگمەی هاوبەشکردنی وێبگەڕەکە دابگرە. لە هەندێک iPhone لە پشت سێ خاڵەکەیە.',
    ar: 'اضغط زر المشاركة في المتصفح. في بعض أجهزة iPhone تجده خلف النقاط الثلاث.',
  },
  'install.apple2': {
    en: 'Choose “Add to Home Screen”. If you see “Open as Web App”, leave it on. Then tap “Add”.',
    ckb: '«Add to Home Screen» (إضافة إلى الشاشة الرئيسية) هەڵبژێرە. ئەگەر «Open as Web App»ت بینی، با کراوە بێت. پاشان «Add» دابگرە.',
    ar: 'اختر «إضافة إلى الشاشة الرئيسية». إن رأيت خيار الفتح كتطبيق ويب (Open as Web App) فاتركه مفعّلًا. ثم اضغط «إضافة».',
  },
  'install.other1': {
    en: 'Open the menu of the browser, usually three dots.',
    ckb: 'مێنیوی وێبگەڕەکە بکەرەوە، زۆربەی جار سێ خاڵە.',
    ar: 'افتح قائمة المتصفح، وهي عادةً ثلاث نقاط.',
  },
  'install.other2': {
    en: 'Choose “Install app” or “Add to Home screen”.',
    ckb: '«Install app» (تثبيت التطبيق) یان «Add to Home screen» (إضافة إلى الشاشة الرئيسية) هەڵبژێرە.',
    ar: 'اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».',
  },
  'install.missing': {
    en: 'Is this not in the menu? Open this page in Chrome, or on an iPhone in Safari.',
    ckb: 'ئەمە لە مێنیوەکەدا نییە؟ ئەم پەڕەیە لە Chrome بکەرەوە، لە iPhone لە Safari.',
    ar: 'لا تجد ذلك في القائمة؟ افتح هذه الصفحة في Chrome، أو في Safari على iPhone.',
  },
  'install.last': {
    en: 'From now on, open Dawa with its new icon.',
    ckb: 'لەمەودوا دەوا بە ئایکۆنە نوێیەکەی بکەرەوە.',
    ar: 'من الآن فصاعدًا افتح دوا من أيقونته الجديدة.',
  },

  'push.title': {
    en: 'Alerts on a locked phone',
    ckb: 'ئاگادارکردنەوە لەسەر مۆبایلی داخراو',
    ar: 'تنبيهات على الهاتف المقفل',
  },
  'push.hint': {
    en: 'For new requests and reservations',
    ckb: 'بۆ داواکاری و دانراوی نوێ',
    ar: 'للطلبات والحجوزات الجديدة',
  },
  'push.rings': {
    en: 'With alerts, a device rings for each new request and reservation, also when Dawa is closed. A phone can still miss one, so look into Dawa regularly.',
    ckb: 'بە ئاگادارکردنەوە، ئامێرەکە بۆ هەر داواکاری و دانراوێکی نوێ زەنگ لێدەدات، تەنانەت کاتێک دەوا داخراوە. هێشتا دەکرێت مۆبایل یەکێکیان لەدەست بدات، بۆیە بەردەوام سەیری دەوا بکە.',
    ar: 'مع التنبيهات يرن الجهاز لكل طلب أو حجز جديد، حتى عندما يكون دوا مغلقًا. قد يفوت الهاتف أحدها، لذلك تفقّد دوا بانتظام.',
  },
  'push.none': {
    en: 'This server does not send alerts yet.',
    ckb: 'ئەم سێرڤەرە هێشتا ئاگادارکردنەوە نانێرێت.',
    ar: 'هذا الخادم لا يرسل تنبيهات بعد.',
  },
  'push.private': {
    en: 'An alert never names a medicine or a patient. Others can read a locked phone too.',
    ckb: 'ئاگادارکردنەوە هەرگیز ناوی دەرمان یان نەخۆش ناهێنێت. کەسانی تریش دەتوانن مۆبایلی داخراو بخوێننەوە.',
    ar: 'لا يذكر التنبيه أبدًا اسم دواء أو مريض. فقد يقرأ آخرون هاتفًا مقفلًا أيضًا.',
  },
  'push.switchOn': {
    en: 'Switch on alerts here',
    ckb: 'لێرە ئاگادارکردنەوە چالاک بکە',
    ar: 'تفعيل التنبيهات هنا',
  },
  'push.off': {
    en: 'This device gets no alerts. Dawa asks for permission, and then sends a test alert at once.',
    ckb: 'ئەم ئامێرە هیچ ئاگادارکردنەوەیەک وەرناگرێت. دەوا داوای مۆڵەت دەکات، پاشان یەکسەر تاقیکردنەوەیەک دەنێرێت.',
    ar: 'هذا الجهاز لا يتلقى تنبيهات. يطلب دوا الإذن ثم يرسل تنبيهًا تجريبيًا فورًا.',
  },
  'push.blocked': {
    en: 'This browser blocks the alerts of Dawa. Allow notifications for this page in the settings of the browser, and open the page again.',
    ckb: 'ئەم وێبگەڕە ئاگادارکردنەوەکانی دەوا ڕادەگرێت. لە ڕێکخستنەکانی وێبگەڕەکە ڕێگە بە ئاگادارکردنەوەی ئەم پەڕەیە بدە و دووبارە پەڕەکە بکەرەوە.',
    ar: 'هذا المتصفح يحظر تنبيهات دوا. اسمح بالإشعارات لهذه الصفحة في إعدادات المتصفح ثم افتح الصفحة من جديد.',
  },
  'push.unsupported': {
    en: 'This browser cannot show alerts. Use an up-to-date Chrome, Edge, Firefox or Safari.',
    ckb: 'ئەم وێبگەڕە ناتوانێت ئاگادارکردنەوە پیشان بدات. Chrome، Edge، Firefox یان Safari ی نوێ بەکاربهێنە.',
    ar: 'هذا المتصفح لا يستطيع عرض التنبيهات. استخدم إصدارًا حديثًا من Chrome أو Edge أو Firefox أو Safari.',
  },
  'push.apple': {
    en: 'An iPhone shows alerts only after Dawa is installed. Install it first, and then open Dawa from the Home Screen.',
    ckb: 'iPhone تەنها دوای دامەزراندنی دەوا ئاگادارکردنەوە پیشان دەدات. سەرەتا دایبمەزرێنە، پاشان دەوا لە شاشەی سەرەکییەوە بکەرەوە.',
    ar: 'لا يعرض iPhone التنبيهات إلا بعد تثبيت دوا. ثبّته أولًا ثم افتح دوا من الشاشة الرئيسية.',
  },
  'push.waiting': {
    en: 'A test alert is on its way. Lock the phone if you like: it should still ring.',
    ckb: 'تاقیکردنەوەیەک لە ڕێگایە. ئەگەر دەتەوێت مۆبایلەکە دابخە: دەبێت هەر زەنگ لێ بدات.',
    ar: 'تنبيه تجريبي في الطريق. أقفل الهاتف إن شئت: يجب أن يرن مع ذلك.',
  },
  'push.arrived': {
    en: 'The test alert has arrived. Alerts work on this device.',
    ckb: 'ئاگاداری تاقیکردنەوە گەیشت. ئاگادارکردنەوە لەسەر ئەم ئامێرە کار دەکات.',
    ar: 'وصل التنبيه التجريبي. التنبيهات تعمل على هذا الجهاز.',
  },
  'push.failed': {
    en: 'The test alert could not be sent. Dawa tries it again a few times.',
    ckb: 'ئاگاداری تاقیکردنەوە نەتوانرا بنێردرێت. دەوا چەند جارێکی تر هەوڵ دەدات.',
    ar: 'تعذر إرسال التنبيه التجريبي. يحاول دوا مرة أخرى عدة مرات.',
  },
  'push.silent': {
    en: 'No test alert arrived. Check that the phone is online, that it does not silence Dawa, and that saving battery does not stop the browser.',
    ckb: 'هیچ ئاگاداریی تاقیکردنەوەیەک نەگەیشت. دڵنیابە مۆبایلەکە بە ئینتەرنێتەوە بەستراوە، دەوا بێدەنگ ناکات، و پاشەکەوتکردنی پاتری وێبگەڕەکە ناوەستێنێت.',
    ar: 'لم يصل أي تنبيه تجريبي. تأكد من أن الهاتف متصل بالإنترنت، وأنه لا يكتم دوا، وأن توفير البطارية لا يوقف المتصفح.',
  },
  'push.broken': {
    en: 'This device gets no alerts any more. Switch them on again.',
    ckb: 'ئەم ئامێرە چیتر ئاگادارکردنەوە وەرناگرێت. دووبارە چالاکی بکەرەوە.',
    ar: 'لم يعد هذا الجهاز يتلقى تنبيهات. فعّلها من جديد.',
  },
  'push.test': {
    en: 'Send a test alert',
    ckb: 'ئاگاداریی تاقیکردنەوە بنێرە',
    ar: 'إرسال تنبيه تجريبي',
  },
  'push.devices': {
    en: 'Devices that get your alerts',
    ckb: 'ئەو ئامێرانەی ئاگادارکردنەوەکانت وەردەگرن',
    ar: 'الأجهزة التي تتلقى تنبيهاتك',
  },
  'push.lastArrived': {
    en: 'Last alert arrived',
    ckb: 'دوایین ئاگادارکردنەوە گەیشت',
    ar: 'وصل آخر تنبيه',
  },
  'push.neverArrived': {
    en: 'No alert has arrived yet',
    ckb: 'هێشتا هیچ ئاگادارکردنەوەیەک نەگەیشتووە',
    ar: 'لم يصل أي تنبيه بعد',
  },
  'push.brokenShort': {
    en: 'Gets no alerts any more',
    ckb: 'چیتر ئاگادارکردنەوە وەرناگرێت',
    ar: 'لم يعد يتلقى تنبيهات',
  },
  'push.remove': {
    en: 'No more alerts on this device',
    ckb: 'چیتر ئاگادارکردنەوە بۆ ئەم ئامێرە مەنێرە',
    ar: 'إيقاف التنبيهات على هذا الجهاز',
  },
  'push.removeText': {
    en: 'The device then gets no alerts for any pharmacy. You can switch them on again there.',
    ckb: 'ئیتر ئەم ئامێرە بۆ هیچ دەرمانخانەیەک ئاگادارکردنەوە وەرناگرێت. دەتوانیت لەوێ دووبارە چالاکی بکەیتەوە.',
    ar: 'لن يتلقى الجهاز بعدها تنبيهات لأي صيدلية. يمكنك تفعيلها هناك من جديد.',
  },
  ...pushTexts,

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
  'packs.of': {
    en: '{packs} of {all, plural, one {# pack} other {{all} packs}}',
    ckb: '{packs} لە {all} پاکەت',
    ar: '{packs} من أصل {all, plural, one {علبة واحدة} two {علبتين} few {{all} علب} other {{all} علبة}}',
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
  'pharmacy.openUntilDay': {
    en: 'Open until {day} {time}',
    ckb: 'کراوەیە تا {day} {time}',
    ar: 'مفتوحة حتى {day} {time}',
  },
  'pharmacy.openAlways': {
    en: 'Open day and night',
    ckb: 'شەو و ڕۆژ کراوەیە',
    ar: 'مفتوحة ليلًا ونهارًا',
  },
  'pharmacy.opensAt': {
    en: 'Closed, opens at {time}',
    ckb: 'داخراوە، کاتژمێر {time} دەکرێتەوە',
    ar: 'مغلقة، تفتح الساعة {time}',
  },
  'pharmacy.opensOnDay': {
    en: 'Closed, opens {day} {time}',
    ckb: 'داخراوە، {day} {time} دەکرێتەوە',
    ar: 'مغلقة، تفتح {day} {time}',
  },
  'pharmacy.closedNow': {
    en: 'Closed at the moment',
    ckb: 'لە ئێستادا داخراوە',
    ar: 'مغلقة حاليًا',
  },
  'hours.wholeDay': { en: '24 hours', ckb: '24 کاتژمێر', ar: '24 ساعة' },
  'hours.closed': { en: 'Closed', ckb: 'داخراوە', ar: 'مغلقة' },
  'hours.from': { en: 'from {time}', ckb: 'لە {time}ەوە', ar: 'من {time}' },
  'hours.until': { en: 'until {time}', ckb: 'تا {time}', ar: 'حتى {time}' },
  'day.today': { en: 'Today', ckb: 'ئەمڕۆ', ar: 'اليوم' },
  'day.1': { en: 'Monday', ckb: 'دووشەممە', ar: 'الاثنين' },
  'day.2': { en: 'Tuesday', ckb: 'سێشەممە', ar: 'الثلاثاء' },
  'day.3': { en: 'Wednesday', ckb: 'چوارشەممە', ar: 'الأربعاء' },
  'day.4': { en: 'Thursday', ckb: 'پێنجشەممە', ar: 'الخميس' },
  'day.5': { en: 'Friday', ckb: 'هەینی', ar: 'الجمعة' },
  'day.6': { en: 'Saturday', ckb: 'شەممە', ar: 'السبت' },
  'day.7': { en: 'Sunday', ckb: 'یەکشەممە', ar: 'الأحد' },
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

  'home.title': { en: 'Home', ckb: 'سەرەتا', ar: 'الرئيسية' },
  'home.nothing': {
    en: 'Nothing needs your attention right now.',
    ckb: 'ئێستا هیچ شتێک پێویستی بە سەرنجی تۆ نییە.',
    ar: 'لا شيء يحتاج إلى انتباهك الآن.',
  },
  'home.how': { en: 'How it works', ckb: 'چۆن کار دەکات', ar: 'كيف يعمل' },
  'home.ask': {
    en: 'Ask for a medicine. Pharmacies see the medicine, not who you are.',
    ckb: 'پرسیاری دەرمانێک بکە. دەرمانخانەکان دەرمانەکە دەبینن، نازانن تۆ کێیت.',
    ar: 'اسأل عن دواء. ترى الصيدليات الدواء، ولا تعرف من أنت.',
  },
  'home.answer': {
    en: 'See which pharmacies have it, and reserve it at one of them.',
    ckb: 'ببینە کام دەرمانخانە هەیەتی، و داوا لە یەکێکیان بکە بۆت دابنێت.',
    ar: 'اعرف أي الصيدليات يتوفر فيها، واحجزه في إحداها.',
  },
  'home.collect': {
    en: 'The pharmacy sets it aside. Collect it with your code before the time is over.',
    ckb: 'دەرمانخانەکە بۆت دادەنێت. پێش تەواوبوونی کاتەکە بە کۆدەکەت وەریبگرە.',
    ar: 'تضعه الصيدلية جانبًا لك. استلمه برمزك قبل انتهاء الوقت.',
  },
  'patient.title': { en: 'Find a medicine', ckb: 'دۆزینەوەی دەرمان', ar: 'البحث عن دواء' },
  'patient.find': { en: 'Find', ckb: 'گەڕان', ar: 'بحث' },
  'patient.activity': { en: 'Activity', ckb: 'چالاکی', ar: 'النشاط' },
  'patient.now': { en: 'Now', ckb: 'ئێستا', ar: 'الآن' },
  'patient.earlier': { en: 'Earlier', ckb: 'پێشتر', ar: 'سابقًا' },
  'pharmacies.title': { en: 'Your pharmacies', ckb: 'دەرمانخانەکانت', ar: 'صيدلياتك' },
  'pharmacies.away': {
    en: 'Does not take part at the moment',
    ckb: 'لە ئێستادا بەشدار نییە',
    ar: 'لا تشارك حاليًا',
  },
  'pharmacies.notThere': {
    en: 'This pharmacy does not take part at the moment. You cannot reserve anything there.',
    ckb: 'ئەم دەرمانخانەیە لە ئێستادا بەشدار نییە و ناتوانێت هیچت بۆ دابنێت.',
    ar: 'هذه الصيدلية لا تشارك حاليًا. لا يمكنك حجز أي شيء هناك.',
  },
  'pharmacies.requests': {
    en: 'Your requests there',
    ckb: 'داواکارییەکانت لەوێ',
    ar: 'طلباتك هناك',
  },
  'history.title': {
    en: 'All earlier requests',
    ckb: 'هەموو داواکارییەکانی پێشوو',
    ar: 'كل الطلبات السابقة',
  },
  'history.why': {
    en: 'Search by medicine or pharmacy',
    ckb: 'بە دەرمان یان دەرمانخانە بگەڕێ',
    ar: 'ابحث بالدواء أو الصيدلية',
  },
  'history.search': {
    en: 'Medicine or pharmacy',
    ckb: 'دەرمان یان دەرمانخانە',
    ar: 'دواء أو صيدلية',
  },
  'history.kind': { en: 'Which requests', ckb: 'کام داواکارییانە', ar: 'أي الطلبات' },
  'history.all': { en: 'All', ckb: 'هەموو', ar: 'الكل' },
  'history.collected': { en: 'Collected', ckb: 'وەرگیراو', ar: 'مستلَمة' },
  'history.not': { en: 'Not collected', ckb: 'وەرنەگیراو', ar: 'غير مستلَمة' },
  'history.count': {
    en: '{count, plural, one {# request} other {{count} requests}}',
    ckb: '{count} داواکاری',
    ar: 'عدد الطلبات: {count}',
  },
  'history.loading': {
    en: 'Loading older requests…',
    ckb: 'داواکارییە کۆنەکان بار دەکرێن…',
    ar: 'يجري تحميل الطلبات الأقدم…',
  },
  'history.more': { en: 'Show more', ckb: 'زیاتر پیشان بدە', ar: 'عرض المزيد' },
  'history.again': { en: 'Try again', ckb: 'دووبارە هەوڵ بدەوە', ar: 'حاول مرة أخرى' },
  'history.none': {
    en: 'Nothing found. Medicines of the list are written in Latin letters, for example Paracetamol.',
    ckb: 'هیچ نەدۆزرایەوە. دەرمانەکانی لیستەکە بە پیتی لاتینی نووسراون، بۆ نموونە Paracetamol.',
    ar: 'لم يُعثر على شيء. أدوية القائمة مكتوبة بأحرف لاتينية، مثل Paracetamol.',
  },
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
    en: '{count, plural, one {# result} other {{count} results}}',
    ckb: '{count} ئەنجام',
    ar: 'عدد النتائج: {count}',
  },
  'find.more': {
    en: 'The first {shown} of {count} results. Type more to find yours.',
    ckb: 'یەکەم {shown} لە {count} ئەنجام. زیاتر بنووسە بۆ دۆزینەوەی دەرمانەکەت.',
    ar: 'أول {shown} من {count} نتيجة. اكتب المزيد للعثور على دوائك.',
  },
  'find.similar': {
    en: 'Not found. Names that are written in a similar way are often other medicines:',
    ckb: 'نەدۆزرایەوە. ئەو ناوانەی بە شێوەیەکی نزیک دەنووسرێن زۆرجار دەرمانی ترن:',
    ar: 'لم يُعثر عليه. الأسماء المتشابهة في الكتابة هي غالبًا أدوية أخرى:',
  },
  'find.controlled': {
    en: 'This medicine cannot be asked for here. Please ask your doctor or a pharmacist directly.',
    ckb: 'لێرەدا ناتوانرێت داوای ئەم دەرمانە بکرێت. تکایە ڕاستەوخۆ لە پزیشکەکەت یان دەرمانسازێک بپرسە.',
    ar: 'لا يمكن طلب هذا الدواء هنا. يُرجى سؤال طبيبك أو صيدلي مباشرة.',
  },
  'find.how': {
    en: 'Type the name on the box or the scientific name, in English, Arabic or Kurdish.',
    ckb: 'ناوی سەر پاکەتەکە یان ناوی زانستی بنووسە، بە ئینگلیزی، عەرەبی یان کوردی.',
    ar: 'اكتب الاسم الموجود على العلبة أو الاسم العلمي، بالإنجليزية أو العربية أو الكردية.',
  },
  'find.opened': {
    en: 'You looked at',
    ckb: 'ئەوانەی بینیوتن',
    ar: 'ما اطلعت عليه',
  },
  'find.notStored': {
    en: 'Only until you close this page. Nothing is stored.',
    ckb: 'تەنها تا داخستنی ئەم پەڕەیە. هیچ شتێک هەڵناگیرێت.',
    ar: 'فقط حتى تغلق هذه الصفحة. لا يُحفظ أي شيء.',
  },
  'find.forget': {
    en: 'Clear',
    ckb: 'بیسڕەوە',
    ar: 'مسح',
  },
  'find.didYouMean': {
    en: 'Did you mean…?',
    ckb: 'مەبەستت ئەمە بوو…؟',
    ar: 'هل تقصد…؟',
  },
  'find.contains': {
    en: 'Contains',
    ckb: 'تێیدایە:',
    ar: 'يحتوي على',
  },
  'find.kinds': {
    en: '{count, plural, one {# kind} other {{count} kinds}}',
    ckb: '{count} جۆر',
    ar: 'عدد الأنواع: {count}',
  },
  'typed.ask': {
    en: 'Not in the list? Ask with a name',
    ckb: 'لە لیستەکەدا نییە؟ بە ناو داوا بکە',
    ar: 'ليس في القائمة؟ اطلب بالاسم',
  },
  'typed.askWhy': {
    en: 'Pharmacists read the name and say whether they have it.',
    ckb: 'دەرمانسازەکان ناوەکە دەخوێننەوە و دەڵێن هەیانە یان نا.',
    ar: 'يقرأ الصيادلة الاسم ويجيبون إن كان متوفرًا لديهم.',
  },
  'typed.title': {
    en: 'Ask with a name',
    ckb: 'بە ناو داوا بکە',
    ar: 'اطلب بالاسم',
  },
  'typed.how': {
    en: 'Write the name exactly as it is on the box or the prescription. Pharmacies read what you write, so write nothing about yourself.',
    ckb: 'ناوەکە ڕێک وەک سەر پاکەتەکە یان ڕەچەتەکە بنووسە. دەرمانخانەکان ئەوە دەخوێننەوە کە دەینووسیت، بۆیە هیچ شتێک لەبارەی خۆتەوە مەنووسە.',
    ar: 'اكتب الاسم تمامًا كما هو على العلبة أو الوصفة. تقرأ الصيدليات ما تكتبه، فلا تكتب شيئًا عن نفسك.',
  },
  'typed.name': {
    en: 'Name of the medicine',
    ckb: 'ناوی دەرمانەکە',
    ar: 'اسم الدواء',
  },
  'typed.strength': {
    en: 'Strength, if you know it',
    ckb: 'هێزی دەرمانەکە، ئەگەر دەیزانیت',
    ar: 'التركيز، إن كنت تعرفه',
  },
  'typed.strengthHint': {
    en: 'For example 500 mg',
    ckb: 'بۆ نموونە 500 mg',
    ar: 'مثلًا 500 mg',
  },
  'typed.form': {
    en: 'Form, if you know it',
    ckb: 'جۆر، ئەگەر دەیزانیت',
    ar: 'الشكل، إن كنت تعرفه',
  },
  'typed.formHint': {
    en: 'For example tablets or syrup',
    ckb: 'بۆ نموونە حەب یان شروب',
    ar: 'مثلًا أقراص أو شراب',
  },
  'typed.mark': {
    en: 'Typed name, not in the list',
    ckb: 'ناوی نووسراو، لە لیستەکەدا نییە',
    ar: 'اسم مكتوب، ليس في القائمة',
  },
  'typed.deleted': {
    en: 'Typed name, deleted',
    ckb: 'ناوی نووسراو، سڕاوەتەوە',
    ar: 'اسم مكتوب، حُذف',
  },
  'typed.search': {
    en: 'Search the list',
    ckb: 'لە لیستەکەدا بگەڕێ',
    ar: 'ابحث في القائمة',
  },
  'medicine.title': {
    en: 'Medicine',
    ckb: 'دەرمان',
    ar: 'الدواء',
  },
  'medicine.names': {
    en: 'Also called',
    ckb: 'ناوی تری',
    ar: 'يُسمى أيضًا',
  },
  'medicine.unchecked': {
    en: 'No pharmacist has checked these names yet.',
    ckb: 'هێشتا هیچ دەرمانسازێک ئەم ناوانەی نەپشکنیوە.',
    ar: 'لم يراجع أي صيدلي هذه الأسماء بعد.',
  },
  'medicine.brand': {
    en: 'You ask for the medicine in {brand}, of any brand. Not every strength below is sold as {brand}, so compare it with your box.',
    ckb: 'داوای ئەو دەرمانە دەکەیت کە لەناو {brand} دایە، لە هەر مارکەیەک بێت. هەموو هێزێکی خوارەوە بە ناوی {brand} نافرۆشرێت، بۆیە لەگەڵ پاکەتەکەت بەراوردی بکە.',
    ar: 'أنت تطلب الدواء الموجود في {brand}، من أي علامة تجارية. لا تُباع كل التركيزات أدناه باسم {brand}، لذلك قارنها بعلبتك.',
  },
  'medicine.same': {
    en: 'Same substance, taken in the same way as {brand}',
    ckb: 'هەمان ماددە، بە هەمان شێوەی {brand} بەکاردەهێنرێت',
    ar: 'نفس المادة، وتُستعمل بالطريقة نفسها مثل {brand}',
  },
  'medicine.others': {
    en: 'Other strengths and forms',
    ckb: 'هێز و جۆرەکانی تر',
    ar: 'تركيزات وأشكال أخرى',
  },
  'medicine.choose': {
    en: 'Choose the strength and form',
    ckb: 'هێز و جۆرەکە هەڵبژێرە',
    ar: 'اختر التركيز والشكل',
  },
  'ask.emergency': {
    en: 'Not for emergencies. If you need help now, go to a hospital.',
    ckb: 'بۆ باری فریاکەوتن نییە. ئەگەر ئێستا پێویستت بە یارمەتییە، بچۆ نەخۆشخانە.',
    ar: 'ليس للحالات الطارئة. إن احتجت إلى مساعدة الآن، فاذهب إلى المستشفى.',
  },
  'ask.prescription': {
    en: 'If a medicine needs a prescription, bring a valid one when you collect. Asking here does not replace it.',
    ckb: 'ئەگەر دەرمانێک پێویستی بە ڕەچەتە بوو، لە کاتی وەرگرتندا ڕەچەتەیەکی دروست بهێنە. داواکردن لێرە جێی ناگرێتەوە.',
    ar: 'إذا كان الدواء يحتاج إلى وصفة طبية، فأحضر وصفة سارية عند الاستلام. الطلب هنا لا يغني عنها.',
  },
  'medicine.prescription': {
    en: 'We do not know yet whether this medicine needs a prescription. If it does, bring it with you.',
    ckb: 'هێشتا نازانین ئایا ئەم دەرمانە پێویستی بە ڕەچەتە هەیە. ئەگەر هەیبوو، لەگەڵ خۆت بیهێنە.',
    ar: 'لا نعرف بعد إن كان هذا الدواء يحتاج إلى وصفة طبية. إن كان كذلك، فأحضرها معك.',
  },
  'sources.title': {
    en: 'Sources and licences',
    ckb: 'سەرچاوە و مۆڵەتەکان',
    ar: 'المصادر والتراخيص',
  },
  'sources.text': {
    en: 'Dawa uses lists that others have published. We shortened, connected and left out names. None of the publishers has checked or approved Dawa, and no pharmacist has checked the names yet.',
    ckb: 'دەوا ئەو لیستانە بەکاردەهێنێت کە کەسانی تر بڵاویان کردوونەتەوە. ئێمە ناوەکانمان کورت کردووەتەوە، بەیەکەوە بەستوومانن و هەندێکمان لابردووە. هیچ کام لە بڵاوکەرەوەکان دەوای نەپشکنیوە و پەسەندی نەکردووە، و هێشتا هیچ دەرمانسازێک ناوەکانی نەپشکنیوە.',
    ar: 'يستخدم دوا قوائم نشرها آخرون. لقد اختصرنا الأسماء وربطناها وحذفنا بعضها. لم يراجع أي من الناشرين دوا ولم يوافق عليه، ولم يراجع أي صيدلي الأسماء بعد.',
  },
  'sources.list': {
    en: 'The medicines with their strengths and forms',
    ckb: 'دەرمانەکان لەگەڵ هێز و جۆرەکانیان',
    ar: 'الأدوية مع تركيزاتها وأشكالها',
  },
  'sources.brands': {
    en: 'Names of brands, for searching',
    ckb: 'ناوی مارکەکان، بۆ گەڕان',
    ar: 'الأسماء التجارية، للبحث',
  },
  'sources.names': {
    en: 'Arabic and Kurdish names, for searching',
    ckb: 'ناوە عەرەبی و کوردییەکان، بۆ گەڕان',
    ar: 'الأسماء العربية والكردية، للبحث',
  },
  'sources.controlled': {
    en: 'Medicines that cannot be asked for',
    ckb: 'ئەو دەرمانانەی کە ناتوانرێت داوا بکرێن',
    ar: 'الأدوية التي لا يمكن طلبها',
  },
  'sources.typeface': {
    en: 'The typeface of the app',
    ckb: 'فۆنتی ئەپەکە',
    ar: 'خط التطبيق',
  },
  'sources.noTerms': {
    en: 'The publisher states no terms of use.',
    ckb: 'بڵاوکەرەوەکە هیچ مەرجێکی بەکارهێنانی نەنووسیوە.',
    ar: 'لا يذكر الناشر شروط استخدام.',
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
  'list.title': { en: 'My list', ckb: 'لیستەکەم', ar: 'قائمتي' },
  'list.how': {
    en: 'Pharmacies are asked for all of these at once.',
    ckb: 'لە یەک کاتدا پرسیاری هەموو ئەمانە لە دەرمانخانەکان دەکرێت.',
    ar: 'تُسأل الصيدليات عن كل هذه الأدوية معًا.',
  },
  'list.another': {
    en: 'Add another medicine',
    ckb: 'دەرمانێکی تر زیاد بکە',
    ar: 'أضف دواءً آخر',
  },
  'list.add': { en: 'Add to my list', ckb: 'زیادی بکە بۆ لیستەکەم', ar: 'أضفه إلى قائمتي' },
  'list.change': { en: 'Change my list', ckb: 'لیستەکەم بگۆڕە', ar: 'عدّل قائمتي' },
  'list.remove': { en: 'Remove', ckb: 'لایببە', ar: 'إزالة' },
  'list.leftOut': {
    en: '{count, plural, one {# medicine} other {# medicines}} of the earlier request could not be copied to the list.',
    ckb: '{count} دەرمانی داواکارییەکەی پێشوو نەتوانرا بخرێتە لیستەکەوە.',
    ar: 'أدوية من الطلب السابق تعذّر نقلها إلى القائمة: {count}',
  },
  'list.full': {
    en: 'One request can have {most, plural, one {# medicine} other {# medicines}}. For more, ask again after this one.',
    ckb: 'یەک داواکاری دەتوانێت {most} دەرمانی تێدا بێت. بۆ زیاتر، دوای ئەمە دووبارە بپرسە.',
    ar: 'أقصى عدد من الأدوية في الطلب الواحد هو {most}. لطلب المزيد، اسأل مرة أخرى بعد هذا الطلب.',
  },
  'medicines.more': {
    en: 'and {count} more',
    ckb: 'و {count}ی تر',
    ar: '{count, plural, one {ودواء آخر} two {ودواءان آخران} few {و{count} أدوية أخرى} other {و{count} دواءً آخر}}',
  },
  'request.reference': { en: 'Request', ckb: 'داواکاری', ar: 'الطلب' },
  'offer.title': {
    en: 'What pharmacies have',
    ckb: 'ئەوەی دەرمانخانەکان هەیانە',
    ar: 'المتوفر في الصيدليات',
  },
  'offer.has': {
    en: 'Has {count} of {all}',
    ckb: '{count} لە {all}ی هەیە',
    ar: 'المتوفر: {count} من {all}',
  },
  'offer.choose': {
    en: 'What do you want to reserve here?',
    ckb: 'دەتەوێت چی لێرە بۆت دابنرێت؟',
    ar: 'ما الذي تريد حجزه هنا؟',
  },
  'offer.reserved': { en: 'Already reserved', ckb: 'پێشتر دانراوە', ar: 'محجوز مسبقًا' },
  'offer.reserveSome': {
    en: 'Reserve {count, plural, one {# medicine} other {{count} medicines}}',
    ckb: '{count} دەرمانم بۆ دابنێ',
    ar: 'احجز {count, plural, one {دواءً واحدًا} two {دواءين} few {{count} أدوية} other {{count} دواءً}}',
  },
  'offer.means': {
    en: 'The pharmacist means this medicine',
    ckb: 'دەرمانسازەکە مەبەستی ئەم دەرمانەیە',
    ar: 'يقصد الصيدلي هذا الدواء',
  },
  'offer.typed': {
    en: 'You wrote',
    ckb: 'تۆ نووسیوتە',
    ar: 'ما كتبته',
  },
  'offer.check': {
    en: 'Compare name, strength and form with your box or prescription. If you are not sure, ask the pharmacy before you reserve.',
    ckb: 'ناو و هێز و جۆرەکە لەگەڵ پاکەتەکەت یان ڕەچەتەکەت بەراورد بکە. ئەگەر دڵنیا نیت، پێش ئەوەی بۆت دابنرێت لە دەرمانخانەکە بپرسە.',
    ar: 'قارن الاسم والتركيز والشكل بعلبتك أو وصفتك. إن لم تكن متأكدًا فاسأل الصيدلية قبل الحجز.',
  },
  'offer.look': {
    en: 'See the medicine',
    ckb: 'دەرمانەکە ببینە',
    ar: 'اطّلع على الدواء',
  },
  'offer.haveRead': {
    en: 'I have read the new answer',
    ckb: 'وەڵامە نوێیەکەم خوێندەوە',
    ar: 'قرأت الإجابة الجديدة',
  },
  'offer.see': {
    en: 'See the offer',
    ckb: 'پێشنیارەکە ببینە',
    ar: 'اطّلع على العرض',
  },
  'offer.fewer': {
    en: 'This pharmacy has fewer packs than you asked for. You can ask again for the rest.',
    ckb: 'ئەم دەرمانخانەیە پاکەتی کەمتری هەیە لەوەی داوات کردووە. دەتوانیت بۆ ئەوانی تر دووبارە بپرسیتەوە.',
    ar: 'لدى هذه الصيدلية علب أقل مما طلبت. يمكنك أن تسأل عن الباقي مرة أخرى.',
  },
  'offer.reservePacks': {
    en: 'Reserve {packs, plural, one {# pack} other {{packs} packs}}',
    ckb: '{packs} پاکەتم بۆ دابنێ',
    ar: 'احجز {packs, plural, one {علبة واحدة} two {علبتين} few {{packs} علب} other {{packs} علبة}}',
  },
  'offer.accept': {
    en: 'Yes, reserve this medicine',
    ckb: 'بەڵێ، ئەم دەرمانەم بۆ دابنێ',
    ar: 'نعم، احجز هذا الدواء',
  },
  'offer.unlisted': {
    en: 'Has it, but it cannot be reserved here. Call or go there.',
    ckb: 'هەیەتی، بەڵام لێرەوە ناتوانرێت دابنرێت. پەیوەندییان پێوە بکە یان بڕۆ بۆ ئەوێ.',
    ar: 'متوفر لديها، لكن لا يمكن حجزه هنا. اتصل بها أو اذهب إليها.',
  },
  'status.some': {
    en: '{status} ({count} of {all, plural, one {# medicine} other {# medicines}})',
    ckb: '{status} ({count} لە {all} دەرمان)',
    ar: '{status} ({count} من {all} أدوية)',
  },
  'legend.some': {
    en: '{count} can help',
    ckb: '{count} دەتوانن یارمەتی بدەن',
    ar: 'يمكنها المساعدة: {count}',
  },
  'patient.closeKeeps': {
    en: 'What you have reserved stays reserved.',
    ckb: 'ئەوەی بۆت دانراوە هەر بە دانراوی دەمێنێتەوە.',
    ar: 'وما حجزته يبقى محجوزًا.',
  },
  'patient.private': {
    en: 'Pharmacies see the medicine, not who is asking.',
    ckb: 'دەرمانخانەکان تەنها دەرمانەکە دەبینن، نازانن کێ دەپرسێت.',
    ar: 'ترى الصيدليات اسم الدواء فقط، ولا تعرف من يسأل.',
  },
  'patient.progress': {
    en: '{asked, plural, one {# pharmacy} other {# pharmacies}} asked, {answered} answered',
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
    en: 'Show the pharmacist this code, or say it.',
    ckb: 'ئەم کۆدە پیشانی دەرمانسازەکە بدە، یان پێی بڵێ.',
    ar: 'أرِ الصيدلي هذا الرمز، أو قله له.',
  },
  'patient.qr': {
    en: 'The pickup code as a QR code',
    ckb: 'کۆدی وەرگرتن وەک کۆدی QR',
    ar: 'رمز الاستلام على شكل رمز QR',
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
  'patient.lapsed': {
    en: '{pharmacy} did not set it aside in time.',
    ckb: '{pharmacy} لە کاتی دیاریکراودا بۆی دانەنایت.',
    ar: 'لم تضعه {pharmacy} جانبًا في الوقت المحدد.',
  },
  'patient.expired': {
    en: 'The time to collect it at {pharmacy} is over. The code no longer works.',
    ckb: 'کاتی وەرگرتنی لە {pharmacy} تەواو بوو. کۆدەکە چیتر کار ناکات.',
    ar: 'انتهى وقت استلامه من {pharmacy}. لم يعد الرمز يعمل.',
  },
  'patient.reminder': {
    en: 'Collect it soon. {pharmacy} keeps it until {time}.',
    ckb: 'زوو وەریبگرە. {pharmacy} تا {time} بۆت هەڵیدەگرێت.',
    ar: 'استلمه قريبًا. تحتفظ به {pharmacy} حتى الساعة {time}.',
  },
  'patient.collectBy': {
    en: 'Collect it by {time}',
    ckb: 'تا {time} وەریبگرە',
    ar: 'استلمه قبل الساعة {time}',
  },
  'patient.cancelled': {
    en: 'You cancelled the reservation at {pharmacy}.',
    ckb: 'دانانەکەت لە {pharmacy} هەڵوەشاندەوە.',
    ar: 'ألغيت الحجز في {pharmacy}.',
  },
  'patient.calledOff': {
    en: "{pharmacy} can't keep it for you after all. Don't go there for it.",
    ckb: '{pharmacy} ناتوانێت چیتر بۆت هەڵبگرێت. بۆ ئەوە مەچۆ بۆ ئەوێ.',
    ar: 'لم تعد {pharmacy} قادرة على الاحتفاظ به لك. لا تذهب إليها من أجله.',
  },
  'patient.refused': {
    en: '{pharmacy} did not hand it over. The pharmacist can tell you why.',
    ckb: '{pharmacy} دەرمانەکەی نەدا. دەرمانساز دەتوانێت هۆکارەکەت پێ بڵێت.',
    ar: 'لم تسلّمه {pharmacy}. يمكن للصيدلي أن يوضح لك السبب.',
  },
  'patient.stopped': {
    en: "{pharmacy} is not taking part at the moment. Don't go there.",
    ckb: 'لە ئێستادا {pharmacy} بەشدار نییە. مەچۆ بۆ ئەوێ.',
    ar: '{pharmacy} غير مشاركة حاليًا. لا تذهب إليها.',
  },
  'patient.allClosed': {
    en: 'All of them are closed now. You can reserve as soon as one opens.',
    ckb: 'ئێستا هەموویان داخراون. هەر کە یەکێکیان کرایەوە دەتوانیت بۆ خۆتی دابنێیت.',
    ar: 'كلها مغلقة الآن. يمكنك الحجز عندما تفتح إحداها.',
  },
  'patient.allClosedLong': {
    en: 'All of them are closed now. Ask again when one of them is open.',
    ckb: 'ئێستا هەموویان داخراون. کاتێک یەکێکیان کرایەوە دووبارە پرسیار بکە.',
    ar: 'كلها مغلقة الآن. اسأل مرة أخرى عندما تفتح إحداها.',
  },
  'status.allClosed': {
    en: 'Whoever has it is closed now',
    ckb: 'ئەوانەی هەیانە ئێستا داخراون',
    ar: 'الصيدليات التي يتوفر فيها الدواء مغلقة الآن',
  },
  'patient.chooseOther': {
    en: 'Choose another pharmacy below.',
    ckb: 'لە خوارەوە دەرمانخانەیەکی تر هەڵبژێرە.',
    ar: 'اختر صيدلية أخرى أدناه.',
  },
  'patient.history': { en: 'What happened', ckb: 'چی ڕوویدا', ar: 'ما الذي حدث' },
  'patient.keepOpen': {
    en: 'Keep this page open to hear when a pharmacy has it.',
    ckb: 'ئەم پەڕەیە بە کراوەیی بهێڵەوە، تا گوێت لێ بێت کاتێک دەرمانخانەیەک هەیەتی.',
    ar: 'أبقِ هذه الصفحة مفتوحة لتسمع عندما يتوفر في صيدلية.',
  },
  'event.asked': {
    en: 'You asked {count, plural, one {# pharmacy} other {# pharmacies}}',
    ckb: 'پرسیارت لە {count} دەرمانخانە کرد',
    ar: 'عدد الصيدليات التي سألتها: {count}',
  },
  'event.offer': { en: '{pharmacy} has it', ckb: '{pharmacy} هەیەتی', ar: 'متوفر في {pharmacy}' },
  'event.changed': {
    en: '{pharmacy} has changed its answer',
    ckb: '{pharmacy} وەڵامەکەی گۆڕی',
    ar: 'غيّرت {pharmacy} إجابتها',
  },
  'event.withdrawn': {
    en: '{pharmacy} no longer has it',
    ckb: '{pharmacy} چیتر نییەتی',
    ar: 'لم يعد متوفرًا في {pharmacy}',
  },
  'event.stopped': {
    en: '{pharmacy} stopped taking part, so your reservation there ended',
    ckb: '{pharmacy} چیتر بەشدار نەبوو، بۆیە دانانەکەت لەوێ کۆتایی هات',
    ar: 'توقفت {pharmacy} عن المشاركة، فانتهى حجزك فيها',
  },
  'event.calledOff': {
    en: '{pharmacy} could not keep it for you',
    ckb: '{pharmacy} نەیتوانی بۆت هەڵبگرێت',
    ar: 'لم تتمكن {pharmacy} من الاحتفاظ به لك',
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
    en: '{count, plural, one {# pharmacy has} other {# pharmacies have}} it',
    ckb: '{count} دەرمانخانە هەیانە',
    ar: 'عدد الصيدليات التي يتوفر فيها: {count}',
  },
  'status.pending': {
    en: 'Waiting for {pharmacy} to set it aside',
    ckb: 'چاوەڕوانیت {pharmacy} بۆت دابنێت',
    ar: 'في انتظار أن تضعه {pharmacy} جانبًا',
  },
  'status.ready': {
    en: 'Ready at {pharmacy} until {time}',
    ckb: 'تا {time} لە {pharmacy} ئامادەیە',
    ar: 'جاهز في {pharmacy} حتى الساعة {time}',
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
  'patient.sameAgain': {
    en: 'Ask for this again',
    ckb: 'دووبارە پرسیاری ئەمە بکە',
    ar: 'اسأل عنه مرة أخرى',
  },
  'patient.openEarlier': {
    en: 'Open that request',
    ckb: 'ئەو داواکارییە بکەرەوە',
    ar: 'افتح ذلك الطلب',
  },
  'patient.openAll': {
    en: 'See my requests',
    ckb: 'داواکارییەکانم ببینە',
    ar: 'اعرض طلباتي',
  },
  'patient.sameGone': {
    en: 'This can no longer be asked for.',
    ckb: 'چیتر ناتوانرێت پرسیاری ئەمە بکرێت.',
    ar: 'لم يعد السؤال عن هذا ممكنًا.',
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
  'staff.closedNow': {
    en: 'New requests come only while you are open.',
    ckb: 'داواکاریی نوێ تەنها کاتێک دێت کە کراوە بیت.',
    ar: 'لا تصلك طلبات جديدة إلا أثناء ساعات العمل.',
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
  'earlier.title': {
    en: 'Earlier requests',
    ckb: 'داواکارییەکانی پێشوو',
    ar: 'الطلبات السابقة',
  },
  'earlier.why': {
    en: 'Search by medicine or reference',
    ckb: 'بە دەرمان یان ژمارەی داواکاری بگەڕێ',
    ar: 'ابحث بالدواء أو برمز الطلب',
  },
  'earlier.search': {
    en: 'Medicine or reference',
    ckb: 'دەرمان یان ژمارەی داواکاری',
    ar: 'دواء أو رمز الطلب',
  },
  'earlier.period': {
    en: 'Closed requests of the last {days} days',
    ckb: 'داواکارییە داخراوەکانی {days} ڕۆژی ڕابردوو',
    ar: 'الطلبات المغلقة خلال آخر {days, plural, few {{days} أيام} other {{days} يومًا}}',
  },
  'earlier.answer': { en: 'Your answer', ckb: 'وەڵامی ئێوە', ar: 'إجابتكم' },
  'earlier.all': { en: 'All answers', ckb: 'هەموو وەڵامەکان', ar: 'كل الإجابات' },
  'earlier.had': { en: 'We had it', ckb: 'هەمانبوو', ar: 'كان متوفرًا' },
  'earlier.hadNot': { en: 'We did not have it', ckb: 'نەمانبوو', ar: 'لم يكن متوفرًا' },
  'earlier.noAnswer': { en: 'Not answered', ckb: 'وەڵام نەدراوەتەوە', ar: 'لم تتم الإجابة' },
  'earlier.found': {
    en: 'The requests are shown below.',
    ckb: 'داواکارییەکان لە خوارەوە پیشان دەدرێن.',
    ar: 'الطلبات معروضة أدناه.',
  },
  'earlier.none': {
    en: 'Nothing found. Requests that are still open are on the page before this one.',
    ckb: 'هیچ نەدۆزرایەوە. داواکارییە کراوەکان لە پەڕەی پێش ئەمەدان.',
    ar: 'لم يُعثر على شيء. الطلبات المفتوحة موجودة في الصفحة السابقة.',
  },
  'earlier.typed': {
    en: 'Names that patients have typed can be found for {days} days.',
    ckb: 'ئەو ناوانەی نەخۆشەکان نووسیویانە تا {days} ڕۆژ دەدۆزرێنەوە.',
    ar: 'يمكن العثور على الأسماء التي كتبها المرضى لمدة {days, plural, few {{days} أيام} other {{days} يومًا}}.',
  },
  'staff.available': { en: 'Available', ckb: 'هەیە', ar: 'متوفر' },
  'staff.unavailable': { en: 'Not available', ckb: 'نییە', ar: 'غير متوفر' },
  'staff.allAvailable': { en: 'All available', ckb: 'هەمووی هەیە', ar: 'كلها متوفرة' },
  'staff.noneAvailable': { en: 'None available', ckb: 'هیچیان نییە', ar: 'لا شيء متوفر' },
  'staff.some': {
    en: 'Only some packs',
    ckb: 'تەنها چەند پاکەتێک',
    ar: 'بعض العلب فقط',
  },
  'staff.someHow': {
    en: 'The patient sees the number and decides.',
    ckb: 'نەخۆشەکە ژمارەکە دەبینێت و بڕیار دەدات.',
    ar: 'يرى المريض العدد ويقرر.',
  },
  'staff.answerSome': {
    en: 'Answer with {packs, plural, one {# pack} other {{packs} packs}}',
    ckb: 'بە {packs} پاکەت وەڵام بدەوە',
    ar: 'أجب بـ{packs, plural, one {علبة واحدة} two {علبتين} few {{packs} علب} other {{packs} علبة}}',
  },
  'staff.changePacks': {
    en: 'Change the number',
    ckb: 'ژمارەکە بگۆڕە',
    ar: 'غيّر العدد',
  },
  'staff.choose': {
    en: 'Choose the medicine',
    ckb: 'دەرمانەکە هەڵبژێرە',
    ar: 'اختر الدواء',
  },
  'staff.chooseHow': {
    en: 'Search for the medicine that the patient means. The patient sees your choice and has to agree.',
    ckb: 'بگەڕێ بۆ ئەو دەرمانەی نەخۆشەکە مەبەستیەتی. نەخۆشەکە هەڵبژاردنەکەت دەبینێت و پێویستە ڕازی بێت.',
    ar: 'ابحث عن الدواء الذي يقصده المريض. يرى المريض اختيارك ويجب أن يوافق عليه.',
  },
  'staff.wrote': {
    en: 'The patient wrote',
    ckb: 'نەخۆشەکە نووسیویەتی',
    ar: 'كتب المريض',
  },
  'staff.controlled': {
    en: 'Nobody can ask for this medicine here. Answer with “Cannot be asked for here”.',
    ckb: 'کەس ناتوانێت لێرەدا داوای ئەم دەرمانە بکات. بە «لێرەدا ناتوانرێت داوا بکرێت» وەڵام بدەوە.',
    ar: 'لا يمكن لأحد طلب هذا الدواء هنا. أجب بـ«لا يمكن طلبه هنا».',
  },
  'staff.canGive': {
    en: 'How many packs can you give?',
    ckb: 'دەتوانیت چەند پاکەت بدەیت؟',
    ar: 'كم علبة يمكنك أن تعطي؟',
  },
  'staff.answerThis': {
    en: 'Answer with this medicine',
    ckb: 'بەم دەرمانە وەڵام بدەوە',
    ar: 'أجب بهذا الدواء',
  },
  'staff.other': {
    en: 'Choose another medicine',
    ckb: 'دەرمانێکی تر هەڵبژێرە',
    ar: 'اختر دواءً آخر',
  },
  'staff.unlisted': {
    en: 'We have it, but it is not in the list',
    ckb: 'هەمانە، بەڵام لە لیستەکەدا نییە',
    ar: 'متوفر لدينا، لكنه ليس في القائمة',
  },
  'staff.notAskable': {
    en: 'Cannot be asked for here',
    ckb: 'لێرەدا ناتوانرێت داوا بکرێت',
    ar: 'لا يمكن طلبه هنا',
  },
  'staff.send': {
    en: 'Send answers ({count} of {all})',
    ckb: 'ناردنی وەڵامەکان ({count} لە {all})',
    ar: 'أرسل الإجابات ({count} من {all})',
  },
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
  'staff.asideCount': {
    en: 'To set aside: {count}',
    ckb: 'پێویستە دابنرێن: {count}',
    ar: 'بانتظار وضعها جانبًا: {count}',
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
  'staff.lapsed': {
    en: 'Not set aside in time',
    ckb: 'لە کاتی دیاریکراودا دانەنرا',
    ar: 'لم يوضع جانبًا في الوقت المحدد',
  },
  'staff.expired': {
    en: 'Not collected in time',
    ckb: 'لە کاتی دیاریکراودا وەرنەگیرا',
    ar: 'لم يُستلم في الوقت المحدد',
  },
  'staff.keepUntil': {
    en: 'Keep it until {time}',
    ckb: 'تا {time} هەڵیبگرە',
    ar: 'احتفظ به حتى الساعة {time}',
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
  'staff.stopped': {
    en: 'Ended, because your pharmacy did not take part',
    ckb: 'کۆتایی هات، چونکە دەرمانخانەکەتان بەشدار نەبوو',
    ar: 'انتهى، لأن صيدليتكم لم تكن مشاركة',
  },
  'staff.calledOff': {
    en: 'You could not keep it',
    ckb: 'نەتانتوانی هەڵیبگرن',
    ar: 'لم تتمكنوا من الاحتفاظ به',
  },
  'staff.refused': { en: 'Not handed over', ckb: 'نەدرا بە نەخۆشەکە', ar: 'لم يُسلَّم' },
  'staff.tookNothing': {
    en: 'The patient took nothing',
    ckb: 'نەخۆشەکە هیچی نەبرد',
    ar: 'لم يأخذ المريض شيئًا',
  },
  'staff.notHandedOver': { en: 'Not handed over', ckb: 'نەیدەمێ', ar: 'لن أسلّمه' },
  'staff.whyNot': { en: 'Why is it not handed over?', ckb: 'بۆچی نادرێت؟', ar: 'لماذا لا يُسلَّم؟' },
  'staff.noPrescription': {
    en: 'Prescription missing or not valid',
    ckb: 'ڕەچەتە نییە یان دروست نییە',
    ar: 'الوصفة غير موجودة أو غير صالحة',
  },
  'staff.clinical': { en: 'Medical concern', ckb: 'نیگەرانیی پزیشکی', ar: 'سبب طبي' },
  'staff.putBack': {
    en: 'Recorded. You can put it back.',
    ckb: 'تۆمار کرا. دەتوانیت بیگەڕێنیتەوە شوێنی خۆی.',
    ar: 'تم التسجيل. يمكنك إعادته إلى مكانه.',
  },
  'staff.cannotKeep': { en: "Can't keep it", ckb: 'ناتوانم هەڵیبگرم', ar: 'لا يمكنني الاحتفاظ به' },
  'staff.callOffAsk': {
    en: 'Cancel this reservation?',
    ckb: 'ئەم دانانە هەڵدەوەشێنیتەوە؟',
    ar: 'هل تريد إلغاء هذا الحجز؟',
  },
  'staff.callOffText': {
    en: 'You have promised it, and the patient may be on the way. They are told at once, and your answer changes to "not available".',
    ckb: 'بەڵێنت پێی داوە، و لەوانەیە نەخۆشەکە لە ڕێگا بێت. یەکسەر ئاگادار دەکرێتەوە، و وەڵامەکەت دەبێتە «نییە».',
    ar: 'لقد وعدت به، وربما يكون المريض في الطريق. سيُبلَّغ فورًا، وتتغير إجابتك إلى «غير متوفر».',
  },
  'staff.callOffYes': {
    en: 'Yes, cancel it',
    ckb: 'بەڵێ، هەڵیبوەشێنەوە',
    ar: 'نعم، ألغِه',
  },
  'staff.promised': {
    en: 'Already set aside for others: {packs, plural, one {# pack} other {# packs}}',
    ckb: 'پێشتر بۆ کەسانی تر دانراوە: {packs} پاکەت',
    ar: 'موضوع جانبًا لآخرين: {packs, plural, one {علبة واحدة} two {علبتان} few {{packs} علب} other {{packs} علبة}}',
  },
  'staff.ready': { en: 'Waiting for the patient', ckb: 'چاوەڕوانی نەخۆش', ar: 'بانتظار المريض' },
  'staff.setAside': { en: 'Set aside', ckb: 'دامنا', ar: 'وضعته جانبًا' },
  'staff.pickup': { en: 'Pickup', ckb: 'وەرگرتن', ar: 'الاستلام' },
  'staff.pharmacy': { en: 'Pharmacy', ckb: 'دەرمانخانە', ar: 'الصيدلية' },
  'staff.code': { en: 'Code from the patient', ckb: 'کۆدی نەخۆشەکە', ar: 'رمز المريض' },
  'staff.scan': { en: 'Scan the code', ckb: 'سکانکردنی کۆدەکە', ar: 'مسح الرمز' },
  'staff.type': { en: 'Type the code', ckb: 'نووسینی کۆدەکە', ar: 'كتابة الرمز' },
  'staff.camera': { en: 'Picture of the camera', ckb: 'وێنەی کامێراکە', ar: 'صورة الكاميرا' },
  'staff.scanHint': {
    en: 'Hold the patient’s QR code in front of the camera.',
    ckb: 'کۆدی QRی نەخۆشەکە بخە بەردەم کامێراکە.',
    ar: 'ضع رمز QR الخاص بالمريض أمام الكاميرا.',
  },
  'staff.scanOther': {
    en: 'This is not a pickup code. Look for the code of the patient.',
    ckb: 'ئەمە کۆدی وەرگرتن نییە. کۆدی نەخۆشەکە بخە بەردەمی.',
    ar: 'هذا ليس رمز استلام. ضع رمز المريض أمام الكاميرا.',
  },
  'staff.scanRefused': {
    en: 'The browser does not allow the camera. Allow it in its settings, or type the code.',
    ckb: 'وێبگەڕەکە ڕێگە بە کامێرا نادات. لە ڕێکخستنەکانیدا ڕێگەی پێ بدە، یان کۆدەکە بنووسە.',
    ar: 'المتصفح لا يسمح باستخدام الكاميرا. اسمح بها في إعداداته، أو اكتب الرمز.',
  },
  'staff.scanBroken': {
    en: 'The camera does not work here. Type the code.',
    ckb: 'کامێراکە لێرە کار ناکات. کۆدەکە بنووسە.',
    ar: 'الكاميرا لا تعمل هنا. اكتب الرمز.',
  },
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
  'staff.readRecall': {
    en: 'The code is right. Read the recall first:',
    ckb: 'کۆدەکە ڕاستە. سەرەتا ئاگاداریی کشانەوەکە بخوێنەوە:',
    ar: 'الرمز صحيح. اقرأ إشعار السحب أولًا:',
  },
  'staff.allRecalled': {
    en: 'The code is right, but all of it was recalled. Hand nothing over.',
    ckb: 'کۆدەکە ڕاستە، بەڵام هەمووی کشێنراوەتەوە. هیچی مەدە.',
    ar: 'الرمز صحيح، لكن كل ما فيه سُحب. لا تسلّم شيئًا.',
  },
  'staff.collected': { en: 'Collected', ckb: 'وەریگرت', ar: 'تم الاستلام' },
  'staff.done': {
    en: 'Done. The patient has the medicine.',
    ckb: 'تەواو. نەخۆشەکە دەرمانەکەی وەرگرت.',
    ar: 'تم. استلم المريض الدواء.',
  },

  'standing.waiting': {
    en: 'Your licence is being checked. You get requests after that.',
    ckb: 'مۆڵەتەکەتان دەپشکنرێت. دوای ئەوە داواکاریتان بۆ دێت.',
    ar: 'يجري التحقق من ترخيصكم. بعد ذلك تصلكم الطلبات.',
  },
  'standing.refused': {
    en: 'The registration of your pharmacy was refused.',
    ckb: 'تۆمارکردنی دەرمانخانەکەتان ڕەتکرایەوە.',
    ar: 'رُفض تسجيل صيدليتكم.',
  },
  'standing.licenceEnded': {
    en: 'Your licence has ended, so you get no requests. Show the Dawa team your new licence.',
    ckb: 'مۆڵەتەکەتان بەسەرچووە، بۆیە داواکاریتان بۆ نایەت. مۆڵەتە نوێیەکەتان پیشانی تیمی دەوا بدەن.',
    ar: 'انتهت صلاحية ترخيصكم، لذلك لا تصلكم طلبات. أروا فريق دوا ترخيصكم الجديد.',
  },
  'standing.licenceEnds': {
    en: 'Your licence ends on {date}. Show the Dawa team the new one before then.',
    ckb: 'مۆڵەتەکەتان لە {date} بەسەردەچێت. پێش ئەوە مۆڵەتە نوێیەکە پیشانی تیمی دەوا بدەن.',
    ar: 'تنتهي صلاحية ترخيصكم في {date}. أروا فريق دوا الترخيص الجديد قبل ذلك.',
  },
  'standing.suspended': {
    en: 'Your pharmacy is suspended, so you get no requests.',
    ckb: 'دەرمانخانەکەتان ڕاگیراوە، بۆیە داواکاریتان بۆ نایەت.',
    ar: 'صيدليتكم موقوفة، لذلك لا تصلكم طلبات.',
  },
  'standing.left': {
    en: 'Your pharmacy has left Dawa.',
    ckb: 'دەرمانخانەکەتان دەوای بەجێهێشتووە.',
    ar: 'غادرت صيدليتكم دوا.',
  },
  'reason.licenceProblem': {
    en: 'The reason: a problem with the licence.',
    ckb: 'هۆکار: کێشەیەک لە مۆڵەتەکەدا هەیە.',
    ar: 'السبب: مشكلة في الترخيص.',
  },
  'reason.ownerRequest': {
    en: 'The reason: the owner asked for it.',
    ckb: 'هۆکار: خاوەنەکەی داوای کردووە.',
    ar: 'السبب: طلب المالك ذلك.',
  },
  'reason.safety': {
    en: 'The reason: the safety of patients.',
    ckb: 'هۆکار: سەلامەتیی نەخۆشەکان.',
    ar: 'السبب: سلامة المرضى.',
  },
  'reason.other': {
    en: 'Ask the Dawa team for the reason.',
    ckb: 'بۆ زانینی هۆکارەکە پرسیار لە تیمی دەوا بکەن.',
    ar: 'اسألوا فريق دوا عن السبب.',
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
  'pause.minutes': {
    en: '{minutes, plural, one {# minute} other {# minutes}}',
    ckb: '{minutes} خولەک',
    ar: '{minutes} دقيقة',
  },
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

  'app.test': {
    en: 'Under development – invented pharmacies. Not for real patients.',
    ckb: 'لە ژێر گەشەپێداندایە – دەرمانخانەکان دروستکراون. بۆ نەخۆشی ڕاستەقینە نییە.',
    ar: 'قيد التطوير – صيدليات غير حقيقية. ليس لمرضى حقيقيين.',
  },
  'account.kind.patient': {
    en: 'Patient',
    ckb: 'نەخۆش',
    ar: 'مريض',
  },
  'account.kind.staff': {
    en: 'Pharmacy staff',
    ckb: 'ستافی دەرمانخانە',
    ar: 'موظف صيدلية',
  },
  'account.kind.admin': {
    en: 'Administrator',
    ckb: 'بەڕێوەبەر',
    ar: 'مسؤول النظام',
  },
  'account.kind.researcher': {
    en: 'Researcher',
    ckb: 'توێژەر',
    ar: 'باحث',
  },
  'account.role.assistant': {
    en: 'Assistant',
    ckb: 'یاریدەدەر',
    ar: 'مساعد',
  },
  'account.role.pharmacist': {
    en: 'Pharmacist',
    ckb: 'دەرمانساز',
    ar: 'صيدلي',
  },
  'account.role.owner': {
    en: 'Owner',
    ckb: 'خاوەن',
    ar: 'مالك',
  },
  'signIn.title': {
    en: 'Sign in',
    ckb: 'چوونەژوورەوە',
    ar: 'تسجيل الدخول',
  },
  'signIn.text': {
    en: 'You need no password. Your phone asks for your fingerprint, your face or your screen lock.',
    ckb: 'پێویستت بە وشەی نهێنی نییە. مۆبایلەکەت داوای پەنجەمۆر، ڕوخسار یان قوفڵی شاشە دەکات.',
    ar: 'لا تحتاج إلى كلمة مرور. يطلب هاتفك بصمة إصبعك أو وجهك أو قفل الشاشة.',
  },
  'signIn.start': {
    en: 'Sign in with this device',
    ckb: 'بەم ئامێرە بچۆ ژوورەوە',
    ar: 'تسجيل الدخول بهذا الجهاز',
  },
  'signIn.invited': {
    en: 'I have an invitation',
    ckb: 'بانگهێشتنامەم هەیە',
    ar: 'لدي دعوة',
  },
  'signIn.lost': {
    en: 'Lost your phone? Pharmacy staff ask the owner of the pharmacy. Patients ask the research team for a new invitation.',
    ckb: 'مۆبایلەکەت لێ ون بووە؟ ستافی دەرمانخانە داوا لە خاوەنی دەرمانخانەکە بکەن. نەخۆشان داوای بانگهێشتنامەیەکی نوێ لە تیمی توێژینەوە بکەن.',
    ar: 'هل فقدت هاتفك؟ يطلب موظفو الصيدلية المساعدة من مالكها. ويطلب المرضى دعوة جديدة من فريق البحث.',
  },
  'join.title': {
    en: 'Your invitation',
    ckb: 'بانگهێشتنامەکەت',
    ar: 'دعوتك',
  },
  'join.code': {
    en: 'Invitation code',
    ckb: 'کۆدی بانگهێشتنامە',
    ar: 'رمز الدعوة',
  },
  'join.codeHint': {
    en: '12 letters and digits. The code works once.',
    ckb: '12 پیت و ژمارە. کۆدەکە تەنها یەک جار کار دەکات.',
    ar: '12 حرفًا ورقمًا. يعمل الرمز مرة واحدة.',
  },
  'join.check': {
    en: 'Continue',
    ckb: 'بەردەوام بە',
    ar: 'متابعة',
  },
  'join.as': {
    en: 'You join as {role}.',
    ckb: 'وەک {role} بەشدار دەبیت.',
    ar: 'تنضم بصفة {role}.',
  },
  'join.newDevice': {
    en: '{name}, this device becomes your new key. Your old one no longer works.',
    ckb: '{name}، ئەم ئامێرە دەبێتە کلیلی نوێت. کلیلە کۆنەکەت ئیتر کار ناکات.',
    ar: '{name}، يصبح هذا الجهاز مفتاحك الجديد. لم يعد مفتاحك القديم يعمل.',
  },
  'join.signedIn': {
    en: 'You are already signed in here. If you go on, this device changes to the new account.',
    ckb: 'پێشتر لێرە چوویتەتە ژوورەوە. ئەگەر بەردەوام بیت، ئەم ئامێرە دەگۆڕێت بۆ هەژمارە نوێیەکە.',
    ar: 'لقد سجّلت الدخول هنا من قبل. إذا تابعت، ينتقل هذا الجهاز إلى الحساب الجديد.',
  },
  'join.adult': {
    en: 'I am 18 or older.',
    ckb: 'تەمەنم 18 ساڵ یان زیاترە.',
    ar: 'عمري 18 سنة أو أكثر.',
  },
  'join.accept': {
    en: 'I have read the privacy notice and the terms, and I agree.',
    ckb: 'ئاگاداریی تایبەتمەندی و مەرجەکانم خوێندەوە و ڕازیم.',
    ar: 'قرأت إشعار الخصوصية والشروط، وأوافق عليها.',
  },
  'join.key': {
    en: 'Next, your phone makes a key. It stays on your phone. Dawa never gets your fingerprint or your face.',
    ckb: 'دواتر مۆبایلەکەت کلیلێک دروست دەکات. لەسەر مۆبایلەکەت دەمێنێتەوە. دەوا هەرگیز پەنجەمۆر یان ڕوخسارت وەرناگرێت.',
    ar: 'بعد ذلك ينشئ هاتفك مفتاحًا يبقى عليه. لا يحصل دوا أبدًا على بصمتك أو صورة وجهك.',
  },
  'join.finish': {
    en: 'Create my key',
    ckb: 'کلیلەکەم دروست بکە',
    ar: 'إنشاء مفتاحي',
  },
  'privacy.title': {
    en: 'Privacy notice',
    ckb: 'ئاگاداریی تایبەتمەندی',
    ar: 'إشعار الخصوصية',
  },
  'privacy.draft': {
    en: 'Draft for testing. The research team has not approved this text yet.',
    ckb: 'ڕەشنووسە بۆ تاقیکردنەوە. تیمی توێژینەوە هێشتا ئەم دەقەی پەسەند نەکردووە.',
    ar: 'مسودة للاختبار. لم يعتمد فريق البحث هذا النص بعد.',
  },
  'privacy.patient': {
    en: 'Patients: we ask for no name, phone number, address or date of birth. We keep your requests, your reservations and the times.',
    ckb: 'نەخۆشان: داوای ناو، ژمارەی مۆبایل، ناونیشان یان بەرواری لەدایکبوون ناکەین. داواکاری و دانراوەکانت و کاتەکانیان هەڵدەگرین.',
    ar: 'المرضى: لا نطلب اسمًا ولا رقم هاتف ولا عنوانًا ولا تاريخ ميلاد. نحتفظ بطلباتك وحجوزاتك وأوقاتها.',
  },
  'privacy.staff': {
    en: 'Pharmacy staff and administrators: we keep the name you were invited with, your role, and which answers and reservations you handled.',
    ckb: 'ستافی دەرمانخانە و بەڕێوەبەران: ئەو ناوەی پێی بانگهێشت کراویت، ڕۆڵەکەت، و ئەو وەڵام و دانراوانەی کارت لەسەر کردوون هەڵدەگرین.',
    ar: 'موظفو الصيدليات والمسؤولون: نحتفظ بالاسم الذي دُعيت به، ودورك، والإجابات والحجوزات التي تعاملت معها.',
  },
  'privacy.device': {
    en: 'For signing in, we keep the public part of your key, the kind of device, such as "Chrome, Android", and when you used it.',
    ckb: 'بۆ چوونەژوورەوە، بەشی گشتیی کلیلەکەت، جۆری ئامێرەکەت، وەک "Chrome, Android"، و کاتی بەکارهێنانی هەڵدەگرین.',
    ar: 'لتسجيل الدخول نحتفظ بالجزء العام من مفتاحك، ونوع الجهاز مثل "Chrome, Android"، ووقت استخدامه.',
  },
  'privacy.sees': {
    en: 'Pharmacies see the medicine and the quantity, never who asks. Only you see who has it.',
    ckb: 'دەرمانخانەکان دەرمان و بڕەکە دەبینن، هەرگیز نازانن کێ دەپرسێت. تەنها تۆ دەبینیت کێ هەیەتی.',
    ar: 'ترى الصيدليات الدواء والكمية، ولا ترى أبدًا من يسأل. أنت وحدك ترى من لديه الدواء.',
  },
  'privacy.test': {
    en: 'This is a test version. Its data can be deleted at any time.',
    ckb: 'ئەمە وەشانێکی تاقیکاریە. داتاکانی لە هەر کاتێکدا دەکرێت بسڕدرێنەوە.',
    ar: 'هذه نسخة اختبار. يمكن حذف بياناتها في أي وقت.',
  },
  'terms.title': {
    en: 'Terms',
    ckb: 'مەرجەکان',
    ar: 'الشروط',
  },
  'terms.test': {
    en: 'Use this version only for testing, with invented requests.',
    ckb: 'ئەم وەشانە تەنها بۆ تاقیکردنەوە و بە داواکاریی دروستکراو بەکاربهێنە.',
    ar: 'استخدم هذه النسخة للاختبار فقط، وبطلبات غير حقيقية.',
  },
  'terms.advice': {
    en: 'Dawa gives no medical advice. Ask a doctor or a pharmacist.',
    ckb: 'دەوا ڕاوێژی پزیشکی نادات. لە پزیشک یان دەرمانساز بپرسە.',
    ar: 'لا يقدّم دوا نصيحة طبية. اسأل طبيبًا أو صيدليًا.',
  },
  'terms.emergency': {
    en: 'In an emergency, do not wait for an answer here. Go to a hospital.',
    ckb: 'لە باری فریاکەوتندا چاوەڕێی وەڵامی ئێرە مەبە. بچۆ نەخۆشخانە.',
    ar: 'في الحالات الطارئة لا تنتظر إجابة هنا. اذهب إلى المستشفى.',
  },
  'terms.key': {
    en: 'Your key is personal. Do not let anybody else use it.',
    ckb: 'کلیلەکەت کەسییە. مەهێڵە کەسی تر بەکاری بهێنێت.',
    ar: 'مفتاحك شخصي. لا تدع أحدًا غيرك يستخدمه.',
  },
  'account.title': {
    en: 'Your account',
    ckb: 'هەژمارەکەت',
    ar: 'حسابك',
  },
  'account.places': {
    en: 'Where you are signed in',
    ckb: 'لە کوێ چوویتەتە ژوورەوە',
    ar: 'أين سجّلت الدخول',
  },
  'account.thisDevice': {
    en: 'This device',
    ckb: 'ئەم ئامێرە',
    ar: 'هذا الجهاز',
  },
  'account.unknownDevice': {
    en: 'Unknown device',
    ckb: 'ئامێری نەناسراو',
    ar: 'جهاز غير معروف',
  },
  'account.end': {
    en: 'Sign out there',
    ckb: 'لەوێ بچۆ دەرەوە',
    ar: 'تسجيل الخروج هناك',
  },
  'account.passkeys': {
    en: 'Your keys',
    ckb: 'کلیلەکانت',
    ar: 'مفاتيحك',
  },
  'account.passkeysHint': {
    en: 'A second key helps when you lose a device.',
    ckb: 'کلیلی دووەم یارمەتیت دەدات ئەگەر ئامێرێکت لێ ون بێت.',
    ar: 'يساعدك مفتاح ثانٍ إذا فقدت أحد أجهزتك.',
  },
  'account.key': {
    en: 'Key from {date}',
    ckb: 'کلیلی {date}',
    ar: 'مفتاح بتاريخ {date}',
  },
  'account.lastUsed': {
    en: 'Last used',
    ckb: 'دوا بەکارهێنان',
    ar: 'آخر استخدام',
  },
  'account.neverUsed': {
    en: 'Not used yet',
    ckb: 'هێشتا بەکار نەهاتووە',
    ar: 'لم يُستخدم بعد',
  },
  'account.addKey': {
    en: 'Add a key',
    ckb: 'کلیلێک زیاد بکە',
    ar: 'إضافة مفتاح',
  },
  'account.removeKey': {
    en: 'Remove key',
    ckb: 'کلیل بسڕەوە',
    ar: 'إزالة المفتاح',
  },
  'account.removeKeyText': {
    en: 'You can no longer sign in with this key, and all your other devices are signed out.',
    ckb: 'چیتر ناتوانیت بەم کلیلە بچیتە ژوورەوە، و هەموو ئامێرەکانی ترت دەچنە دەرەوە.',
    ar: 'لن تتمكن من تسجيل الدخول بهذا المفتاح، وسيتم تسجيل الخروج من كل أجهزتك الأخرى.',
  },
  'account.signOut': {
    en: 'Sign out',
    ckb: 'چوونەدەرەوە',
    ar: 'تسجيل الخروج',
  },
  'account.signOutAll': {
    en: 'Sign out on all devices',
    ckb: 'لە هەموو ئامێرەکان بچۆ دەرەوە',
    ar: 'تسجيل الخروج من كل الأجهزة',
  },
  'admin.people': {
    en: 'Invitations',
    ckb: 'بانگهێشتەکان',
    ar: 'الدعوات',
  },
  'admin.pharmacies': {
    en: 'Pharmacies',
    ckb: 'دەرمانخانەکان',
    ar: 'الصيدليات',
  },
  'admin.medicines': {
    en: 'Medicines',
    ckb: 'دەرمانەکان',
    ar: 'الأدوية',
  },
  'names.waiting': {
    en: 'Typed names to check',
    ckb: 'ناوە نووسراوەکان بۆ پشکنین',
    ar: 'أسماء مكتوبة للمراجعة',
  },
  'names.waitingHint': {
    en: 'Patients have typed these because the list does not have them. Nobody sees here who it was.',
    ckb: 'نەخۆشەکان ئەمانەیان نووسیوە چونکە لە لیستەکەدا نین. لێرەدا کەس نابینێت کێ نووسیویەتی.',
    ar: 'كتب المرضى هذه الأسماء لأنها ليست في القائمة. لا يظهر هنا من كتبها.',
  },
  'names.noneWaiting': {
    en: 'Nothing to check now.',
    ckb: 'ئێستا هیچ شتێک نییە بۆ پشکنین.',
    ar: 'لا شيء للمراجعة الآن.',
  },
  'names.times': {
    en: 'Asked for {count, plural, one {# time} other {# times}}',
    ckb: '{count, plural, one {یەک جار} other {# جار}} داواکراوە',
    ar: '{count, plural, one {طُلب مرة واحدة} two {طُلب مرتين} few {طُلب # مرات} many {طُلب # مرة} other {طُلب # مرة}}',
  },
  'names.reported': {
    en: 'A pharmacy says: cannot be asked for here',
    ckb: 'دەرمانخانەیەک دەڵێت: لێرەدا ناتوانرێت داوا بکرێت',
    ar: 'تقول صيدلية: لا يمكن طلبه هنا',
  },
  'names.decide': {
    en: 'What should happen?',
    ckb: 'چی بکرێت؟',
    ar: 'ماذا نفعل؟',
  },
  'names.fine': {
    en: 'Nothing to do',
    ckb: 'هیچ پێویست ناکات',
    ar: 'لا حاجة لأي إجراء',
  },
  'names.toBlock': {
    en: 'Or block this name',
    ckb: 'یان ئەم ناوە قەدەغە بکە',
    ar: 'أو احظر هذا الاسم',
  },
  'names.toBlockHint': {
    en: 'Write the name alone, without strength and form. From then on nobody can ask for it, however it is written.',
    ckb: 'تەنها ناوەکە بنووسە، بەبێ هێز و شێوە. لەوە بەدوا کەس ناتوانێت داوای بکات، بە هەر شێوەیەک بنووسرێت.',
    ar: 'اكتب الاسم وحده دون التركيز والشكل. بعد ذلك لا يستطيع أحد طلبه مهما كانت طريقة كتابته.',
  },
  'names.block': {
    en: 'Block this name',
    ckb: 'ئەم ناوە قەدەغە بکە',
    ar: 'حظر هذا الاسم',
  },
  'names.blocked': {
    en: 'Blocked by administrators',
    ckb: 'لەلایەن بەڕێوەبەرانەوە قەدەغەکراوە',
    ar: 'محظورة من المديرين',
  },
  'names.blockedHint': {
    en: 'The controlled medicines of the national list are blocked too. They cannot be allowed here.',
    ckb: 'دەرمانە کۆنترۆڵکراوەکانی لیستی نیشتمانیش قەدەغەن. لێرەدا ناتوانرێت ڕێگەیان پێ بدرێت.',
    ar: 'أدوية القائمة الوطنية الخاضعة للرقابة محظورة أيضًا، ولا يمكن السماح بها هنا.',
  },
  'names.noneBlocked': {
    en: 'No administrator has blocked a name.',
    ckb: 'هیچ بەڕێوەبەرێک ناوێکی قەدەغە نەکردووە.',
    ar: 'لم يحظر أي مدير اسمًا.',
  },
  'names.allow': {
    en: 'Allow this name again?',
    ckb: 'دووبارە ڕێگە بەم ناوە بدرێت؟',
    ar: 'السماح بهذا الاسم من جديد؟',
  },
  'names.allowText': {
    en: 'Patients can then type {name} again, and pharmacies are asked for it.',
    ckb: 'ئەوکات نەخۆشەکان دەتوانن دووبارە {name} بنووسن، و داوا لە دەرمانخانەکان دەکرێت.',
    ar: 'عندها يستطيع المرضى كتابة {name} من جديد، وتُسأل الصيدليات عنه.',
  },
  'names.allowYes': {
    en: 'Yes, allow it',
    ckb: 'بەڵێ، ڕێگەی پێ بدە',
    ar: 'نعم، اسمح به',
  },
  'recall.title': { en: 'Recalls', ckb: 'کشانەوەکان', ar: 'عمليات السحب' },
  'recall.hint': {
    en: 'When an authority recalls a medicine, record it here. Pharmacies are warned at once.',
    ckb: 'کاتێک دەسەڵاتێک دەرمانێک دەکشێنێتەوە، لێرە تۆماری بکە. دەرمانخانەکان یەکسەر ئاگادار دەکرێنەوە.',
    ar: 'عندما تسحب جهة رسمية دواءً، سجّل ذلك هنا. تُنبَّه الصيدليات فورًا.',
  },
  'recall.none': {
    en: 'No medicine is recalled now.',
    ckb: 'ئێستا هیچ دەرمانێک نەکشێنراوەتەوە.',
    ar: 'لا يوجد دواء مسحوب الآن.',
  },
  'recall.new': {
    en: 'Record a recall',
    ckb: 'کشانەوەیەک تۆمار بکە',
    ar: 'تسجيل عملية سحب',
  },
  'recall.which': {
    en: 'Which packs are recalled?',
    ckb: 'کام پاکەتانە کشێنراونەتەوە؟',
    ar: 'أي العبوات سُحبت؟',
  },
  'recall.some': { en: 'Only some', ckb: 'تەنها هەندێک', ar: 'بعضها فقط' },
  'recall.all': { en: 'All', ckb: 'هەموو', ar: 'كلها' },
  'recall.someHint': {
    en: 'People can still ask for the medicine. Pharmacies see which packs to check. Fill in the brand, the batch, or both.',
    ckb: 'خەڵک هێشتا دەتوانن داوای دەرمانەکە بکەن. دەرمانخانەکان دەبینن کام پاکەت بپشکنن. براند، یان ژمارەی وەجبە، یان هەردووکیان بنووسە.',
    ar: 'يبقى طلب الدواء ممكنًا. ترى الصيدليات العبوات التي يجب فحصها. اكتب العلامة التجارية أو رقم التشغيلة أو كليهما.',
  },
  'recall.allHint': {
    en: 'From now on nobody can ask for this medicine or reserve it, of any brand.',
    ckb: 'لە ئێستاوە کەس ناتوانێت داوای ئەم دەرمانە بکات یان بۆی دابنرێت، بە هیچ براندێک.',
    ar: 'من الآن لا يستطيع أحد طلب هذا الدواء أو حجزه، من أي علامة تجارية.',
  },
  'recall.brand': { en: 'Brand', ckb: 'براند', ar: 'العلامة التجارية' },
  'recall.batch': {
    en: 'Batch number, as on the pack',
    ckb: 'ژمارەی وەجبە، وەک لەسەر پاکەتەکە',
    ar: 'رقم التشغيلة كما على العبوة',
  },
  'recall.authority': {
    en: 'Who has recalled it',
    ckb: 'کێ کشاندوویەتییەوە',
    ar: 'الجهة التي سحبته',
  },
  'recall.reference': {
    en: 'Number of the notice',
    ckb: 'ژمارەی ئاگادارییەکە',
    ar: 'رقم الإشعار',
  },
  'recall.date': {
    en: 'Date of the notice',
    ckb: 'بەرواری ئاگادارییەکە',
    ar: 'تاريخ الإشعار',
  },
  'recall.record': {
    en: 'Record and warn pharmacies',
    ckb: 'تۆماری بکە و دەرمانخانەکان ئاگادار بکەرەوە',
    ar: 'سجّل ونبّه الصيدليات',
  },
  'recall.other': {
    en: 'Choose another medicine',
    ckb: 'دەرمانێکی تر هەڵبژێرە',
    ar: 'اختر دواءً آخر',
  },
  'recall.allAsk': {
    en: 'Stop everybody from asking for {medicine}, of any brand?',
    ckb: 'ڕێگە لە هەمووان بگیرێت داوای {medicine} بکەن، بە هەر براندێک بێت؟',
    ar: 'منع الجميع من طلب {medicine}، من أي علامة تجارية؟',
  },
  'recall.allYes': { en: 'Yes, all packs', ckb: 'بەڵێ، هەموو پاکەتەکان', ar: 'نعم، كل العبوات' },
  'recall.forms': {
    en: 'This counts only for this strength and form. Record every other one that the notice names, too.',
    ckb: 'ئەمە تەنها بۆ ئەم هێز و شێوەیەیە. هەر یەکێکی تریش کە ئاگادارییەکە ناوی دەبات، تۆماری بکە.',
    ar: 'يسري هذا على هذا التركيز والشكل فقط. سجّل أيضًا كل ما يذكره الإشعار غير ذلك.',
  },
  'recall.end': {
    en: 'End this recall?',
    ckb: 'ئەم کشانەوەیە کۆتایی پێ بێت؟',
    ar: 'إنهاء هذا السحب؟',
  },
  'recall.endAll': {
    en: 'People can then ask for the medicine again. Do this only if the authority has ended the recall, or if it was recorded by mistake.',
    ckb: 'ئەوکات خەڵک دووبارە دەتوانن داوای دەرمانەکە بکەن. تەنها ئەگەر دەسەڵاتەکە کۆتایی بە کشانەوەکە هێنابێت، یان بە هەڵە تۆمار کرابێت، ئەمە بکە.',
    ar: 'عندها يستطيع الناس طلب الدواء من جديد. افعل ذلك فقط إذا أنهت الجهة السحب، أو إذا سُجّل بالخطأ.',
  },
  'recall.endSome': {
    en: 'Pharmacies are then no longer warned. Do this only if the authority has ended the recall, or if it was recorded by mistake.',
    ckb: 'ئەوکات دەرمانخانەکان چیتر ئاگادار ناکرێنەوە. تەنها ئەگەر دەسەڵاتەکە کۆتایی بە کشانەوەکە هێنابێت، یان بە هەڵە تۆمار کرابێت، ئەمە بکە.',
    ar: 'عندها لا تُنبَّه الصيدليات بعد ذلك. افعل ذلك فقط إذا أنهت الجهة السحب، أو إذا سُجّل بالخطأ.',
  },
  'recall.endYes': { en: 'Yes, end it', ckb: 'بەڵێ، کۆتایی پێ بهێنە', ar: 'نعم، أنهِه' },
  'recall.ended': { en: 'Ended', ckb: 'کۆتایی هاتووە', ar: 'انتهت' },
  'recall.allPacks': {
    en: 'Recalled: all packs',
    ckb: 'کشێنراوەتەوە: هەموو پاکەتەکان',
    ar: 'مسحوب: كل العبوات',
  },
  'recall.somePacks': {
    en: 'Recalled: some packs',
    ckb: 'کشێنراوەتەوە: هەندێک پاکەت',
    ar: 'مسحوب: بعض العبوات',
  },
  'recall.brandIs': { en: 'Brand', ckb: 'براند', ar: 'العلامة' },
  'recall.batchIs': { en: 'Batch', ckb: 'وەجبە', ar: 'التشغيلة' },
  'recall.doNotGive': {
    en: 'Do not give it out. You can only answer that it is not available.',
    ckb: 'مەیدە بە کەس. تەنها دەتوانیت وەڵام بدەیتەوە کە بەردەست نییە.',
    ar: 'لا تصرفه. يمكنك فقط الإجابة بأنه غير متوفر.',
  },
  'recall.checkPacks': {
    en: 'Check your packs before you say that you have it.',
    ckb: 'پێش ئەوەی بڵێیت هەتە، پاکەتەکانت بپشکنە.',
    ar: 'افحص عبواتك قبل أن تقول إنه متوفر.',
  },
  'recall.patient': {
    en: 'This medicine was recalled, so it cannot be reserved any more. Ask a pharmacist what you can do.',
    ckb: 'ئەم دەرمانە کشێنراوەتەوە، بۆیە چیتر بۆت دانانرێت. لە دەرمانسازێک بپرسە چی بکەیت.',
    ar: 'سُحب هذا الدواء، لذلك لم يعد حجزه ممكنًا. اسأل صيدليًا عما يمكنك فعله.',
  },
  'recall.now': {
    en: 'Recalled now. Do not offer these, whatever the patient has written:',
    ckb: 'ئێستا کشێنراونەتەوە. ئەمانە پێشکەش مەکە، نەخۆشەکە هەرچی نووسیبێت:',
    ar: 'مسحوبة الآن. لا تعرض هذه الأدوية، مهما كتب المريض:',
  },
  'recall.counterAll': {
    en: 'Do not hand it over. Tell the patient that it was recalled.',
    ckb: 'مەیدە بە نەخۆشەکە. پێی بڵێ کە کشێنراوەتەوە.',
    ar: 'لا تسلّمه. أخبر المريض بأنه سُحب.',
  },
  'recall.keepHere': {
    en: 'Do not hand it over. Keep it apart from the other medicines.',
    ckb: 'مەیدە. لە دەرمانەکانی تر جیای بکەرەوە.',
    ar: 'لا تسلّمه. أبقه بعيدًا عن الأدوية الأخرى.',
  },
  'recall.counterSome': {
    en: 'Look at every pack before you hand it over.',
    ckb: 'پێش ئەوەی بیدەیت، سەیری هەموو پاکەتێک بکە.',
    ar: 'انظر إلى كل عبوة قبل تسليمها.',
  },
  'recall.checked': {
    en: 'I have read the recall and checked the packs',
    ckb: 'ئاگاداریی کشانەوەکەم خوێندەوە و پاکەتەکانم پشکنی',
    ar: 'قرأتُ إشعار السحب وفحصتُ العبوات',
  },
  'recall.stays': {
    en: 'I have read the recall. This medicine stays here',
    ckb: 'ئاگاداریی کشانەوەکەم خوێندەوە. ئەم دەرمانە لێرە دەمێنێتەوە',
    ar: 'قرأتُ إشعار السحب. يبقى هذا الدواء هنا',
  },
  'recall.stayed': {
    en: 'Recalled, so it stayed here',
    ckb: 'کشێنرابووەوە، بۆیە لێرە مایەوە',
    ar: 'بقي هنا لأنه مسحوب',
  },
  'recall.heldAll': {
    en: 'Call the pharmacy before you go there.',
    ckb: 'پێش ئەوەی بچیت، پەیوەندی بە دەرمانخانەکەوە بکە.',
    ar: 'اتصل بالصيدلية قبل أن تذهب إليها.',
  },
  'recall.heldSome': {
    en: 'The pharmacy checks your packs before it hands them over.',
    ckb: 'دەرمانخانەکە پێش پێدانیان پاکەتەکانت دەپشکنێت.',
    ar: 'تفحص الصيدلية عبواتك قبل تسليمها.',
  },
  'recall.keptBack': {
    en: 'It was recalled, so the pharmacy did not hand it over. Ask a pharmacist or your doctor what you can do.',
    ckb: 'کشێنرابووەوە، بۆیە دەرمانخانەکە نەیدا. لە دەرمانسازێک یان پزیشکەکەت بپرسە چی بکەیت.',
    ar: 'سُحب هذا الدواء، لذلك لم تسلّمه الصيدلية. اسأل صيدليًا أو طبيبك عما يمكنك فعله.',
  },
  'recall.keptThere': {
    en: 'Recalled, so it stayed at {pharmacy}',
    ckb: 'کشێنرابووەوە، بۆیە لە {pharmacy} مایەوە',
    ar: 'سُحب، لذلك بقي في {pharmacy}',
  },
  'recall.collected': {
    en: 'Ask a pharmacist or your doctor now what you should do.',
    ckb: 'ئێستا لە دەرمانسازێک یان پزیشکەکەت بپرسە چی بکەیت.',
    ar: 'اسأل الآن صيدليًا أو طبيبك عما يجب أن تفعله.',
  },
  'recall.collectedOn': {
    en: 'You collected it on {day}: {pharmacy}',
    ckb: 'لە {day} وەرتگرت: {pharmacy}',
    ar: 'استلمته في {day}: {pharmacy}',
  },
  'limits.title': { en: 'Limits and times', ckb: 'سنوور و کاتەکان', ar: 'الحدود والأوقات' },
  'limits.hint': {
    en: 'How long things take, and how many are allowed',
    ckb: 'شتەکان چەند دەخایەنن و چەند ڕێگەپێدراوە',
    ar: 'كم تستغرق الأمور وكم المسموح به',
  },
  'limits.requests': { en: 'Requests', ckb: 'داواکارییەکان', ar: 'الطلبات' },
  'limits.reservations': { en: 'Reservations', ckb: 'دانراوەکان', ar: 'الحجوزات' },
  'limits.pharmacies': { en: 'Pharmacies', ckb: 'دەرمانخانەکان', ar: 'الصيدليات' },
  'limits.data': {
    en: 'How long data is kept or shown',
    ckb: 'داتا چەند هەڵدەگیرێت یان پیشان دەدرێت',
    ar: 'مدة حفظ البيانات أو عرضها',
  },
  'limits.other': { en: 'Others', ckb: 'ئەوانی تر', ar: 'أخرى' },
  'limits.standard': {
    en: 'Changed. Usually {amount}',
    ckb: 'گۆڕدراوە. بە ئاسایی {amount}',
    ar: 'تم تغييره. المعتاد {amount}',
  },
  'limits.now': { en: 'Now', ckb: 'ئێستا', ar: 'الآن' },
  'limits.deletes': {
    en: 'Typed names that are older are then deleted. Nobody can bring them back.',
    ckb: 'ئەو ناوە نووسراوانەی کە کۆنترن دەسڕدرێنەوە. کەس ناتوانێت بیانگەڕێنێتەوە.',
    ar: 'ستُحذف الأسماء المكتوبة الأقدم من ذلك، ولا يمكن لأحد استعادتها.',
  },
  'limits.value': { en: 'New value', ckb: 'بەهای نوێ', ar: 'القيمة الجديدة' },
  'limits.range': {
    en: 'Possible now: {least} to {most}',
    ckb: 'ئێستا دەکرێت: {least} تا {most}',
    ar: 'الممكن الآن: من {least} إلى {most}',
  },
  'limits.live': {
    en: 'A change counts at once, for everyone.',
    ckb: 'گۆڕانکاری یەکسەر بۆ هەمووان کار دەکات.',
    ar: 'يسري التغيير فورًا على الجميع.',
  },
  'limits.later': {
    en: 'A change counts only for what begins later. What already runs keeps its time.',
    ckb: 'گۆڕانکاری تەنها بۆ ئەوە کار دەکات کە دواتر دەست پێ دەکات. ئەوەی دەستی پێ کردووە کاتی خۆی دەهێڵێتەوە.',
    ar: 'يسري التغيير فقط على ما يبدأ لاحقًا. وما بدأ بالفعل يحتفظ بوقته.',
  },
  'limits.reason': { en: 'Why?', ckb: 'بۆچی؟', ar: 'لماذا؟' },
  'limits.reasonHint': {
    en: 'Other administrators read this, and it cannot be changed later. Write nothing about patients.',
    ckb: 'بەڕێوەبەرانی تر ئەمە دەخوێننەوە، و دواتر ناگۆڕدرێت. هیچ شتێک دەربارەی نەخۆش مەنووسە.',
    ar: 'يقرأ هذا المديرون الآخرون، ولا يمكن تغييره لاحقًا. لا تكتب شيئًا عن المرضى.',
  },
  'limits.save': { en: 'Change', ckb: 'بیگۆڕە', ar: 'تغيير' },
  'limits.changes': { en: 'Latest changes', ckb: 'دوایین گۆڕانکارییەکان', ar: 'آخر التغييرات' },
  'limits.noChanges': {
    en: 'Nobody has changed anything yet.',
    ckb: 'هێشتا کەس هیچی نەگۆڕیوە.',
    ar: 'لم يغيّر أحد شيئًا بعد.',
  },
  'limits.change': {
    en: 'From {from} to {to}',
    ckb: 'لە {from} بۆ {to}',
    ar: 'من {from} إلى {to}',
  },
  'limits.nobody': { en: 'A former administrator', ckb: 'بەڕێوەبەرێکی پێشوو', ar: 'مدير سابق' },
  'limits.amount.min': {
    en: '{value, plural, one {# minute} other {# minutes}}',
    ckb: '{value} خولەک',
    ar: '{value, plural, one {دقيقة واحدة} two {دقيقتان} few {{value} دقائق} other {{value} دقيقة}}',
  },
  'limits.amount.days': {
    en: '{value, plural, one {# day} other {# days}}',
    ckb: '{value} ڕۆژ',
    ar: '{value, plural, one {يوم واحد} two {يومان} few {{value} أيام} many {{value} يومًا} other {{value} يوم}}',
  },
  'limits.amount.packs': {
    en: '{value, plural, one {# pack} other {# packs}}',
    ckb: '{value} پاکەت',
    ar: '{value, plural, one {علبة واحدة} two {علبتان} few {{value} علب} other {{value} علبة}}',
  },
  'limits.name.P-03': {
    en: 'How long a request stays open',
    ckb: 'داواکارییەک چەند بە کراوەیی دەمێنێتەوە',
    ar: 'مدة بقاء الطلب مفتوحًا',
  },
  'limits.name.P-04': {
    en: 'How long a pharmacy keeps what was set aside',
    ckb: 'دەرمانخانە چەند شتی دانراو هەڵدەگرێت',
    ar: 'مدة احتفاظ الصيدلية بما وُضع جانبًا',
  },
  'limits.name.P-05': {
    en: 'Most medicines in one request',
    ckb: 'زۆرترین دەرمان لە یەک داواکاریدا',
    ar: 'أقصى عدد من الأدوية في الطلب الواحد',
  },
  'limits.name.P-06': {
    en: 'Requests of a patient in 24 hours',
    ckb: 'داواکاریی نەخۆشێک لە 24 کاتژمێردا',
    ar: 'طلبات المريض خلال 24 ساعة',
  },
  'limits.name.P-07': {
    en: 'Open requests of a patient at the same time',
    ckb: 'داواکاریی کراوەی نەخۆشێک لە هەمان کاتدا',
    ar: 'طلبات المريض المفتوحة في الوقت نفسه',
  },
  'limits.name.P-08': {
    en: 'Waiting time before the same medicines can be asked for again',
    ckb: 'ماوەی چاوەڕوانی پێش داواکردنەوەی هەمان دەرمان',
    ar: 'مدة الانتظار قبل طلب الأدوية نفسها مرة أخرى',
  },
  'limits.name.P-09': {
    en: 'Reservations of a patient at the same time',
    ckb: 'دانراوەکانی نەخۆشێک لە هەمان کاتدا',
    ar: 'حجوزات المريض في الوقت نفسه',
  },
  'limits.name.P-10a': {
    en: 'Reservations not collected in 30 days before a patient has to pause',
    ckb: 'ژمارەی دانراوە وەرنەگیراوەکان لە 30 ڕۆژدا پێش ئەوەی نەخۆش ڕابگیرێت',
    ar: 'الحجوزات غير المستلمة خلال 30 يومًا قبل إيقاف المريض مؤقتًا',
  },
  'limits.name.P-10b': {
    en: 'How long that pause is',
    ckb: 'ئەو ڕاگرتنە چەند دەخایەنێت',
    ar: 'مدة هذا الإيقاف',
  },
  'limits.name.P-11': {
    en: 'Pharmacies that a patient sees at one time for one request',
    ckb: 'ئەو دەرمانخانانەی کە نەخۆش لە یەک کاتدا بۆ یەک داواکاری دەیانبینێت',
    ar: 'الصيدليات التي يراها المريض في وقت واحد للطلب الواحد',
  },
  'limits.name.P-18a': {
    en: 'How far back patients see their requests',
    ckb: 'نەخۆش تا چەند داواکارییە کۆنەکانی دەبینێت',
    ar: 'إلى أي مدى يرى المرضى طلباتهم السابقة',
  },
  'limits.name.P-22': {
    en: 'Time to set a reservation aside',
    ckb: 'کاتی دانانی داواکراو',
    ar: 'الوقت المتاح لوضع الحجز جانبًا',
  },
  'limits.name.P-23': {
    en: 'Most packs of one medicine',
    ckb: 'زۆرترین پاکەتی یەک دەرمان',
    ar: 'أقصى عدد من علب الدواء الواحد',
  },
  'limits.name.P-27': {
    en: 'Wrong pickup codes of one member of staff in 15 minutes',
    ckb: 'کۆدی هەڵەی کارمەندێک لە 15 خولەکدا',
    ar: 'رموز الاستلام الخاطئة للموظف الواحد خلال 15 دقيقة',
  },
  'limits.name.P-34': {
    en: 'Warning before a licence ends',
    ckb: 'ئاگادارکردنەوە پێش کۆتایی مۆڵەت',
    ar: 'التنبيه قبل انتهاء الترخيص',
  },
  'limits.name.P-35': {
    en: 'Opening periods in one day',
    ckb: 'ماوەکانی کارکردن لە یەک ڕۆژدا',
    ar: 'فترات العمل في اليوم الواحد',
  },
  'limits.name.P-44': {
    en: 'Reminder before the time to collect ends',
    ckb: 'بیرخستنەوە پێش تەواوبوونی کاتی وەرگرتن',
    ar: 'التذكير قبل انتهاء وقت الاستلام',
  },
  'limits.name.P-45': {
    en: 'How often a failed alert is tried again',
    ckb: 'ئاگادارکردنەوەی سەرنەکەوتوو چەند جار دووبارە دەکرێتەوە',
    ar: 'عدد مرات إعادة محاولة التنبيه الفاشل',
  },
  'limits.name.P-53': {
    en: 'Different medicines of a patient in 7 days',
    ckb: 'دەرمانی جیاوازی نەخۆشێک لە 7 ڕۆژدا',
    ar: 'الأدوية المختلفة للمريض خلال 7 أيام',
  },
  'limits.name.P-63': {
    en: 'More time after a pharmacy did not keep a reservation',
    ckb: 'کاتی زیاتر کاتێک دەرمانخانەیەک دانراوێکی نەپاراست',
    ar: 'وقت إضافي بعد أن لا تفي الصيدلية بالحجز',
  },
  'limits.name.P-66': {
    en: 'How often one request gets this extra time',
    ckb: 'یەک داواکاری چەند جار ئەم کاتە زیادەیەی پێ دەدرێت',
    ar: 'عدد مرات منح الطلب الواحد هذا الوقت الإضافي',
  },
  'limits.name.P-67': {
    en: 'Time until a waiting reservation rings again',
    ckb: 'ماوە تا دانراوێکی چاوەڕوان دووبارە زەنگ لێدەداتەوە',
    ar: 'المدة حتى يرن الحجز المنتظر مرة أخرى',
  },
  'limits.name.P-68': {
    en: 'Typed medicine names of a patient in 24 hours',
    ckb: 'ناوی دەرمانی نووسراوی نەخۆشێک لە 24 کاتژمێردا',
    ar: 'أسماء الأدوية التي يكتبها المريض خلال 24 ساعة',
  },
  'limits.name.P-69': {
    en: 'How long typed medicine names are kept',
    ckb: 'ناوی دەرمانی نووسراو چەند هەڵدەگیرێت',
    ar: 'مدة حفظ أسماء الأدوية المكتوبة',
  },
  'limits.name.P-71': {
    en: 'How far back staff can search closed requests',
    ckb: 'ستاف تا چەند دەتوانێت لە داواکارییە داخراوەکاندا بگەڕێت',
    ar: 'إلى أي مدى يستطيع الموظفون البحث في الطلبات المغلقة',
  },
  'admin.administrators': {
    en: 'Administrators',
    ckb: 'بەڕێوەبەران',
    ar: 'مسؤولو النظام',
  },
  'invite.new': {
    en: 'Invite somebody',
    ckb: 'کەسێک بانگهێشت بکە',
    ar: 'دعوة شخص',
  },
  'invite.kind': {
    en: 'Who?',
    ckb: 'کێ؟',
    ar: 'من؟',
  },
  'invite.role': {
    en: 'Role',
    ckb: 'ڕۆڵ',
    ar: 'الدور',
  },
  'invite.name': {
    en: 'Name',
    ckb: 'ناو',
    ar: 'الاسم',
  },
  'invite.nameHint': {
    en: 'As colleagues know this person.',
    ckb: 'بەو ناوەی هاوکارەکانی پێی دەیناسن.',
    ar: 'كما يعرفه زملاؤه.',
  },
  'invite.patientHint': {
    en: 'A patient gets a code without a name. Do not write down who gets which code.',
    ckb: 'نەخۆش کۆدێکی بێ ناو وەردەگرێت. مەنووسە کێ کام کۆدی وەرگرتووە.',
    ar: 'يحصل المريض على رمز بلا اسم. لا تكتب من حصل على أي رمز.',
  },
  'invite.create': {
    en: 'Create invitation',
    ckb: 'بانگهێشتنامە دروست بکە',
    ar: 'إنشاء دعوة',
  },
  'invite.ready': {
    en: 'Invitation is ready',
    ckb: 'بانگهێشتنامەکە ئامادەیە',
    ar: 'الدعوة جاهزة',
  },
  'invite.once': {
    en: 'Shown only now. It works once, until {date}.',
    ckb: 'تەنها ئێستا پیشان دەدرێت. یەک جار کار دەکات، تا {date}.',
    ar: 'يظهر الآن فقط. يعمل مرة واحدة، حتى {date}.',
  },
  'invite.give': {
    en: 'Give it only to this person. Whoever has the code can join.',
    ckb: 'تەنها بدە بەو کەسە. هەر کەسێک کۆدەکەی هەبێت دەتوانێت بەشدار بێت.',
    ar: 'أعطه لهذا الشخص فقط. كل من لديه الرمز يستطيع الانضمام.',
  },
  'invite.copy': {
    en: 'Copy link',
    ckb: 'بەستەرەکە کۆپی بکە',
    ar: 'نسخ الرابط',
  },
  'invite.copied': {
    en: 'Copied',
    ckb: 'کۆپی کرا',
    ar: 'تم النسخ',
  },
  'invite.done': {
    en: 'Done',
    ckb: 'تەواو',
    ar: 'تم',
  },
  'invite.open': {
    en: 'Not used yet',
    ckb: 'هێشتا بەکار نەهاتوون',
    ar: 'لم تُستخدم بعد',
  },
  'invite.none': {
    en: 'No open invitations.',
    ckb: 'هیچ بانگهێشتنامەیەکی کراوە نییە.',
    ar: 'لا توجد دعوات مفتوحة.',
  },
  'invite.until': {
    en: 'until {date}',
    ckb: 'تا {date}',
    ar: 'حتى {date}',
  },
  'invite.withdraw': {
    en: 'Withdraw',
    ckb: 'بیکێشەوە',
    ar: 'سحب',
  },
  'invite.withdrawText': {
    en: 'The code stops working at once.',
    ckb: 'کۆدەکە یەکسەر لە کار دەکەوێت.',
    ar: 'يتوقف الرمز عن العمل فورًا.',
  },
  'invite.newDevice': {
    en: 'New device',
    ckb: 'ئامێری نوێ',
    ar: 'جهاز جديد',
  },
  'numbers.title': { en: 'Our numbers', ckb: 'ژمارەکانمان', ar: 'أرقامنا' },
  'numbers.hint': {
    en: 'How quickly you answer, and what becomes of reservations',
    ckb: 'چەند بە خێرایی وەڵام دەدەنەوە، و دانراوەکان چییان لێ دێت',
    ar: 'سرعة إجابتكم، وما يحدث للحجوزات',
  },
  'numbers.period': { en: 'Period', ckb: 'ماوە', ar: 'الفترة' },
  'numbers.days': {
    en: 'Last {days} days',
    ckb: '{days} ڕۆژی ڕابردوو',
    ar: 'آخر {days, plural, few {{days} أيام} other {{days} يومًا}}',
  },
  'numbers.requests': { en: 'Requests', ckb: 'داواکارییەکان', ar: 'الطلبات' },
  'numbers.noRequests': {
    en: 'No requests came in this time.',
    ckb: 'لەم ماوەیەدا هیچ داواکارییەک نەهاتووە.',
    ar: 'لم تصل أي طلبات في هذه الفترة.',
  },
  'numbers.ofAll': { en: '{part} of {all}', ckb: '{part} لە {all}', ar: '{part} من {all}' },
  'numbers.answered': { en: 'answered', ckb: 'وەڵام دراونەتەوە', ar: 'تمت الإجابة عليها' },
  'numbers.stillWait': {
    en: '{count, plural, one {{count} more still waits} other {{count} more still wait}}',
    ckb: '{count} داواکاریی تر هێشتا چاوەڕێن',
    ar: 'طلبات أخرى ما زالت تنتظر: {count}',
  },
  'numbers.time': {
    en: 'Usual time to answer',
    ckb: 'کاتی ئاسایی وەڵامدانەوە',
    ar: 'الوقت المعتاد للإجابة',
  },
  'numbers.underMinute': {
    en: 'Less than a minute',
    ckb: 'کەمتر لە خولەکێک',
    ar: 'أقل من دقيقة',
  },
  'numbers.minutes': {
    en: '{minutes, plural, one {# minute} other {# minutes}}',
    ckb: '{minutes} خولەک',
    ar: '{minutes, plural, one {دقيقة واحدة} two {دقيقتان} few {{minutes} دقائق} other {{minutes} دقيقة}}',
  },
  'numbers.yes': {
    en: 'Medicines that could be offered',
    ckb: 'ئەو دەرمانانەی کە توانرا پێشکەش بکرێن',
    ar: 'الأدوية التي أمكن عرضها',
  },
  'numbers.reservations': { en: 'Reservations', ckb: 'دانراوەکان', ar: 'الحجوزات' },
  'numbers.noReservations': {
    en: 'Nothing was reserved in this time.',
    ckb: 'لەم ماوەیەدا هیچ شتێک دانەنراوە.',
    ar: 'لم يُحجز شيء في هذه الفترة.',
  },
  'numbers.setAside': { en: 'set aside', ckb: 'دانراون', ar: 'وُضعت جانبًا' },
  'numbers.held': {
    en: 'Waiting to be collected',
    ckb: 'چاوەڕێی وەرگرتنن',
    ar: 'بانتظار الاستلام',
  },
  'numbers.collected': { en: 'Collected', ckb: 'وەرگیراون', ar: 'تم استلامها' },
  'numbers.declined': { en: 'Declined', ckb: 'ڕەت کراونەتەوە', ar: 'مرفوضة' },
  'numbers.lapsed': {
    en: 'Not set aside in time',
    ckb: 'لە کاتی دیاریکراودا دانەنراون',
    ar: 'لم توضع جانبًا في الوقت المحدد',
  },
  'numbers.calledOff': {
    en: 'Cancelled by the pharmacy after it was set aside',
    ckb: 'دوای دانان، دەرمانخانە هەڵیوەشاندووەتەوە',
    ar: 'ألغتها الصيدلية بعد وضعها جانبًا',
  },
  'numbers.otherwise': {
    en: 'Ended in another way, and does not count against the pharmacy',
    ckb: 'بە شێوەیەکی تر کۆتایی هاتووە، و لەسەر دەرمانخانە حیساب ناکرێت',
    ar: 'انتهت بطريقة أخرى، ولا تُحسب على الصيدلية',
  },
  'numbers.unanswered': {
    en: 'A request that ended before an answer counts as not answered.',
    ckb: 'داواکارییەک کە پێش وەڵامدانەوە کۆتایی هاتبێت، بە وەڵامنەدراو دادەنرێت.',
    ar: 'الطلب الذي انتهى قبل الإجابة يُحسب غير مُجاب.',
  },
  'papers.title': {
    en: 'From its papers',
    ckb: 'لە بەڵگەنامەکانییەوە',
    ar: 'من أوراقها',
  },
  'papers.none': {
    en: 'The legal name, the pharmacist and the place are not written down yet.',
    ckb: 'ناوی یاسایی، دەرمانساز و شوێنەکەی هێشتا تۆمار نەکراون.',
    ar: 'لم يُسجَّل الاسم القانوني ولا الصيدلي ولا الموقع بعد.',
  },
  'papers.state': { en: 'Takes part', ckb: 'بەشداری', ar: 'المشاركة' },
  'papers.active': { en: 'Yes', ckb: 'بەڵێ', ar: 'نعم' },
  'papers.waiting': {
    en: 'Waits for its check',
    ckb: 'چاوەڕێی پشکنینە',
    ar: 'تنتظر التحقق',
  },
  'papers.refused': { en: 'Refused', ckb: 'ڕەتکراوەتەوە', ar: 'مرفوضة' },
  'papers.licenceEnded': {
    en: 'No, its licence has ended',
    ckb: 'نەخێر، مۆڵەتەکەی بەسەرچووە',
    ar: 'لا، انتهت صلاحية ترخيصها',
  },
  'papers.suspended': { en: 'Suspended', ckb: 'ڕاگیراوە', ar: 'موقوفة' },
  'papers.left': { en: 'Has left', ckb: 'دەوای بەجێهێشتووە', ar: 'غادرت' },
  'papers.licence': { en: 'Licence number', ckb: 'ژمارەی مۆڵەت', ar: 'رقم الترخيص' },
  'papers.authority': { en: 'Issued by', ckb: 'لایەنی دەرکەر', ar: 'جهة الإصدار' },
  'papers.until': { en: 'Valid until', ckb: 'کارپێکراوە تا', ar: 'صالح حتى' },
  'papers.legalName': { en: 'Legal name', ckb: 'ناوی یاسایی', ar: 'الاسم القانوني' },
  'papers.owner': {
    en: 'Responsible pharmacist',
    ckb: 'دەرمانسازی بەرپرس',
    ar: 'الصيدلي المسؤول',
  },
  'papers.syndicate': {
    en: 'Number in the syndicate',
    ckb: 'ژمارەی سەندیکا',
    ar: 'رقم النقابة',
  },
  'papers.district': { en: 'District', ckb: 'گەڕەک', ar: 'الحي' },
  'papers.place': { en: 'Place on the map', ckb: 'شوێن لەسەر نەخشە', ar: 'الموقع على الخريطة' },
  'numbers.row': { en: 'Numbers', ckb: 'ژمارەکان', ar: 'الأرقام' },
  'numbers.rowHint': {
    en: 'How quickly this pharmacy answers, and what becomes of reservations',
    ckb: 'ئەم دەرمانخانەیە چەند بە خێرایی وەڵام دەداتەوە، و دانراوەکان چییان لێ دێت',
    ar: 'سرعة إجابة هذه الصيدلية، وما يحدث للحجوزات',
  },
  'numbers.keep': {
    en: 'While the study runs, pharmacies do not see their numbers. Please do not pass them on.',
    ckb: 'لە ماوەی توێژینەوەکەدا دەرمانخانەکان ژمارەکانی خۆیان نابینن. تکایە پێیان مەڵێن.',
    ar: 'لا ترى الصيدليات أرقامها ما دامت الدراسة جارية. يرجى عدم إخبارها بها.',
  },
  'numbers.private': {
    en: 'Only pharmacists and the owner of this pharmacy see this page, and the administrators of Dawa. Patients and other pharmacies never do.',
    ckb: 'تەنها دەرمانسازەکان و خاوەنی ئەم دەرمانخانەیە ئەم پەڕەیە دەبینن، لەگەڵ بەڕێوەبەرانی دەوا. نەخۆش و دەرمانخانەکانی تر هەرگیز نایبینن.',
    ar: 'لا يرى هذه الصفحة إلا الصيادلة ومالك هذه الصيدلية، ومديرو دوا. لا يراها المرضى ولا الصيدليات الأخرى أبدًا.',
  },
  'team.title': {
    en: 'Staff',
    ckb: 'ستاف',
    ar: 'الموظفون',
  },
  'team.hint': {
    en: 'Who works here, and who may join',
    ckb: 'کێ لێرە کار دەکات و کێ دەتوانێت بەشدار بێت',
    ar: 'من يعمل هنا ومن يستطيع الانضمام',
  },
  'team.none': {
    en: 'Nobody has joined yet. Invite the owner first.',
    ckb: 'هێشتا کەس بەشدار نەبووە. سەرەتا خاوەنەکە بانگهێشت بکە.',
    ar: 'لم ينضم أحد بعد. ادعُ المالك أولًا.',
  },
  'team.you': {
    en: 'You',
    ckb: 'تۆ',
    ar: 'أنت',
  },
  'team.change': {
    en: 'Change {name}',
    ckb: 'گۆڕینی {name}',
    ar: 'تعديل {name}',
  },
  'team.changeText': {
    en: 'The new role starts at once. {name} has to sign in again.',
    ckb: 'ڕۆڵە نوێیەکە یەکسەر دەست پێ دەکات. {name} دەبێت دووبارە بچێتە ژوورەوە.',
    ar: 'يبدأ الدور الجديد فورًا. على {name} تسجيل الدخول من جديد.',
  },
  'team.make': {
    en: 'Make {role}',
    ckb: 'بیکە بە {role}',
    ar: 'تعيين كـ{role}',
  },
  'team.newDevice': {
    en: 'Lost phone',
    ckb: 'مۆبایلی ونبوو',
    ar: 'هاتف مفقود',
  },
  'team.newDeviceText': {
    en: 'The old device of {name} stops working at once. You get a code for the new one.',
    ckb: 'ئامێرە کۆنەکەی {name} یەکسەر لە کار دەکەوێت. کۆدێک بۆ ئامێرە نوێیەکە وەردەگریت.',
    ar: 'يتوقف جهاز {name} القديم عن العمل فورًا. وتحصل على رمز للجهاز الجديد.',
  },
  'team.remove': {
    en: 'Remove from the pharmacy',
    ckb: 'لە دەرمانخانەکە لایبە',
    ar: 'إزالة من الصيدلية',
  },
  'team.removeText': {
    en: '{name} is signed out everywhere at once and sees nothing of this pharmacy any more.',
    ckb: '{name} یەکسەر لە هەموو شوێنێک دەچێتە دەرەوە و چیتر هیچی ئەم دەرمانخانەیە نابینێت.',
    ar: 'يُسجَّل خروج {name} من كل مكان فورًا، ولا يرى شيئًا من هذه الصيدلية بعد ذلك.',
  },

  'error.forbidden': {
    en: 'You are not allowed to do this.',
    ckb: 'ڕێگەت پێ نەدراوە ئەمە بکەیت.',
    ar: 'لا يُسمح لك بهذا.',
  },
  'error.signedOut': {
    en: 'You are signed out. Please sign in again.',
    ckb: 'چوویتەتە دەرەوە. تکایە دووبارە بچۆ ژوورەوە.',
    ar: 'تم تسجيل خروجك. يرجى تسجيل الدخول من جديد.',
  },
  'error.passkeyRefused': {
    en: 'This key does not work here. If you have an invitation, use it first.',
    ckb: 'ئەم کلیلە لێرە کار ناکات. ئەگەر بانگهێشتنامەت هەیە، سەرەتا بەکاری بهێنە.',
    ar: 'لا يعمل هذا المفتاح هنا. إذا كانت لديك دعوة، فاستخدمها أولًا.',
  },
  'error.passkeyStopped': {
    en: 'Nothing was confirmed. Please try again.',
    ckb: 'هیچ شتێک پشتڕاست نەکرایەوە. تکایە دووبارە هەوڵ بدەرەوە.',
    ar: 'لم يتم التأكيد. يرجى المحاولة مرة أخرى.',
  },
  'error.passkeyExists': {
    en: 'This device already has a key for this account.',
    ckb: 'ئەم ئامێرە پێشتر کلیلێکی بۆ ئەم هەژمارە هەیە.',
    ar: 'لهذا الجهاز مفتاح لهذا الحساب من قبل.',
  },
  'error.passkeyUnsupported': {
    en: 'This browser cannot make a key. Set a screen lock and use an up-to-date Chrome or Safari.',
    ckb: 'ئەم وێبگەڕە ناتوانێت کلیل دروست بکات. قوفڵی شاشە دابنێ و Chrome یان Safari ـی نوێ بەکاربهێنە.',
    ar: 'لا يستطيع هذا المتصفح إنشاء مفتاح. فعّل قفل الشاشة واستخدم إصدارًا حديثًا من Chrome أو Safari.',
  },
  'error.invitation': {
    en: 'This code does not work. It may be mistyped, used or too old. Ask for a new one.',
    ckb: 'ئەم کۆدە کار ناکات. لەوانەیە هەڵە نووسرابێت، بەکار هاتبێت یان کۆن بووبێت. داوای دانەیەکی نوێ بکە.',
    ar: 'لا يعمل هذا الرمز. ربما كُتب خطأ أو استُخدم أو انتهت مدته. اطلب رمزًا جديدًا.',
  },
  'error.adults': {
    en: 'Only people of 18 or older can take part.',
    ckb: 'تەنها کەسانی 18 ساڵ و سەرووتر دەتوانن بەشدار بن.',
    ar: 'يستطيع المشاركة من بلغ 18 سنة أو أكثر فقط.',
  },
  'error.address': {
    en: 'This account belongs to another address of Dawa. Open the link of your invitation.',
    ckb: 'ئەم هەژمارە هی ناونیشانێکی تری دەوایە. بەستەری بانگهێشتنامەکەت بکەرەوە.',
    ar: 'هذا الحساب يخص عنوانًا آخر لدوا. افتح رابط دعوتك.',
  },
  'error.lastKey': {
    en: 'This is your only key. Add another one first.',
    ckb: 'ئەمە تاکە کلیلتە. سەرەتا دانەیەکی تر زیاد بکە.',
    ar: 'هذا مفتاحك الوحيد. أضف مفتاحًا آخر أولًا.',
  },
  'error.ownerExists': {
    en: 'This pharmacy already has an owner.',
    ckb: 'ئەم دەرمانخانەیە پێشتر خاوەنی هەیە.',
    ar: 'لهذه الصيدلية مالك من قبل.',
  },
  'error.ownerNeeded': {
    en: 'A pharmacy with staff needs its owner. The owner joins first and leaves last.',
    ckb: 'دەرمانخانەیەک کە ستافی هەبێت پێویستی بە خاوەنەکەیەتی. خاوەن یەکەم کەسە دێت و دوا کەسە دەڕوات.',
    ar: 'تحتاج الصيدلية التي فيها موظفون إلى مالكها. ينضم المالك أولًا ويغادر أخيرًا.',
  },
  'error.tooMany': {
    en: 'Too many attempts. Please wait a few minutes.',
    ckb: 'هەوڵی زۆر دراوە. تکایە چەند خولەکێک چاوەڕێ بکە.',
    ar: 'محاولات كثيرة. يرجى الانتظار بضع دقائق.',
  },
  'error.tooManyPacks': {
    en: 'You cannot ask for that many packs. Choose fewer.',
    ckb: 'ناتوانیت داوای ئەو ژمارەیە پاکەت بکەیت. کەمتر هەڵبژێرە.',
    ar: 'لا يمكنك طلب هذا العدد من العلب. اختر عدداً أقل.',
  },
  'error.tooManyMedicines': {
    en: 'You cannot ask for that many medicines at once. Remove one.',
    ckb: 'ناتوانیت بە یەکجار داوای ئەو ژمارەیە دەرمان بکەیت. یەکێکیان لاببە.',
    ar: 'لا يمكنك طلب هذا العدد من الأدوية دفعة واحدة. أزل واحدًا منها.',
  },
  'error.nameNearly': {
    en: 'This is very close to the name of a medicine that cannot be asked for here. Check the spelling, or ask a pharmacist directly.',
    ckb: 'ئەمە زۆر نزیکە لە ناوی دەرمانێک کە لێرەدا ناتوانرێت داوا بکرێت. نووسینەکە بپشکنە، یان ڕاستەوخۆ لە دەرمانسازێک بپرسە.',
    ar: 'هذا قريب جدًا من اسم دواء لا يمكن طلبه هنا. تحقق من الكتابة، أو اسأل صيدليًا مباشرة.',
  },
  'error.nameRecalled': {
    en: 'This medicine was recalled, so it cannot be asked for now. Ask a pharmacist what you can do.',
    ckb: 'ئەم دەرمانە کشێنراوەتەوە، بۆیە ئێستا ناتوانرێت داوا بکرێت. لە دەرمانسازێک بپرسە چی بکەیت.',
    ar: 'سُحب هذا الدواء، لذلك لا يمكن طلبه الآن. اسأل صيدليًا عما يمكنك فعله.',
  },
  'error.recallUnchecked': {
    en: 'The recalls of these medicines have changed. Read them and check the packs again.',
    ckb: 'کشانەوەی ئەم دەرمانانە گۆڕاوە. بیخوێنەرەوە و دووبارە پاکەتەکان بپشکنە.',
    ar: 'تغيّرت إشعارات سحب هذه الأدوية. اقرأها وافحص العبوات من جديد.',
  },
  'error.allRecalled': {
    en: 'All packs of these medicines were recalled, so nothing can be handed over.',
    ckb: 'هەموو پاکەتەکانی ئەم دەرمانانە کشێنراونەتەوە، بۆیە ناتوانرێت هیچیان بدرێت.',
    ar: 'سُحبت كل عبوات هذه الأدوية، لذلك لا يمكن تسليم شيء منها.',
  },
  'error.recalledAlready': {
    en: 'The same packs are recalled already.',
    ckb: 'هەمان پاکەت پێشتر کشێنراوەتەوە.',
    ar: 'العبوات نفسها مسحوبة بالفعل.',
  },
  'error.notBlockable': {
    en: 'This name cannot be blocked. It is too short, or it also stands in the list, as a medicine or a form. Write the whole name, without strength and form.',
    ckb: 'ئەم ناوە ناتوانرێت قەدەغە بکرێت. زۆر کورتە، یان لە لیستەکەدا هەیە، وەک دەرمان یان وەک شێوە. ناوەکە بە تەواوی بنووسە، بەبێ هێز و شێوە.',
    ar: 'لا يمكن حظر هذا الاسم. إما أنه قصير جدًا أو أنه موجود في القائمة كدواء أو كشكل. اكتب الاسم كاملًا دون التركيز والشكل.',
  },
  'error.nameOnly': {
    en: 'Write only the name of the medicine, its strength and its form. Phone numbers, links and unusual signs are not possible.',
    ckb: 'تەنها ناوی دەرمانەکە و هێز و جۆرەکەی بنووسە. ژمارەی تەلەفۆن و بەستەر و هێمای نائاسایی ناکرێت.',
    ar: 'اكتب فقط اسم الدواء وتركيزه وشكله. لا يمكن كتابة أرقام هواتف أو روابط أو رموز غير معتادة.',
  },
  'error.nameListed': {
    en: 'This medicine is in the list. Choose it there, so that every pharmacy knows exactly what you mean.',
    ckb: 'ئەم دەرمانە لە لیستەکەدا هەیە. لەوێ هەڵیبژێرە، بۆ ئەوەی هەموو دەرمانخانەیەک ڕێک بزانێت مەبەستت چییە.',
    ar: 'هذا الدواء موجود في القائمة. اختره منها لتعرف كل صيدلية ما تقصده تمامًا.',
  },
  'error.askingPaused': {
    en: 'Several times you did not collect medicines that were set aside for you. So you cannot ask for new ones for some days.',
    ckb: 'چەند جارێک ئەو دەرمانانەت وەرنەگرتووە کە بۆت دانرابوون. بۆیە چەند ڕۆژێک ناتوانیت داوای نوێ بکەیت.',
    ar: 'لم تستلم عدة مرات أدوية حُجزت لك. لذلك لا يمكنك تقديم طلبات جديدة لبضعة أيام.',
  },
  'error.askedAlready': {
    en: 'You have just asked for exactly these medicines.',
    ckb: 'تازە داوای ڕێک هەمان ئەم دەرمانانەت کردووە.',
    ar: 'لقد طلبت هذه الأدوية نفسها قبل قليل.',
  },
  'error.tooManyOpen': {
    en: 'You cannot have more open requests at the same time. Close one, or wait until one is over.',
    ckb: 'ناتوانیت لە هەمان کاتدا داواکاری کراوەی زیاترت هەبێت. یەکێکیان دابخە، یان چاوەڕێ بکە تا یەکێکیان تەواو دەبێت.',
    ar: 'لا يمكنك أن يكون لديك المزيد من الطلبات المفتوحة في الوقت نفسه. أغلق أحدها أو انتظر حتى ينتهي.',
  },
  'error.tooManyReserved': {
    en: 'You cannot have more reservations at the same time. Collect or cancel one first.',
    ckb: 'ناتوانیت لە هەمان کاتدا دەرمانی زیاترت بۆ دابنرێت. سەرەتا یەکێکیان وەربگرە یان هەڵیبوەشێنەوە.',
    ar: 'لا يمكنك الحصول على المزيد من الحجوزات في الوقت نفسه. استلم أحدها أو ألغه أولًا.',
  },
  'error.tooManyRequests': {
    en: 'You have asked for as much as is possible in such a short time.',
    ckb: 'ئەوەندەت داوا کردووە کە لەم ماوە کورتەدا دەکرێت.',
    ar: 'لقد طلبت أقصى ما يمكن طلبه في هذه المدة القصيرة.',
  },
  'error.until': {
    en: 'You can try again from {when}.',
    ckb: 'لە {when} ەوە دەتوانیت دووبارە هەوڵ بدەیتەوە.',
    ar: 'يمكنك المحاولة مرة أخرى ابتداءً من {when}.',
  },
  'error.tooManyNames': {
    en: 'You can ask with only a few typed names in one day. Try again tomorrow, or choose from the list.',
    ckb: 'لە یەک ڕۆژدا تەنها بە چەند ناوێکی نووسراو دەتوانیت داوا بکەیت. سبەینێ هەوڵ بدەوە، یان لە لیستەکە هەڵبژێرە.',
    ar: 'يمكنك الطلب ببضعة أسماء مكتوبة فقط في اليوم. حاول غدًا، أو اختر من القائمة.',
  },
  'error.offerChanged': {
    en: 'The pharmacy has changed its answer. Look at the medicine again before you reserve it.',
    ckb: 'دەرمانخانەکە وەڵامەکەی گۆڕیوە. پێش ئەوەی دابنرێت، دووبارە سەیری دەرمانەکە بکەوە.',
    ar: 'غيّرت الصيدلية إجابتها. اطّلع على الدواء مرة أخرى قبل حجزه.',
  },
  'error.offline': {
    en: 'No connection. Check the network and try again.',
    ckb: 'پەیوەندی نییە. تۆڕەکە بپشکنە و دووبارە هەوڵ بدەرەوە.',
    ar: 'لا يوجد اتصال. تحقق من الشبكة وحاول مرة أخرى.',
  },
  'error.unexpected': {
    en: 'Something went wrong. Please try again.',
    ckb: 'هەڵەیەک ڕوویدا. تکایە دووبارە هەوڵ بدەرەوە.',
    ar: 'حدث خطأ ما. يرجى المحاولة مرة أخرى.',
  },
  'crash.title': {
    en: 'This page does not work right now',
    ckb: 'ئەم پەڕەیە ئێستا کار ناکات',
    ar: 'هذه الصفحة لا تعمل الآن',
  },
  'crash.text': {
    en: 'The mistake is ours, not yours. Load the page again.',
    ckb: 'هەڵەکە لە ئێمەوەیە، نەک لە تۆ. پەڕەکە دووبارە بار بکەرەوە.',
    ar: 'الخطأ منا وليس منك. أعد تحميل الصفحة.',
  },
  'crash.offline': {
    en: 'There is no connection. As soon as it is back, you can load the page again.',
    ckb: 'پەیوەندی نییە. هەر کە گەڕایەوە، دەتوانیت پەڕەکە دووبارە بار بکەیتەوە.',
    ar: 'لا يوجد اتصال. حالما يعود، يمكنك إعادة تحميل الصفحة.',
  },
  'crash.back': {
    en: 'The connection is back. Load the page again.',
    ckb: 'پەیوەندی گەڕایەوە. پەڕەکە دووبارە بار بکەرەوە.',
    ar: 'عاد الاتصال. أعد تحميل الصفحة.',
  },
  'crash.again': { en: 'Load again', ckb: 'دووبارە بارکردنەوە', ar: 'إعادة التحميل' },
  'crash.start': { en: 'To the start', ckb: 'بۆ سەرەتا', ar: 'إلى البداية' },
  'error.invalid': {
    en: 'This was not accepted. Check what you entered and try again.',
    ckb: 'ئەمە وەرنەگیرا. ئەوەی نووسیوتە بپشکنە و دووبارە هەوڵ بدەرەوە.',
    ar: 'لم يُقبل هذا. تحقق مما أدخلته وحاول مرة أخرى.',
  },
  'error.medicineTwice': {
    en: 'The same medicine is in your list twice. Remove one.',
    ckb: 'هەمان دەرمان دوو جار لە لیستەکەتدایە. یەکێکیان لاببە.',
    ar: 'الدواء نفسه موجود مرتين في قائمتك. أزل واحدًا منهما.',
  },
  'error.hours': {
    en: 'These opening hours cannot be saved. Check the times and the dates.',
    ckb: 'ئەم کاتانەی کارکردن پاشەکەوت ناکرێن. کات و ڕۆژەکان بپشکنە.',
    ar: 'لا يمكن حفظ ساعات العمل هذه. تحقق من الأوقات والتواريخ.',
  },
  'error.pushUnknown': {
    en: 'Dawa cannot send alerts to this browser. Try an up-to-date Chrome, Edge, Firefox or Safari.',
    ckb: 'دەوا ناتوانێت ئاگادارکردنەوە بۆ ئەم وێبگەڕە بنێرێت. Chrome، Edge، Firefox یان Safari ی نوێ تاقی بکەرەوە.',
    ar: 'لا يستطيع دوا إرسال تنبيهات إلى هذا المتصفح. جرّب إصدارًا حديثًا من Chrome أو Edge أو Firefox أو Safari.',
  },
  'error.tooManyDevices': {
    en: 'You get alerts on too many devices. Remove one that you do not use any more.',
    ckb: 'لەسەر ئامێری زۆر ئاگادارکردنەوە وەردەگریت. یەکێکیان لاببە کە چیتر بەکاری ناهێنیت.',
    ar: 'تتلقى التنبيهات على أجهزة كثيرة جدًا. أزل جهازًا لم تعد تستخدمه.',
  },
  'error.alertsFailed': {
    en: 'This browser could not switch on alerts. Check the internet connection and try again.',
    ckb: 'ئەم وێبگەڕە نەیتوانی ئاگادارکردنەوە چالاک بکات. پەیوەندی ئینتەرنێت بپشکنە و دووبارە هەوڵ بدەرەوە.',
    ar: 'تعذر على هذا المتصفح تفعيل التنبيهات. تحقق من الاتصال بالإنترنت وحاول مجددًا.',
  },
  'error.keyUsed': {
    en: 'This was not sent. Open the page again and repeat it.',
    ckb: 'ئەمە نەنێردرا. پەڕەکە سەرلەنوێ بکەرەوە و دووبارەی بکەرەوە.',
    ar: 'لم يُرسل هذا. افتح الصفحة من جديد وكرّر المحاولة.',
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
  'error.pharmacyClosed': {
    en: 'This pharmacy has just closed. Choose another one, or ask again when it is open.',
    ckb: 'ئەم دەرمانخانەیە هەر ئێستا داخرا. یەکێکی تر هەڵبژێرە، یان کاتێک کرایەوە دووبارە پرسیار بکە.',
    ar: 'أغلقت هذه الصيدلية للتو. اختر أخرى، أو اسأل مرة أخرى عندما تفتح.',
  },
  'error.notActive': {
    en: 'Your pharmacy is not taking part at the moment.',
    ckb: 'لە ئێستادا دەرمانخانەکەتان بەشدار نییە.',
    ar: 'صيدليتكم غير مشاركة حاليًا.',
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
