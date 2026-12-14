import { validatePlan } from '../utils/adaptiveEngine.js';
import type { Initiative, InitiativeComponent, Lang } from '../types.ts';
import type { Plan, Question, Unit } from './model.ts';
import { checkedPlans, embedded, type Editions } from './blueprint.ts';

export type ResolvedBlueprint = {
  plan: Plan;
  origin: 'embedded' | 'recovered';
};

// Verified bilingual base blueprint strictly derived from the published Firestore
// record init_1797167813557 (Home Electricity Conservation and Renewable Energy
// Management, Engineer Omar's approved field experience). No facts, quotes, or
// figures outside the published initiative components and experienceContext are added.
const ENERGY_INITIATIVE_ID = 'init_1797167813557';
const ENERGY_EXPERIENCE_ID = 'exp_1797162928544';

const energyEditions: Editions = checkedPlans(
  {
    en: {
      title: 'Home Electricity Conservation and Renewable Energy Management',
      intro:
        'Apply Engineer Omar’s field rules to identify hidden home electricity loads, read appliance data sheets, and lower consumption before investing in solar panels.',
      profile: [
        {
          prompt: 'What is your immediate goal?',
          options: [
            {
              label: 'Lower a high monthly home electricity bill',
              units: ['u1', 'u2'],
            },
            {
              label: 'Choose efficient appliances or prepare safely for solar and inverter work',
              units: ['u3', 'u4'],
            },
          ],
        },
        {
          prompt: 'Where do you get stuck most often?',
          options: [
            { label: 'Deciding which energy-saving step comes first', units: ['u1'] },
            { label: 'Pinpointing which household devices inflate the bill', units: ['u2'] },
            { label: 'Reading appliance nameplates, data sheets, and manuals', units: ['u3'] },
            { label: 'Weighing efficient appliances against installing solar panels', units: ['u4'] },
          ],
        },
      ],
      units: [
        {
          id: 'u1',
          sourceIndex: 0,
          title: 'The Hierarchy of Home Energy Saving',
          goal: 'Reduce internal household loads first—audit lighting, address high-draw geysers and electric heaters, and adjust daily habits—before considering solar panels.',
          cards: [
            {
              title: 'Core principle',
              text: 'Solar panels are the last option for saving electricity. Effective home energy management starts by auditing lighting, then upgrading or managing high-draw thermal appliances like water heaters (geysers) and electric space heaters, then refining daily habits, and only considering solar last.',
            },
            {
              title: 'Worked example',
              text: 'A household with a sharp winter bill first checks bulb wattage across rooms, reviews how long the electric water heater and space heaters run each day, and trims waste before asking for quotes on rooftop solar panels.',
            },
          ],
          before: {
            prompt:
              'A family wants to cut an unusually high monthly electricity bill. Which starting point follows the field hierarchy of home energy saving?',
            options: [
              'Install rooftop solar panels immediately to cover the current usage.',
              'Audit household lighting and high-draw heating appliances before considering solar power.',
              'Focus only on electric vehicle charging while leaving lighting and heating unchecked.',
            ],
            correct: 1,
          },
          decision: {
            prompt:
              'Your neighbor complains their electricity bill doubled this winter and plans to finance solar panels next week. What sequence do you advise first?',
            options: [
              'Audit lighting, review geyser and electric heater use, adjust daily habits, and evaluate solar only last.',
              'Order a larger solar array right away so they never have to check indoor appliances.',
              'Skip lighting and water heaters and unplug only small phone chargers.',
            ],
            correct: 0,
          },
          after: {
            prompt:
              'Before recommending a renewable energy budget for a relative’s home, which action should come first?',
            options: [
              'Compare rooftop panel brands before looking at indoor consumption.',
              'Ignore indoor thermal loads because solar panels offset every appliance equally.',
              'Reduce baseline lighting and thermal appliance loads first, then reassess whether solar is needed.',
            ],
            correct: 2,
          },
          feedback: [
            'Right sequence: cutting internal consumption from lighting and high-draw thermal devices first prevents oversizing or misusing solar power.',
            'Reconsider rushing to solar panels. Without reducing indoor loads first, households often add more appliances and end up with even higher bills.',
            'Small standby loads are rarely the primary driver compared with baseline lighting, water heaters, and space heaters. Follow the full hierarchy.',
          ],
          remedy:
            'Follow the strict order from field practice: 1) audit lighting, 2) address high-draw appliances such as geysers and electric heaters, 3) adjust daily usage habits, and 4) consider solar panels only as the final resort.',
          action:
            'Within 48 hours, list your home lighting and thermal appliances (water heater and electric heaters) and note one immediate way to cut wasted runtime.',
        },
        {
          id: 'u2',
          sourceIndex: 1,
          title: 'Diagnosing an Inflated Monthly Bill',
          goal: 'Investigate high electricity bills systematically by inspecting appliance nameplates, lighting wattage, and geyser/heater usage patterns instead of guessing or blaming the meter.',
          cards: [
            {
              title: 'Core principle',
              text: 'Professional diagnosis relies on checking technical ratings and real usage patterns—nameplates, actual LED wattage draw, geyser schedules, and winter electric heaters—rather than blaming the utility meter or demanding total deprivation.',
            },
            {
              title: 'Worked example',
              text: 'When visiting a home with a high bill, check the watt rating printed on the newly installed LED bulbs, inspect the geyser and space heater nameplates, and map how many hours each runs daily before recommending targeted upgrades.',
            },
          ],
          before: {
            prompt:
              'A homeowner reports a sudden bill spike while using a traditional geyser, electric space heaters, an EV charger, and new LED bulbs. What is the best diagnostic step?',
            options: [
              'Tell the family to disconnect their EV and stop all winter heating completely.',
              'Blame the electricity company for a faulty meter and suggest buying solar panels immediately.',
              'Inspect appliance nameplates, verify actual lighting wattage, and check geyser and heater usage patterns.',
            ],
            correct: 2,
          },
          decision: {
            prompt:
              'You are helping a household trace why their electricity bill stayed high even after switching to standard LED bulbs. Which approach diagnoses the real cause?',
            options: [
              'Assume the meter is broken and skip inspecting household devices.',
              'Check the wattage ratings on the LED bulbs and nameplates on high-draw appliances like the geyser and heaters, then review daily usage habits.',
              'Advise shutting off all heating and hot water permanently without inspecting any ratings.',
            ],
            correct: 1,
          },
          after: {
            prompt:
              'A cousin says their bill is inexplicably high despite modest daytime use. How should you help them investigate?',
            options: [
              'Map high-draw appliances by reading their nameplates and reviewing evening geyser, heater, and lighting patterns.',
              'Recommend buying rooftop panels immediately without auditing household loads.',
              'Tell them to stop using all major appliances indefinitely rather than measuring consumption.',
            ],
            correct: 0,
          },
          feedback: [
            'Blaming the meter without inspecting indoor appliances misses the real consumption drivers and skips evidence-based diagnosis.',
            'Systematic and practical: verifying real wattage on lighting and high-draw thermal appliances reveals the true drivers without unrealistic deprivation.',
            'Total deprivation is impractical and ignores targeted appliance evaluation and efficiency upgrades.',
          ],
          remedy:
            'Diagnose with evidence, not guesswork: check appliance nameplates, verify actual lighting wattage draw, and examine geyser and heater usage patterns so changes are practical and targeted.',
          action:
            'Within 48 hours, inspect the wattage labels on at least three household devices (such as a heater, geyser, or bulbs) and record how long each runs daily.',
        },
        {
          id: 'u3',
          sourceIndex: 2,
          title: 'Technical Data Sheet and Nameplate Inspection',
          goal: 'Read equipment manuals, technical data sheets, and nameplate ratings—and test carefully—before buying appliances or servicing any device or inverter.',
          cards: [
            {
              title: 'Core principle',
              text: 'Test before you start, and read before servicing any device or inverter. The true difference between a skilled technician and an unskilled one is the ability to read and analyze manuals and data sheets rather than trying to memorize every device.',
            },
            {
              title: 'Worked example',
              text: 'Before opening an inverter for maintenance, a technician reads the model nameplate, reviews the official data sheet and safety protocol, verifies operating ratings, and runs initial checks before touching internal components.',
            },
          ],
          before: {
            prompt:
              'You are preparing to service an unfamiliar home solar inverter. What separates a reliable technical approach from an unsafe one?',
            options: [
              'Reading the inverter manual, data sheet, and nameplate ratings and testing before starting maintenance.',
              'Relying on memory from a different inverter model to save time.',
              'Opening the enclosure immediately and replacing parts by trial and error.',
            ],
            correct: 0,
          },
          decision: {
            prompt:
              'A homeowner asks you to inspect a new appliance and check an inverter fault on the spot. What must you do before touching the equipment?',
            options: [
              'Guess the specifications based on how similar devices usually behave.',
              'Skip the manual if the device looks simple from the outside.',
              'Inspect the nameplate ratings, read the technical manual and data sheet, and follow test-first safety checks.',
            ],
            correct: 2,
          },
          after: {
            prompt:
              'When comparing two unfamiliar electrical appliances or preparing maintenance on an inverter, what should guide your decision?',
            options: [
              'Whatever settings you remember from older units.',
              'Careful reading and analysis of the nameplate ratings, technical data sheet, and manufacturer manual.',
              'Choosing the quickest shortcut without checking documented ratings.',
            ],
            correct: 1,
          },
          feedback: [
            'Relying on guesses or memory across different models causes technical mistakes and safety hazards.',
            'Even familiar-looking devices have distinct voltage, current, and safety limits documented in their manuals.',
            'Correct: reading and analyzing data sheets, manuals, and nameplates—and testing before starting—is the foundation of safe, skilled work.',
          ],
          remedy:
            'Never rely on memory alone. Always test first and read the nameplate, technical data sheet, and manual before purchasing, configuring, or servicing any electrical device or inverter.',
          action:
            'Within 48 hours, locate and read the technical nameplate or user manual of one major appliance or power device at home to verify its rated power and safe operating guidance.',
        },
        {
          id: 'u4',
          sourceIndex: 3,
          title: 'Long-Term Efficiency vs. Rushing Into Solar',
          goal: 'Weigh long-term electricity savings of energy-efficient appliances against low upfront prices, and avoid installing solar before rationalizing household loads.',
          cards: [
            {
              title: 'Core principle',
              text: 'Energy-efficient appliances cost more at purchase, but they save electricity and money over the long term. Conversely, buying the cheapest high-draw devices and rushing into solar panels often encourages adding more appliances and driving bills even higher.',
            },
            {
              title: 'Worked example',
              text: 'When replacing a worn household appliance, compare nameplate power draw and energy efficiency ratings alongside purchase price—selecting a more efficient unit lowers ongoing monthly bills and reduces the size of any future solar system.',
            },
          ],
          before: {
            prompt:
              'A client wants to buy the cheapest electrical appliances available and install rooftop solar panels right away. What is the main flaw in this plan?',
            options: [
              'Cheap appliances always last longer than efficient ones.',
              'Ignoring efficiency ratings and skipping load reduction increases ongoing draw and often leads to adding more appliances after solar installation.',
              'Solar panels cannot work with household appliances at all.',
            ],
            correct: 1,
          },
          decision: {
            prompt:
              'A family is equipping a new apartment on a budget and asks whether to buy the lowest-priced appliances now and add solar later to cover the bill. How should you advise them?',
            options: [
              'Compare energy efficiency ratings and nameplates: efficient appliances cost more upfront but save electricity and money long-term, keeping solar as a final step.',
              'Buy the cheapest appliances regardless of power draw because solar panels make efficiency unnecessary.',
              'Skip comparing appliance ratings altogether and spend the entire budget on rooftop panels first.',
            ],
            correct: 0,
          },
          after: {
            prompt:
              'Why does field experience warn against installing solar panels before upgrading inefficient appliances and habits?',
            options: [
              'Because efficient appliances are always cheaper on the day of purchase.',
              'Because solar panels stop working when energy-efficient appliances are used.',
              'Because unreduced consumption and cheap high-draw appliances keep loads inflated and often encourage households to add even more appliances, raising bills further.',
            ],
            correct: 2,
          },
          feedback: [
            'Spot on: checking efficiency ratings and investing in lower-draw appliances saves money over time and ensures solar is only evaluated after internal loads are rationalized.',
            'Even with solar panels, inefficient high-draw appliances inflate required capacity and can still leave households with higher bills if usage expands.',
            'Spending on solar before evaluating appliance efficiency reverses the conservation hierarchy and wastes money on oversized loads.',
          ],
          remedy:
            'Look beyond the shelf price: energy-efficient appliances cost more upfront but pay back in lower electricity bills over time, whereas rushing to solar before cutting waste can backfire.',
          action:
            'Within 48 hours, write a 4-step household checklist: audit lighting, review thermal appliances, check efficiency ratings before any purchase, and evaluate solar only last.',
        },
      ],
    },
    ar: {
      title: 'ترشيد استهلاك الكهرباء المنزلية وإدارة الطاقة المتجددة',
      intro:
        'طبّق قواعد المهندس عمر الميدانية لاكتشاف مسبّبات ارتفاع فاتورة الكهرباء، وقراءة بطاقات البيانات والأدلة الفنية، وخفض الاستهلاك قبل اللجوء إلى الطاقة الشمسية.',
      profile: [
        {
          prompt: 'ما هدفك الأقرب حاليًا؟',
          options: [
            {
              label: 'خفض فاتورة الكهرباء الشهرية المرتفعة في المنزل',
              units: ['u1', 'u2'],
            },
            {
              label: 'اختيار أجهزة موفّرة أو التجهيز الآمن للطاقة الشمسية وصيانة الإنفيرتر',
              units: ['u3', 'u4'],
            },
          ],
        },
        {
          prompt: 'أين تواجه الصعوبة الأكبر عادةً؟',
          options: [
            { label: 'تحديد الخطوة الأولى الصحيحة لترشيد الاستهلاك', units: ['u1'] },
            { label: 'تشخيص الأجهزة المنزلية التي ترفع الفاتورة فعليًا', units: ['u2'] },
            { label: 'قراءة بطاقة البيانات والدليل الفني للأجهزة والإنفيرتر', units: ['u3'] },
            { label: 'الموازنة بين شراء أجهزة موفّرة والتسرّع في تركيب الطاقة الشمسية', units: ['u4'] },
          ],
        },
      ],
      units: [
        {
          id: 'u1',
          sourceIndex: 0,
          title: 'أولويات ترشيد استهلاك الكهرباء المنزلية',
          goal: 'ابدأ بخفض الاستهلاك الداخلي — مراجعة الإضاءة، ثم الأجهزة عالية السحب كالكيزر والمدافئ الكهربائية، ثم تعديل العادات اليومية — قبل التفكير في الألواح الشمسية.',
          cards: [
            {
              title: 'القاعدة العملية',
              text: 'الطاقة الشمسية والألواح الشمسية هي آخر خيار للتوفير؛ يجب أولاً خفض الاستهلاك وترشيد الأجهزة داخل المنزل بتسلسل واضح: مراجعة الإضاءة أولاً، ثم الأجهزة عالية الاستهلاك كالكيزر والمدافئ الكهربائية، ثم العادات اليومية، وأخيراً الطاقة الشمسية.',
            },
            {
              title: 'مثال تطبيقي',
              text: 'أسرة ارتفعت فاتورتها في الشتاء تبدأ بمراجعة استطاعة المصابيح في الغرف، ثم تفحص ساعات تشغيل سخان المياه والمدافئ الكهربائية وتضبط استخدامها اليومي قبل طلب عروض أسعار للألواح الشمسية.',
            },
          ],
          before: {
            prompt:
              'ترغب أسرة في خفض فاتورة كهرباء شهرية مرتفعة بشكل ملحوظ. أي نقطة بداية تتّبع التسلسل الصحيح لترشيد الطاقة المنزلية؟',
            options: [
              'تركيب ألواح شمسية على السطح فورًا لتغطية الاستهلاك الحالي.',
              'مراجعة الإضاءة المنزلية والأجهزة عالية السحب كالكيزر والمدافئ قبل التفكير بالطاقة الشمسية.',
              'التركيز فقط على شحن السيارة الكهربائية وترك الإضاءة والتدفئة دون مراجعة.',
            ],
            correct: 1,
          },
          decision: {
            prompt:
              'يشتكي جارك من تضاعف فاتورته هذا الشتاء وينوي تركيب ألواح شمسية الأسبوع القادم. ما التسلسل الذي تنصحه به أولاً؟',
            options: [
              'مراجعة الإضاءة، وفحص استخدام الكيزر والمدافئ الكهربائية، وتعديل العادات اليومية، ثم تقييم الطاقة الشمسية كخيار أخير.',
              'طلب منظومة ألواح شمسية كبيرة فورًا لتجنّب فحص الأجهزة الداخلية.',
              'تجاهل الإضاءة وسخان المياه والاكتفاء بفصل شواحن الهواتف الصغيرة.',
            ],
            correct: 0,
          },
          after: {
            prompt:
              'قبل تخصيص ميزانية للطاقة المتجددة في منزل أحد أقاربك، ما الخطوة التي يجب أن تسبق البقية؟',
            options: [
              'مقارنة أنواع الألواح الشمسية قبل فحص الاستهلاك الداخلي.',
              'تجاهل أحمال التدفئة وتسخين المياه لأن الطاقة الشمسية تعوّض كل شيء بالتساوي.',
              'خفض أحمال الإضاءة والأجهزة الحرارية داخل المنزل أولاً، ثم تقييم الحاجة إلى الطاقة الشمسية.',
            ],
            correct: 2,
          },
          feedback: [
            'تسلسل سليم: خفض الاستهلاك الداخلي في الإضاءة والأجهزة الحرارية أولاً يمنع التسرّع أو تضخّم الفاتورة لاحقًا.',
            'راجع فكرة التسرّع في الألواح الشمسية؛ فبدون خفض الاستهلاك الداخلي أولاً، غالبًا ما تضيف الأسرة أجهزة جديدة فترتفع الفاتورة أكثر.',
            'الشواحن الصغيرة ليست السبب الرئيسي مقارنة بالإضاءة وسخان المياه والمدافئ الكهربائية. التزم بالتسلسل الكامل.',
          ],
          remedy:
            'التزم بالترتيب الميداني: 1) مراجعة الإضاءة، 2) ترشيد أو استبدال الأجهزة عالية السحب كالكيزر والمدافئ الكهربائية، 3) تعديل العادات اليومية، و4) التفكير بالألواح الشمسية كآخر خيار.',
          action:
            'خلال ٤٨ ساعة، اكتب قائمة بالإضاءة والأجهزة الحرارية في منزلك (الكيزر والمدافئ) وحدّد خطوة فورية لتقليل الهدر في تشغيلها.',
        },
        {
          id: 'u2',
          sourceIndex: 1,
          title: 'تشخيص أسباب ارتفاع الفاتورة الشهرية',
          goal: 'شخّص ارتفاع الفاتورة بطريقة منهجية عبر فحص بطاقات البيانات للأجهزة، وكفاءة الإضاءة، وأنماط تشغيل الكيزر والمدافئ بدل التخمين أو إلقاء اللوم على العداد.',
          cards: [
            {
              title: 'القاعدة العملية',
              text: 'التشخيص المهني يعتمد على قراءة بطاقات البيانات الفنية للأجهزة، والتحقّق من استطاعة مصابيح LED الفعلية، وفحص أنماط استخدام الكيزر والمدافئ الكهربائية، لا على لوم شركة الكهرباء أو مطالبة الأسرة بالحرمان الكامل.',
            },
            {
              title: 'مثال تطبيقي',
              text: 'عند زيارة منزل فاتورته مرتفعة، تفحص ملصق الاستطاعة على مصابيح LED المركّبة حديثًا، وتراجع بطاقة بيانات الكيزر والمدافئ وساعات تشغيلها اليومية قبل اقتراح تعديلات أو ترقيات محدّدة.',
            },
          ],
          before: {
            prompt:
              'يشتكي صاحب منزل من فاتورة مرتفعة جدًا مع وجود كيزر تقليدي ومدافئ كهربائية وشحن سيارة كهربائية ومصابيح LED جديدة. ما الخطوة التشخيصية الأنسب؟',
            options: [
              'الطلب من الأسرة فصل السيارة الكهربائية وإيقاف التدفئة بالكامل.',
              'لوم شركة الكهرباء على خلل في العداد ونصحهم بشراء ألواح شمسية فورًا.',
              'فحص بطاقات البيانات للأجهزة، والتحقّق من كفاءة الإضاءة، ومراجعة أنماط استخدام الكيزر والمدافئ.',
            ],
            correct: 2,
          },
          decision: {
            prompt:
              'تساعد أسرة على معرفة سبب بقاء فاتورتها مرتفعة رغم تركيب مصابيح LED عادية. أي نهج يكشف السبب الحقيقي؟',
            options: [
              'افتراض أن العداد تالف وتجاهل فحص الأجهزة داخل المنزل.',
              'فحص استطاعة مصابيح LED وبطاقات البيانات للأجهزة عالية السحب كالكيزر والمدافئ ثم مراجعة عادات الاستخدام اليومية.',
              'إيقاف التدفئة والماء الساخن نهائيًا دون فحص مواصفات أي جهاز.',
            ],
            correct: 1,
          },
          after: {
            prompt:
              'يقول قريبك إن فاتورته مرتفعة دون سبب واضح رغم قلة الاستخدام نهارًا. كيف تساعده على التشخيص؟',
            options: [
              'حصر الأجهزة عالية السحب بقراءة بطاقاتها الفنية ومراجعة أنماط تشغيل الكيزر والمدافئ والإضاءة مساءً.',
              'نصحه بشراء ألواح شمسية فورًا قبل مراجعة الاستهلاك المنزلي.',
              'مطالبته بإيقاف كل الأجهزة الكبرى نهائيًا بدل قياس الاستهلاك.',
            ],
            correct: 0,
          },
          feedback: [
            'إلقاء اللوم على العداد دون فحص الأجهزة الداخلية يتجاهل الأسباب الحقيقية للاستهلاك ويخالف أصول التشخيص المهني.',
            'تشخيص منهجي وعملي: فحص استطاعة الإضاءة وبطاقات الأجهزة الحرارية يكشف السبب الفعلي دون حلول غير واقعية.',
            'الحرمان الكامل غير عملي ولا يستبدل التقييم المنهجي للأجهزة وترقيتها إلى بدائل أكثر كفاءة.',
          ],
          remedy:
            'شخّص بالأدلة لا بالتخمين: افحص بطاقات البيانات للأجهزة، وتأكّد من استطاعة الإضاءة، وراجع أنماط تشغيل الكيزر والمدافئ لتكون توصياتك دقيقة وعملية.',
          action:
            'خلال ٤٨ ساعة، افحص ملصق الاستطاعة الكهربائية على ثلاثة أجهزة في منزلك (مثل المدفأة أو الكيزر أو المصابيح) وسجّل ساعات تشغيلها اليومية.',
        },
        {
          id: 'u3',
          sourceIndex: 2,
          title: 'قراءة بطاقة البيانات والدليل الفني قبل الصيانة أو الشراء',
          goal: 'جرّب أولاً واقرأ الدليل الفني وبطاقة البيانات قبل شراء أي جهاز أو الشروع في صيانة أي جهاز أو إنفيرتر، ولا تعتمد على الحفظ.',
          cards: [
            {
              title: 'القاعدة العملية',
              text: 'جرّب أولاً قبل أن تبدأ، واقرأ قبل أن تشرع في صيانة أي جهاز أو إنفيرتر. الفيصل بين المهندس الشاطر وغير الشاطر هو قدرته على القراءة والتحليل لا حفظه لجميع الأجهزة في الدنيا.',
            },
            {
              title: 'مثال تطبيقي',
              text: 'قبل صيانة إنفيرتر، يقرأ الفني بطاقة البيانات المثبّتة عليه، ويراجع الدليل الفني وإجراءات السلامة، ويتحقق من القيم الاسمية ويجري فحصًا أوليًا قبل لمس المكونات.',
            },
          ],
          before: {
            prompt:
              'تستعد لصيانة إنفيرتر منزلي لم تتعامل مع طرازه سابقًا. ما الذي يميّز النهج المهني الآمن؟',
            options: [
              'قراءة الدليل الفني وبطاقة البيانات والقيم الاسمية للإنفيرتر والتجربة والفحص قبل بدء الصيانة.',
              'الاعتماد على ذاكرتك من طراز إنفيرتر مختلف لتوفير الوقت.',
              'فتح الجهاز فورًا وتبديل القطع بالتجربة والخطأ.',
            ],
            correct: 0,
          },
          decision: {
            prompt:
              'طلب منك صاحب منزل فحص جهاز جديد ومراجعة عطل في إنفيرتر فورًا. ما الذي يجب فعله قبل لمس المعدّات؟',
            options: [
              'تخمين المواصفات بناءً على أجهزة مشابهة في الشكل.',
              'تجاوز الدليل الفني إذا بدا الجهاز بسيطًا من الخارج.',
              'فحص بطاقة البيانات وقراءة الدليل الفني والبيانات التقنية واتباع خطوات الفحص والسلامة أولاً.',
            ],
            correct: 2,
          },
          after: {
            prompt:
              'عند مقارنة جهازين كهربائيين جديدين أو التحضير لصيانة إنفيرتر، على ماذا يجب أن يعتمد قرارك؟',
            options: [
              'على الإعدادات التي تحفظها من أجهزة أقدم.',
              'على القراءة الدقيقة والتحليل لبطاقة البيانات والدليل الفني وتعليمات الشركة المصنّعة.',
              'على أسرع اختصار ممكن دون مراجعة المواصفات الموثّقة.',
            ],
            correct: 1,
          },
          feedback: [
            'الاعتماد على التخمين أو الذاكرة بين طرازات مختلفة يؤدي إلى أخطاء فنية ومخاطر سلامة.',
            'حتى الأجهزة المتشابهة خارجيًا تختلف في حدود الجهد والتيار وتعليمات السلامة الموثّقة في دليلها.',
            'صحيح: القراءة والتحليل لبطاقة البيانات والدليل الفني والتجربة قبل البدء هي أساس العمل الآمن والمهني.',
          ],
          remedy:
            'لا تعتمد على الحفظ وحده. جرّب أولاً واقرأ بطاقة البيانات والدليل الفني قبل الشراء أو الضبط أو صيانة أي جهاز كهربائي أو إنفيرتر.',
          action:
            'خلال ٤٨ ساعة، افتح الدليل الفني أو افحص بطاقة البيانات لأحد الأجهزة الرئيسية أو جهاز طاقة في منزلك للتأكد من استطاعته وتعليمات تشغيله الآمن.',
        },
        {
          id: 'u4',
          sourceIndex: 3,
          title: 'كفاءة الأجهزة على المدى الطويل وحقيقة الطاقة الشمسية',
          goal: 'وازن بين السعر الأولي للأجهزة الموفّرة وتوفيرها طويل الأمد، وتجنّب تركيب الطاقة الشمسية قبل ترشيد الأحمال حتى لا يتضاعف الاستهلاك.',
          cards: [
            {
              title: 'القاعدة العملية',
              text: 'الأجهزة الموفّرة للطاقة تكون أغلى ثمنًا عند الشراء لكنها توفّر الكهرباء والمال على المدى الطويل؛ أما شراء أرخص الأجهزة والتسرّع في تركيب الطاقة الشمسية دون ترشيد الاستهلاك فيؤدي غالبًا إلى إضافة أجهزة جديدة وارتفاع الفواتير أكثر.',
            },
            {
              title: 'مثال تطبيقي',
              text: 'عند استبدال جهاز منزلي قديم، تقارن الأسرة بطاقة كفاءة الطاقة والاستطاعة الاسمية إلى جانب السعر، فتختار جهازًا موفّرًا يخفض الفاتورة شهريًا ويقلّل حجم أي منظومة شمسية مستقبلية.',
            },
          ],
          before: {
            prompt:
              'يريد عميل شراء أرخص الأجهزة الكهربائية في السوق وتركيب ألواح شمسية فورًا. ما الخلل الأساسي في هذه الخطة؟',
            options: [
              'الأجهزة الرخيصة تدوم دائمًا أطول من الأجهزة الموفّرة.',
              'تجاهل كفاءة الطاقة وعدم خفض الاستهلاك أولاً يرفع السحب المستمر وغالبًا ما يشجّع على إضافة أجهزة أكثر بعد تركيب الطاقة الشمسية.',
              'الألواح الشمسية لا تعمل مع الأجهزة المنزلية مطلقًا.',
            ],
            correct: 1,
          },
          decision: {
            prompt:
              'تجهّز عائلة شقة جديدة بميزانية محدودة وتسأل هل تشتري أرخص الأجهزة الآن وتضيف الطاقة الشمسية لاحقًا لتغطية الفاتورة. بماذا تنصحهم؟',
            options: [
              'قارنوا بطاقات كفاءة الطاقة والبيانات الفنية: الأجهزة الموفّرة أغلى عند الشراء لكنها توفّر الكهرباء والمال على المدى الطويل، وتبقى الطاقة الشمسية خطوة أخيرة.',
              'اشتروا أرخص الأجهزة بغض النظر عن السحب لأن الألواح الشمسية تُلغي الحاجة للكفاءة.',
              'تجاهلوا مقارنة مواصفات الأجهزة وأنفقوا كامل الميزانية على الألواح الشمسية أولاً.',
            ],
            correct: 0,
          },
          after: {
            prompt:
              'لماذا تحذّر الخبرة الميدانية من تركيب الألواح الشمسية قبل ترشيد الأجهزة والعادات المنزلية؟',
            options: [
              'لأن الأجهزة الموفّرة تكون دائمًا أرخص يوم الشراء.',
              'لأن الألواح الشمسية تتوقف عن العمل مع الأجهزة الموفّرة.',
              'لأن بقاء الاستهلاك مرتفعًا مع أجهزة رخيصة عالية السحب يبقي الأحمال متضخّمة ويدفع الأسرة غالبًا لإضافة أجهزة أخرى فترتفع الفاتورة أكثر.',
            ],
            correct: 2,
          },
          feedback: [
            'نصيحة دقيقة: فحص بطاقات الكفاءة والاستثمار في أجهزة موفّرة يخفض الفاتورة على المدى الطويل ويجعل الطاقة الشمسية خطوة أخيرة مدروسة.',
            'حتى مع وجود ألواح شمسية، ترفع الأجهزة غير الموفّرة الحمل المطلوب وقد تعود الفاتورة للارتفاع عند زيادة الاستخدام.',
            'الإنفاق على الألواح الشمسية قبل تقييم كفاءة الأجهزة يعكس أولويات الترشيد ويهدر المال على أحمال غير مضبوطة.',
          ],
          remedy:
            'انظر لما بعد سعر الشراء الأولي: الأجهزة الموفّرة أغلى عند الشراء لكنها توفّر الكهرباء والمال على المدى الطويل، بينما التسرّع في الطاقة الشمسية قبل خفض الهدر قد يأتي بنتيجة عكسية.',
          action:
            'خلال ٤٨ ساعة، اكتب خطة منزلية من ٤ خطوات: مراجعة الإضاءة، فحص الأجهزة الحرارية، التحقّق من بطاقة الكفاءة قبل أي شراء جديد، وتقييم الطاقة الشمسية كخطوة أخيرة فقط.',
        },
      ],
    },
  },
  5,
);

export function recoveredBlueprint(init: Initiative, lang: Lang): Plan | undefined {
  if (
    init.id === ENERGY_INITIATIVE_ID &&
    init.sourceExperienceId === ENERGY_EXPERIENCE_ID &&
    Array.isArray(init.components) &&
    init.components.length === 5
  ) {
    return energyEditions[lang];
  }
  return undefined;
}

export function resolveBlueprint(init: Initiative, lang: Lang): ResolvedBlueprint | undefined {
  const fixed = embedded(init, lang);
  if (fixed) return { plan: fixed, origin: 'embedded' };
  const recovered = recoveredBlueprint(init, lang);
  if (recovered) return { plan: recovered, origin: 'recovered' };
  return undefined;
}

export function hasParallelBlueprint(init: Initiative): boolean {
  return !!resolveBlueprint(init, 'ar') && !!resolveBlueprint(init, 'en');
}

function cleanSnippet(value: string | undefined, max: number, fallback: string): string {
  const normalized = (value || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return fallback;
  return normalized.length <= max ? normalized : normalized.slice(0, max - 1).trimEnd() + '…';
}

function makeChoiceDecision(
  component: InitiativeComponent,
  lang: Lang,
  ruleSummary: string,
): { decision: Question; feedback: string[] } | null {
  const choices = Array.isArray(component.choices) ? component.choices : [];
  const optimal = choices.find((c) => c.isOptimal && c.label?.trim());
  const others = choices.filter((c) => !c.isOptimal && c.label?.trim());
  if (!optimal || others.length < 2) return null;
  const items = [others[0], optimal, others[1]];
  const labels = items.map((c) => cleanSnippet(c.label, 380, 'Option'));
  if (new Set(labels.map((x) => x.toLowerCase())).size !== 3) return null;
  const ar = lang === 'ar';
  return {
    decision: {
      prompt: cleanSnippet(
        component.instruction || component.title,
        750,
        ar ? 'اختر القرار الأنسب وفق الخبرة المعتمدة.' : 'Select the best decision grounded in the approved experience.',
      ),
      options: labels,
      correct: 1,
    },
    feedback: items.map((c) =>
      cleanSnippet(
        c.outcome,
        480,
        c.isOptimal
          ? ruleSummary
          : ar
            ? 'راجع هذا الخيار بالعودة إلى القاعدة المعتمدة في المبادرة.'
            : 'Revisit this choice against the approved rule in the initiative.',
      ),
    ),
  };
}

// Generalizable deterministic source-grounded fallback for any domain/initiative
// when no embedded or prepared blueprint exists and Gemini is temporarily unavailable.
// Never invents expert facts or claims; uses only the initiative's own components.
export function synthesizeSourcePlan(init: Initiative, lang: Lang): Plan {
  const ar = lang === 'ar';
  const components = Array.isArray(init.components) && init.components.length > 0 ? init.components : [];
  const count = Math.max(1, components.length);
  const rules = (init.experienceContext || '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
  const targetUnits = Math.min(4, Math.max(3, count));
  const units: Unit[] = [];

  for (let i = 0; i < targetUnits; i++) {
    const sourceIndex = i % count;
    const comp = components[sourceIndex];
    const rawTitle = cleanSnippet(
      comp?.title,
      130,
      ar ? `محور المبادرة ${i + 1}` : `Initiative focus ${i + 1}`,
    );
    const compTitle = i >= count ? `${rawTitle} (${i + 1})` : rawTitle;
    const goal = cleanSnippet(
      comp?.instruction || rules[i] || init.communityNeedAddressed,
      280,
      ar
        ? `طبّق المبدأ العملي الموثّق في «${compTitle}».`
        : `Apply the documented field principle in "${compTitle}".`,
    );
    const body = cleanSnippet(
      comp?.contentBody || rules[i] || init.communityNeedAddressed,
      560,
      goal,
    );
    const scenarioText = cleanSnippet(comp?.scenarioPrompt, 540, '');
    const choiceBased = comp ? makeChoiceDecision(comp, lang, goal) : null;

    const correctPosBefore = i % 3;
    const beforeOptions = ar
      ? [
          `الاعتماد على التخمين السريع دون مراجعة محور «${compTitle}»`,
          `تطبيق القاعدة الموثّقة في «${compTitle}» خطوةً بخطوة قبل اتخاذ القرار`,
          `تجاهل السياق العملي والاكتفاء بحلٍّ عام غير مرتبط بالخبرة`,
        ]
      : [
          `Rely on quick guesswork without checking "${compTitle}"`,
          `Apply the documented guidance in "${compTitle}" step by step before acting`,
          `Skip the practical context and apply a generic assumption`,
        ];
    // Rotate so correctPosBefore holds the right option cleanly
    const rotatedBefore = [0, 1, 2].map((idx) => beforeOptions[(idx - correctPosBefore + 4) % 3]);

    const defaultDecisionOptions = ar
      ? [
          `اتباع التوجيه العملي الموثّق في «${compTitle}» ومراجعة أثره`,
          `تجاوز الخطوات العملية والانتقال مباشرةً لقرار غير مدروس`,
          `تأجيل التطبيق دون تحديد معيار عملي للتحقق`,
        ]
      : [
          `Follow the documented guidance in "${compTitle}" and verify the outcome`,
          `Skip the practical steps and jump straight to an untested decision`,
          `Delay action without setting a concrete verification step`,
        ];
    const correctPosDecision = (i + 1) % 3;
    const rotatedDecision = [0, 1, 2].map((idx) => defaultDecisionOptions[(idx - correctPosDecision + 3) % 3]);

    const correctPosAfter = (i + 2) % 3;
    const afterOptions = ar
      ? [
          `نقل المبدأ نفسه من «${compTitle}» إلى الموقف الجديد والتحقق من النتيجة`,
          `تكرار تصرّف عشوائي دون مراعاة معيار الخبرة`,
          `الاستغناء عن المراجعة العملية بحجة ضيق الوقت`,
        ]
      : [
          `Transfer the same principle from "${compTitle}" to the new situation and verify the result`,
          `Act by trial and error without checking the documented criterion`,
          `Skip verification under time pressure`,
        ];
    const rotatedAfter = [0, 1, 2].map((idx) => afterOptions[(idx - correctPosAfter + 3) % 3]);

    const decision: Question = choiceBased?.decision ?? {
      prompt: cleanSnippet(
        scenarioText ||
          (ar
            ? `في موقف عملي مرتبط بـ«${compTitle}»، ما القرار الأقرب للخبرة المعتمدة؟`
            : `In a practical situation tied to "${compTitle}", which decision follows the approved experience?`),
        750,
        ar ? `اختر القرار الأنسب في «${compTitle}».` : `Choose the best action for "${compTitle}".`,
      ),
      options: rotatedDecision,
      correct: correctPosDecision,
    };

    const feedback =
      choiceBased?.feedback ??
      decision.options.map((_opt, idx) =>
        idx === decision.correct
          ? cleanSnippet(
              ar ? `اختيار متوافق مع الخبرة المعتمدة: ${goal}` : `Aligned with the approved experience: ${goal}`,
              480,
              goal,
            )
          : cleanSnippet(
              ar
                ? `راجع القرار بالعودة إلى قاعدة «${compTitle}» دون تخطّي خطوات التحقق.`
                : `Revisit the principle in "${compTitle}" rather than skipping verification steps.`,
              480,
              goal,
            ),
      );

    const cards = [
      { title: ar ? 'القاعدة المعتمدة' : 'Approved guidance', text: body },
      ...(scenarioText
        ? [{ title: ar ? 'التطبيق العملي' : 'Practical focus', text: scenarioText }]
        : rules[i]
          ? [{ title: ar ? 'من خبرة الميدان' : 'From field experience', text: cleanSnippet(rules[i], 560, body) }]
          : []),
    ];

    units.push({
      id: `u${i + 1}`,
      sourceIndex,
      title: compTitle,
      goal,
      cards: cards.slice(0, 2),
      before: {
        prompt: cleanSnippet(
          ar
            ? `قبل البدء في «${compTitle}»: أي نهج يعكس الخبرة العملية المعتمدة؟`
            : `Before starting "${compTitle}": which approach reflects the approved field guidance?`,
          750,
          compTitle,
        ),
        options: rotatedBefore,
        correct: correctPosBefore,
      },
      decision,
      after: {
        prompt: cleanSnippet(
          ar
            ? `في موقف جديد يتطلّب مهارة «${compTitle}»، كيف تطبّق ما تعلّمته بثبات؟`
            : `In a fresh situation calling for "${compTitle}", how do you apply the skill reliably?`,
          750,
          compTitle,
        ),
        options: rotatedAfter,
        correct: correctPosAfter,
      },
      feedback,
      remedy: cleanSnippet(body, 680, goal),
      action: cleanSnippet(
        ar
          ? `خلال ٤٨ ساعة، طبّق خطوة عملية واحدة من «${compTitle}» وسجّل ما لاحظته.`
          : `Within 48 hours, apply one concrete step from "${compTitle}" and note the result.`,
        480,
        goal,
      ),
    });
  }

  const firstHalf = units.slice(0, 2).map((u) => u.id);
  const secondHalf = units.slice(Math.max(1, units.length - 2)).map((u) => u.id);
  const plan: Plan = {
    title: cleanSnippet(init.title, 220, ar ? 'مبادرة مجتمعية' : 'Community initiative'),
    intro: cleanSnippet(
      init.communityNeedAddressed || init.justification,
      760,
      ar
        ? 'مبادرة مجتمعية مستمدة من خبرة بشرية معتمدة.'
        : 'A community initiative grounded in an approved human experience.',
    ),
    profile: [
      {
        prompt: ar ? 'ما الأولوية الأقرب لك في هذه المبادرة؟' : 'Which focus matters most to you first?',
        options: [
          {
            label: cleanSnippet(units[0].title, 220, ar ? 'الأساسيات الأولى' : 'Core foundations'),
            units: firstHalf,
          },
          {
            label: cleanSnippet(
              units[units.length - 1].title,
              220,
              ar ? 'التطبيق العملي المتقدّم' : 'Practical application',
            ),
            units: secondHalf,
          },
        ],
      },
      {
        prompt: ar ? 'أي محور تريد التركيز عليه أكثر؟' : 'Which area would you like to strengthen most?',
        options: units.map((u) => ({
          label: cleanSnippet(u.title, 220, u.id),
          units: [u.id],
        })),
      },
    ],
    units,
  };

  return validatePlan(plan, count) as Plan;
}
