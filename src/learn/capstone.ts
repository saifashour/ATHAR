import type { Lang } from '../types';

// Parallel situations for ATHAR's diagnostic, guided decision and transfer test.
// The contexts are teaching examples. They contain no transcript or participant metadata.
type UnitRow = [string, string, string, string, string, string, string];
type Pack = [string, string, string[], string[], UnitRow[]];

export function capstone(lang: Lang): Pack {
  if (lang === 'ar') return [
    'مشروع تخرّج يحلّ مشكلة حقيقية',
    'اختر حاجة من سوق العمل، وصمّم أبسط نموذج يختبر فكرتك، واكتب خطة لأول ٤٨ ساعة.',
    ['أختار فكرة لها مستفيد', 'أحوّل فكرتي إلى تجربة'],
    ['فهم حاجة المستخدم', 'التحقق من توفر الموارد', 'تقليص نطاق المشروع', 'قياس نتيجة التجربة'],
    [
      [
        'اكتشف الحاجة قبل الحل',
        'اسأل المستفيد عن آخر مرة واجه فيها المشكلة وما خسره بسببها. استخدم إجابته لتحديد ما يستحق التجربة.',
        'فكّر فريق بتبريد الألواح الشمسية. عند مراجعة آخر زيارة صيانة، وجد أن الفني يحتاج أولًا إلى طريقة لتحديد الصفوف التي تحتاج تنظيفًا. تغيّر سؤال المشروع.',
        'اسأل شخصًا يعمل في المجال عن آخر مرة واجه فيها المشكلة. دوّن ما فعله وما تعطل.',
        '1|تقترح تطبيقًا لورش الصيانة. أي سؤال يعطيك أوضح دليل على الحاجة؟|ما الميزات التي ترغب فيها؟|احكِ لي عن آخر طلب تأخّر وكيف تعاملت معه.|هل ستجرّب تطبيقنا لو كان مجانيًا؟',
        '0|يقترح فريقك روبوت تنظيف للألواح. ما أول خطوة لفهم المشكلة في الموقع؟|راجع مع الفنّي سجل آخر عملية تنظيف وأين ضاع الوقت|قارن أسعار ثلاثة روبوتات|ابحث عن أحدث تصميم لفرشاة',
        '2|تريد تقليل هدر الطعام في مطعم الجامعة. ما الدليل الأقوى لاختيار نقطة البداية؟|إعجاب الطلبة بتطبيق للتبرع|انتشار تطبيقات مشابهة في جامعات أخرى|سجل ما تبقّى من كل صنف وأسباب الهدر لدى العاملين',
      ],
      [
        'تحقّق من قيد التنفيذ',
        'اختبر مبكرًا الافتراض الذي قد يوقف المشروع. اطلب من المورّد مواصفة وموعدًا، وحدّد بديلًا يختبر الفكرة نفسها.',
        'قبل تصميم غلاف لحسّاس، طلب الفريق رسم الأبعاد وموعد التوريد. القطعة لن تصل قبل العرض، فاستخدموا عيّنة محلية بالأبعاد المطلوبة لاختبار الملاءمة فقط.',
        'أرسل لمورّد أو مسؤول مختبر سؤالًا عن قيد واحد. اكتب البديل الذي ستستخدمه إذا تعذّر توفيره.',
        '2|تحتاج قطعة خلال أسبوعين. أي معلومة تحسم إمكان استخدامها في العرض؟|سعرها في كتالوج العام الماضي|تقييمات الزبائن للمورّد|تأكيد توافقها وموعد وصولها للمختبر',
        '1|لن يصل الحسّاس قبل العرض. هدف التجربة اختبار شاشة التنبيه. ماذا تفعل؟|أعرض رسمة للحسّاس وأؤجّل اختبار الشاشة|أمرّر قراءات مسجّلة وأوضّح أنني أختبر الشاشة فقط|أختار حسّاسًا آخر بناءً على السعر وحده',
        '0|يعتمد مشروعك على سجلات مخزون متجر. ما الذي تتحقق منه قبل بناء النموذج؟|إذن استخدام عيّنة منزوعة الهوية وتوافر الحقول المطلوبة|اسم برنامج المخزون في أكبر متجر|عدد الشاشات التي قد يحتاجها المدير',
      ],
      [
        'ابنِ أصغر نموذج قابل للاختبار',
        'حدّد أصعب افتراض، ثم اصنع أبسط نسخة تسمح لشخص بتنفيذ مهمة واحدة. أجّل ما لن يغيّر قرارك بعد التجربة.',
        'بدل بناء نظام كامل لحجز المختبرات، عرض الفريق ثلاثة مواعيد في نموذج بسيط، وأكّد الحجوزات يدويًا. اختبروا هل يستطيع الطالب اختيار موعد متاح من المحاولة الأولى.',
        'ارسم أو ابنِ نسخة تؤدي مهمة واحدة. اكتب ميزة ستؤجّلها وسبب تأجيلها.',
        '0|لديك يوم لتعرف هل يفهم الفنّي رموز الأعطال. ما أول نموذج؟|بطاقة بثلاثة رموز يفسّرها فنّي أمامك|قاعدة بيانات لكل أعطال المصنع|عرض يشرح فوائد الترميز',
        '2|تريد اختبار قدرة طالب على إيجاد قاعة. ماذا تنجز هذا المساء؟|نظام تسجيل دخول للجامعة|نموذجًا ثلاثي الأبعاد لكل المباني|خريطة لطريق واحد يجرّبها طالب جديد',
        '1|صاحب متجر يريد معرفة إن كان تنبيه النقص يساعده على إعادة الطلب. ما أصغر تجربة مفيدة؟|ربط نظام المحاسبة بكل الفروع|تقديم تنبيه يدوي لصنف واحد وملاحظة قراره|تصميم شعار للتطبيق واختبار ألوانه',
      ],
      [
        'اتخذ قرارًا من دليل',
        'حدّد قبل الاختبار ما ستقيسه، وكيف ستقارن النتيجة بالطريقة الحالية، ومتى ستعدّل النموذج. استخدم الذكاء الاصطناعي لمراجعة التجربة وتحقّق من النتيجة بنفسك.',
        'كان فرز عشرة طلبات يستغرق ثماني دقائق. اتفق الفريق على تجربة النموذج على دفعة مماثلة بهدف ست دقائق دون أخطاء إضافية. إذا زادت الأخطاء سيعدّلون الخطوة المربكة.',
        'خلال ٤٨ ساعة، جرّب النسخة مع مستفيد. سجّل النتيجة مقارنة بالطريقة الحالية وقرارك التالي.',
        '1|تريد اختصار وقت الجرد دون زيادة الأخطاء. ماذا تقيس؟|عدد مرات فتح النموذج|الوقت والأخطاء لعَيّنتين متكافئتين بالطريقتين|رضا الفريق عن التصميم',
        '2|اقترح مساعد ذكي أن النموذج يوفّر ثلث الوقت. كيف تتحقق؟|أطلب منه إعادة الحساب بصياغة مختلفة|أستشهد بالرقم بوصفه نتيجة أولية|أوقّت مهمات متماثلة بالطريقتين وأحسب الفرق',
        '0|شرط نجاح شاشة الحجز أن يقل الوقت دون زيادة الحجوزات الخاطئة. انخفض الوقت وتضاعفت الأخطاء. ما قرارك؟|أراجع مواضع الخطأ وأعيد الاختبار بنفس الشرط|أعمّم الشاشة لأن الوقت تحسّن|أستبدل عدد الأخطاء بتقييم شكل الشاشة',
      ],
    ],
  ];
  return [
    'A graduation project that solves a real problem',
    'Find a workplace need, design the smallest prototype that can test your idea and plan your first 48 hours.',
    ['Choose an idea with a specific user', 'Turn my idea into a test'],
    ['Understanding the user', 'Checking resources', 'Narrowing the scope', 'Measuring the result'],
    [
      [
        'Find the need first',
        'Ask about the last time the problem occurred and what it cost the user. Use that evidence to decide what to test.',
        'A team wanted to cool solar panels. A technician walked them through a recent visit. The immediate problem was identifying which rows needed cleaning. That changed the project question.',
        'Ask a practitioner about the last time the problem occurred. Write down what they did and where they got stuck.',
        '1|You want to build a repair shop app. Which question gives the clearest evidence of a need?|Which features would you like?|Tell me about the last delayed order and how you handled it.|Would you try our app for free?',
        '0|Your team proposes a solar panel cleaning robot. How do you first understand the site problem?|Review the last cleaning job with a technician and find where time was lost|Compare prices of three robots|Research the newest brush design',
        '2|Where should a campus café start reducing food waste? Which evidence helps most?|Student enthusiasm for a donation app|Similar apps at other universities|Leftovers by dish and staff observations about why food was wasted',
      ],
      [
        'Check the constraint',
        'Test a blocking assumption early. Ask a supplier for specifications and delivery dates. Find a substitute that tests the same idea.',
        'Before designing a sensor housing, a team requested dimensions and a delivery date. The sensor would arrive late, so they used a local sample of the same dimensions to test fit only.',
        'Ask a supplier or lab manager about one constraint. Write down what you can use if that resource is unavailable.',
        '2|You need a part in two weeks. What determines whether you can use it in the demo?|Last year’s catalogue price|Supplier ratings|Confirmed compatibility and delivery date to the lab',
        '1|The sensor will arrive late. Your goal is to test the alert display. What do you do?|Show a sensor drawing and postpone the display test|Replay recorded readings and report that only the display was tested|Select a replacement based on price alone',
        '0|A project needs inventory records. What should you check before building?|Permission to use an anonymised sample with the necessary fields|Which software the largest shop uses|How many screens the manager might need',
      ],
      [
        'Build the smallest testable prototype',
        'Pick the riskiest assumption. Build the simplest version that lets someone complete one task. Defer features that would not change the decision.',
        'To test lab booking, a team offered three slots on a form and confirmed bookings by hand. They checked whether a student could pick an available time on the first try.',
        'Sketch or build a version that serves one task. Name a feature you will defer and explain why.',
        '0|You have one day to learn whether a technician understands fault symbols. What do you build first?|A card with three symbols for the technician to interpret|A database of every factory fault|A presentation about the benefits of symbols',
        '2|You want to test whether a student can find a lecture hall. What can you finish tonight?|A campus login system|A 3D model of all buildings|A map of one route for a new student to try',
        '1|A shopkeeper wonders whether a low-stock alert helps with reordering. What is the smallest useful test?|Connect accounting systems across branches|Send a manual alert for one item and observe the decision|Test colour options for the app logo',
      ],
      [
        'Make a decision from evidence',
        'Decide what to measure, how to compare with current practice and when to revise. Use AI to critique the test and check the result yourself.',
        'Sorting ten orders took eight minutes. The team aimed for six with no extra errors on a comparable batch. More errors would prompt them to redesign the confusing step.',
        'Within 48 hours, test with a user. Record the result against the current method and decide what to change.',
        '1|You want faster stock counts without extra mistakes. What do you measure?|Number of times the form opens|Time and errors on comparable batches using both methods|Team satisfaction with the design',
        '2|An AI tutor predicts a one-third time saving. How do you check?|Ask it to recalculate with a different prompt|Report the estimate as an initial finding|Time comparable tasks both ways and calculate the difference',
        '0|A booking screen must save time without increasing mistakes. Time fell but errors doubled. What do you do?|Inspect the errors and retest against the same standard|Roll it out because it saved time|Replace error counts with visual ratings',
      ],
    ],
  ];
}
