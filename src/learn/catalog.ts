import { capstone } from './capstone';
import type { Lang } from '../types';
import type { Plan, Question, Unit } from './model';
import { validatePlan } from '../utils/adaptiveEngine.js';

// Practice packs use parallel choices and identical keys in both languages.
// Each row is one criterion, its worked example, action and three independent situations.
type Row = [string, string, string, string, string, string, string];
function pack(
  lang: Lang,
  title: string,
  intro: string,
  goals: string[],
  barriers: string[],
  rows: Row[],
): Plan {
  const ar = lang === 'ar';
  const question = (line: string): Question => {
    const [answer, prompt, ...options] = line.split('|');
    return { prompt, options, correct: Number(answer) };
  };
  const units = rows.map(([name, rule, example, action, a, b, c], i): Unit => {
    const decision = question(b);
    return {
      id: 'u' + i,
      sourceIndex: i,
      title: name,
      goal: rule,
      action,
      cards: [{ title: ar ? 'مثال عملي' : 'Worked example', text: example }],
      before: question(a),
      decision,
      after: question(c),
      remedy: example,
      feedback: decision.options.map((v, n) =>
        n === decision.correct
          ? rule
          : (ar ? 'راجع اختيارك «' + v + '». ' : 'Reconsider “' + v + '”. ') + rule,
      ),
    };
  });
  return validatePlan(
    {
      title,
      intro,
      units,
      profile: [
        {
          prompt: ar ? 'ما هدفك الأقرب؟' : 'What is your immediate goal?',
          options: goals.map((label, i) => ({ label, units: i === 0 ? ['u0', 'u1'] : ['u2', 'u3'] })),
        },
        {
          prompt: ar ? 'أين تجد الصعوبة الأكبر؟' : 'Where do you get stuck?',
          options: barriers.map((label, i) => ({ label, units: ['u' + i] })),
        },
      ],
    },
    4,
  ) as Plan;
}
export const ids = ['interview', 'cv', 'outreach', 'capstone'];
export function catalog(lang: Lang) {
  const ar = lang === 'ar';
  return [
    ar
      ? pack(
          lang,
          'الاستعداد لمقابلة العمل',
          'تدرّب على أسئلة المقابلات وصُغ إجابة من تجربتك.',
          ['أستعد لمقابلتي الأولى', 'أستعد لأسئلة عن مواقف سابقة'],
          ['التعريف بنفسي', 'إثبات مهارتي', 'شرح دوري في الفريق', 'الحديث عن خطأ'],
          [
            [
              'تقديم نفسك',
              'اربط تخصصك بمثال واحد يهم من يقابلك.',
              'أدرس التسويق. حلّلت تفاعل زملائي مع إعلان النادي وعدّلت رسالته، وأريد تطبيق ذلك في حملاتكم.',
              'اكتب تعريفًا بنفسك وجرّب قوله خلال نصف دقيقة.',
              '1|في مقابلة تدريب تصميم، كيف تبدأ؟|أعدّد جميع مساقاتي|أصف ملصقًا صممته وسبب اختياري للتصميم|أذكر اسمي فقط',
              '2|تقدّم نفسك لفريق بيانات. ما الأهم؟|هواياتي منذ الطفولة|أسماء البرامج التي أعرفها فقط|مشروع حلّلت فيه بيانات حضور الطلبة',
              '0|لديك نصف دقيقة مع فريق ترجمة. ماذا تختار؟|مثالًا على تكييف ترجمة لجمهور محدد|سرد سيرتي كاملة|وصف حماسي دون مثال',
            ],
            [
              'إثبات المهارة',
              'قدّم دليلًا يمكن ملاحظته على المهارة المطلوبة.',
              'في أسبوع الامتحانات قسمت المهام حسب موعدها وسلّمت المشروع قبل الإغلاق.',
              'اختر مهارة من الإعلان واربطها بدليل من الجامعة.',
              '0|كيف تُظهر التنظيم؟|أصف جدولًا أعددته وكيف ساعدنا|أقول إنني منظّم|أذكر أسماء زملائي',
              '1|كيف تثبت أنك تتعلّم بسرعة؟|أقول إنني سريع|أشرح ما تعلمته وطبّقته في أول أسبوع|أذكر اسم الدورة فقط',
              '2|أي إجابة تدعم قدرتك على التواصل؟|أحب الناس|لدي أصدقاء كثيرون|بسّطت التعليمات للمتطوعين فأكملوا التسجيل',
            ],
            [
              'تمييز مساهمتك',
              'اذكر الهدف المشترك، ثم ما فعلته أنت وما تغيّر بسببه.',
              'أعددنا معرضًا. رتبتُ أنا مواعيد المتحدثين فتجنّبنا تداخل الجلسات.',
              'اكتب موقفًا جماعيًا وحدّد فعلًا نفّذته بنفسك.',
              '2|سُئلت عن دورك في نشاط. كيف تجيب؟|فزنا كفريق|أنسب كل العمل لنفسي|أذكر مسؤوليتي ونتيجتها',
              '0|عملتم على تطبيق. ما الإجابة الأدق؟|اختبرت التسجيل واكتشفت خللًا أصلحه زميلي|أنجزنا كل شيء معًا|التطبيق ناجح جدًا',
              '1|كيف تعرض مساهمتك في بحث جماعي؟|أذكر عنوان البحث|أوضح كيف راجعت الاستبيان وما صححته|أذكر علامة الفريق فقط',
            ],
            [
              'التعلّم من الخطأ',
              'تحمّل مسؤوليتك واشرح كيف منعت تكرار الخطأ.',
              'تأخرت في تسليم التصميم. أضفت مراجعة مبكرة، واكتشفت النواقص قبل التسليم التالي.',
              'حضّر مثالًا صادقًا عن خطأ وإجراء غيّرته.',
              '1|كيف ترد على سؤال عن إخفاق؟|أنفي أي أخطاء|أذكر خطأ محددًا وكيف عالجته|أحمّل الفريق المسؤولية',
              '2|أرسلت نسخة قديمة من تقرير. ماذا تشرح؟|أن الخطأ طبيعي|أن أحدًا لم يلاحظ|كيف صححتها وأضفت ترقيمًا للنسخ',
              '0|نسيت موعد اجتماع. ما الذي يدل على التعلم؟|اعتذرت واعتمدت تذكيرًا للمواعيد التالية|كنت مشغولًا جدًا|لم يذكّرني زميلي',
            ],
          ],
        )
      : pack(
          lang,
          'Job interview preparation',
          'Practise interview questions and craft an answer from your own experience.',
          ['Prepare for my first interview', 'Handle behavioural questions'],
          ['Introducing myself', 'Proving a skill', 'Explaining my role', 'Discussing a mistake'],
          [
            [
              'Introduce yourself',
              'Connect your field to one relevant example.',
              'I study marketing. I analysed responses to our club poster, refined the message and want to apply that here.',
              'Draft and rehearse a 30-second introduction.',
              '1|How would you open a design interview?|List every course|Describe a poster you designed and why|Give only your name',
              '2|Which detail matters to a data team?|Childhood hobbies|A list of tools|How I analysed attendance data',
              '0|You have 30 seconds with a translation team. What fits?|An example adapted for one audience|My entire CV|Enthusiasm without an example',
            ],
            [
              'Prove a skill',
              'Give observable evidence of the skill required.',
              'During exams I ordered tasks by deadline and submitted the project before the cutoff.',
              'Link one advertised skill to a university example.',
              '0|How do you show organisation?|Describe a schedule I made and how it helped|Say I am organised|Name my colleagues',
              '1|How do you show you learn quickly?|Say I am fast|Show what I learned and used in week one|Name a course',
              '2|Which answer shows communication?|I like people|I have many friends|I simplified instructions so volunteers completed registration',
            ],
            [
              'Show your contribution',
              'Describe the shared goal, your own action and what changed.',
              'We held an exhibition. I scheduled the speakers so sessions did not overlap.',
              'Write one team story and identify your personal action.',
              '2|How do you explain your role?|We won|Claim all the work|Name my responsibility and its effect',
              '0|Which answer explains your role on an app?|I tested sign-up and found a bug my teammate fixed|We did it together|It is a great app',
              '1|How do you explain your part in a study?|Name the study|Explain how I reviewed the survey and what I fixed|Give only the grade',
            ],
            [
              'Learn from mistakes',
              'Own the error and explain how you prevent a repeat.',
              'I delivered a design late. An earlier review helped me spot missing work before the next deadline.',
              'Prepare a truthful example of an error and a changed habit.',
              '1|How do you discuss failure?|Deny mistakes|Describe one error and my response|Blame the team',
              '2|You sent an outdated report. What matters?|Everyone makes mistakes|Nobody noticed|How I corrected it and added version numbers',
              '0|You missed a meeting. Which response shows learning?|I apologised and set calendar reminders|I was busy|My teammate forgot to remind me',
            ],
          ],
        ),
    ar
      ? pack(
          lang,
          'بناء سيرة ذاتية مؤثّرة',
          'حوّل مشاريعك وتطوّعك إلى إنجازات واضحة تناسب الفرصة.',
          ['أكتب سيرتي لأول مرة', 'أخصّص سيرتي لإعلان محدد'],
          ['اختيار الخبرة', 'صياغة الإنجاز', 'مطابقة الإعلان', 'مراجعة النسخة الأخيرة'],
          [
            [
              'خبرة من الجامعة',
              'اختر موقفًا استخدمت فيه المهارة المطلوبة حتى لو لم يكن وظيفة.',
              'لدور في التنظيم، أدرج تنسيق التسجيل في يوم التوظيف الجامعي.',
              'اختر مشروعًا أو نشاطًا يعكس مهارة مطلوبة.',
              '2|ما الذي تضيفه لأول سيرة دون عمل سابق؟|قسم خبرة فارغ|وظيفة افتراضية|مشروع له صلة بالدور',
              '0|تتقدم لتدريب كتابة، ماذا تُبرز؟|مقالًا نشرته في مجلة الجامعة|قائمة الهوايات|كل مساق درسته',
              '1|تتقدم لتنظيم فعاليات. ما الأقرب؟|صورة من حفل|تنسيق دخول الزوار في معرض|اسم تخصصك فقط',
            ],
            [
              'صياغة الإنجاز',
              'ابدأ بفعل، ثم اذكر ما أنجزته والنتيجة التي يمكنك إثباتها.',
              'صمّمت نموذجًا موحدًا جمع طلبات المشاركين في ملف واحد.',
              'حوّل مسؤولية واحدة إلى سطر يبدأ بفعل.',
              '1|أي عبارة أوضح؟|عملت في النادي|نظّمت سجل الحضور لتسهيل متابعة الغياب|كنت مجتهدًا',
              '2|لا تملك قياسات دقيقة. ماذا تكتب؟|أخترع نسبة تحسّن|أحذف كل نتائجي|أصف تغييرًا موثّقًا دون أرقام',
              '0|أي سطر يصف إنجاز مترجم؟|ترجمت دليل التسجيل ليستعمله الطلبة الدوليون|الترجمة من اهتماماتي|مسؤول عن مهام مختلفة',
            ],
            [
              'ربط السيرة بالإعلان',
              'قدّم الدليل الأقرب لمتطلبات الدور واستخدم مصطلحات صادقة.',
              'إذا طُلب تحليل بيانات، ابدأ بمشروع نظّفت فيه جدولًا وفسّرت نتائجه.',
              'ضع خبرتك الأكثر صلة في مقدمة القسم.',
              '0|قبل تخصيص السيرة، ماذا تفعل؟|أحدد مهارتين مطلوبتين وأدلتي عليهما|أغيّر الألوان|أنسخ الإعلان',
              '1|الإعلان يطلب أداة لم تستخدمها. ما العمل؟|أدّعي إتقانها|أصف أداة مشابهة استخدمتها بصدق|أكتب كل الكلمات المفتاحية',
              '2|إعلان يركز على خدمة الزبائن، ماذا تقدّم؟|مشروعًا غير مرتبط|قائمة المساقات|تجربة الرد على استفسارات الزوار',
            ],
            [
              'تدقيق النسخة',
              'اختبر إمكانية قراءة الملف وفتح روابطه وتأكد من تعليمات التقديم.',
              'افتح الملف من هاتفك وتحقق من ظهور النص وصلاحيات رابط أعمالك.',
              'افتح نسختك النهائية واختبر الروابط دون تسجيل الدخول.',
              '2|قبل الإرسال ماذا تفحص؟|لون الأيقونات|عدد الصور|بيانات التواصل والصيغة المطلوبة',
              '0|رابط أعمالك يفتح عندك فقط. ماذا تفعل؟|أضبط عرض الأعمال المقصودة وأجرّبه كزائر|أرسله كما هو|أمنح الجميع حق التعديل',
              '1|الجهة طلبت ملفًا نصيًا قابلًا للبحث. ماذا ترسل؟|صورة للسيرة|ملفًا بالصيغة المطلوبة اختبرت تحديد نصّه|رابطًا مغلقًا',
            ],
          ],
        )
      : pack(
          lang,
          'Build a stronger CV',
          'Turn projects and volunteering into relevant, credible achievements.',
          ['Write my first CV', 'Tailor my CV to a vacancy'],
          ['Choosing experience', 'Writing achievements', 'Matching the role', 'Final checks'],
          [
            [
              'Campus experience',
              'Pick an activity where you used the skill, even without paid work.',
              'For coordination roles, include managing sign-ups at a career fair.',
              'Choose a project that shows a required skill.',
              '2|What belongs on a first CV?|An empty work section|An invented job|A relevant project',
              '0|For a writing placement, what stands out?|A campus magazine article I wrote|Hobbies|Every course I took',
              '1|What fits event coordination?|A party photo|Managing visitor entry at a fair|Only my major',
            ],
            [
              'Write an achievement',
              'Start with a verb, name your output and include a verifiable result.',
              'Designed a unified form that collected registrations in one file.',
              'Rewrite one duty as an action-led bullet.',
              '1|Which line is clearest?|Worked at the club|Organised attendance records to track absences|Worked hard',
              '2|You have no exact metrics. What works?|Estimate a large gain|Remove all outcomes|Describe a documented change without numbers',
              '0|Which line describes a translation achievement?|Translated the enrolment guide for international students|Interested in translation|Various duties',
            ],
            [
              'Match the vacancy',
              'Lead with evidence for the role and use truthful terminology.',
              'For analysis roles, highlight how you cleaned and interpreted a dataset.',
              'Move the most relevant example to the top of its section.',
              '0|How do you start tailoring?|Identify two required skills and evidence|Change colours|Copy the advert',
              '1|The ad asks for an unfamiliar tool. What now?|Claim proficiency|Describe a similar tool I used|Paste all keywords',
              '2|A customer service role prioritises which evidence?|An unrelated project|A course list|Answering visitors’ enquiries',
            ],
            [
              'Check the file',
              'Test readability, links and submission instructions.',
              'Open your file on a phone and test portfolio permissions.',
              'Test your final file and links while signed out.',
              '2|Before sending, check what?|Icon colours|Number of photos|Contact details and requested format',
              '0|Only you can open your portfolio. What now?|Set appropriate viewer permissions and test as a visitor|Send anyway|Give everyone edit access',
              '1|An employer requests searchable text. What works?|A screenshot|A file in the requested format with selectable text|A locked link',
            ],
          ],
        ),
    ar
      ? pack(
          lang,
          'التواصل لطلب تدريب',
          'اكتب رسالة مهنية لجهة تهمك وحدّد خطوتك التالية.',
          ['أتواصل مع جهة لأول مرة', 'أتابع طلبًا سابقًا'],
          ['اختيار الجهة', 'بدء الرسالة', 'توضيح طلبي', 'المتابعة بأدب'],
          [
            [
              'اختيار جهة مناسبة',
              'ابدأ بهدف تعلّم وابحث عن فريق يعمل في هذا المجال وقناة تواصل معلنة.',
              'لتعلّم تجربة المستخدم، اختر فريقًا يعرض دراسات استخدام وتحقق من صفحة التدريب.',
              'حدّد جهة واحدة وقناة التقديم التي تعلنها.',
              '1|كيف تختار جهة تدريب؟|بالشهرة وحدها|بتوافق نشاطها مع هدفك|بالقرب فقط',
              '0|للجهة نموذج مخصص للتدريب. ماذا تفعل؟|أتبع تعليماته|أراسل كل الموظفين|أكتب تعليقًا عامًا',
              '2|تريد تعلّم التسويق الرقمي. ما الخطوة الأولى؟|أرسل للجميع|أطلب أي وظيفة|أبحث عن فريق يدير حملات وأراجع طريقة التقديم',
            ],
            [
              'افتتاح محدّد',
              'اذكر من أنت وسبب اختيارك لهذه الجهة تحديدًا.',
              'أنا طالبة طاقة، لفتني مشروعكم في المدارس وأرغب في تعلّم قياس الاستهلاك.',
              'اكتب افتتاحية تربط مشروعًا للجهة باهتمامك.',
              '0|أي عنوان أوضح؟|استفسار عن تدريب صيفي في الترجمة|مهم جدًا|مرحبًا',
              '2|ما المقدمة الأكثر صلة؟|أنتم الأفضل|أريد فرصة|أدرس التصميم وأعجبني عملكم في إتاحة المواقع',
              '1|تراسل مختبرًا جامعيًا. كيف تبدأ؟|أرسل السيرة وحدها|أربط مشروع تخرجي بموضوع بحث منشور لديهم|أستعمل نصًا عامًا',
            ],
            [
              'طلب يسهل الرد عليه',
              'اطلب خطوة واحدة محددة تمنح المتلقي طريقة واضحة للرد.',
              'هل يمكنكم إرشادي إلى موعد فتح باب التدريب الصيفي؟',
              'اختم رسالتك بسؤال واحد قابل للإجابة.',
              '2|كيف تختم أول رسالة؟|أتمنى مساعدتكم بكل شيء|أطلب وظيفة وتوصية وتدريبًا|أستفسر عن رابط التقديم',
              '1|تحتاج رأي خريج، ماذا تطلب؟|راجع كل ملفاتي|هل يمكن أن تعلق على افتتاحية سيرتي؟|أريد نصائح عامة',
              '0|تريد معرفة الشروط. ما الطلب الأدق؟|هل تقبلون طلبة السنة الثالثة؟|ساعدوني|أرجو الرد فورًا',
            ],
            [
              'متابعة محترمة',
              'احترم الموعد المعلن وأشر إلى الطلب السابق دون ضغط.',
              'قدّمت طلبي يوم الأحد. بعد انتهاء فترة الرد المعلنة أود الاستفسار عن الخطوة التالية.',
              'حدّد موعد متابعة مناسبًا وسجّله في تقويمك.',
              '1|الموعد المعلن للرد غدًا. ماذا تفعل؟|أكرر الإرسال اليوم|أنتظر انقضاء المهلة|أتواصل مع حسابات شخصية',
              '2|انتهت المهلة. ماذا تكتب؟|لماذا تتجاهلونني؟|أرسل الطلب مرات عديدة|أذكر تاريخ الطلب وأسأل عن المستجدات',
              '0|وصل اعتذار عن القبول. كيف ترد؟|أشكرهم وأسأل عن دورة لاحقة إن أمكن|أصر على تغيير القرار|أرسل الطلب نفسه فورًا',
            ],
          ],
        )
      : pack(
          lang,
          'Reach out for an internship',
          'Write a professional message to a team you care about and plan your next step.',
          ['Make first contact', 'Follow up on an application'],
          ['Choosing a team', 'Opening the message', 'Making a clear request', 'Following up politely'],
          [
            [
              'Choose a team',
              'Match a learning goal to a team and check its stated contact channel.',
              'To learn UX, look for usability case studies and check the internship page.',
              'Identify one organisation and its application channel.',
              '1|How do you choose a host?|Reputation alone|Alignment with my learning goal|Distance alone',
              '0|There is a dedicated training form. What next?|Follow its instructions|Message every employee|Post a public comment',
              '2|You want to learn digital marketing. Where do you start?|Email everyone|Ask for any job|Find a campaign team and check its application process',
            ],
            [
              'A specific opening',
              'Introduce yourself and explain why this organisation caught your attention.',
              'I study energy. Your school project caught my eye and I want to learn how you measure usage.',
              'Connect one published project to your interest.',
              '0|Which subject line is clear?|Summer translation internship enquiry|Very urgent|Hello',
              '2|Which opener is most relevant?|You are the best|I need a chance|I study design and noticed your accessibility work',
              '1|How do you write to a university lab?|Send only my CV|Connect my project to a paper they published|Use a generic message',
            ],
            [
              'Make one clear request',
              'Ask for one specific next step that is easy to answer.',
              'Could you tell me when summer internship applications open?',
              'End your message with one answerable question.',
              '2|How do you close a first email?|Ask for help with everything|Ask for a job, referral and internship|Ask for the application link',
              '1|You want alumni feedback. What do you ask?|Review all my files|Could you comment on my CV opening?|Give general advice',
              '0|Which question clarifies eligibility?|Do you accept third-year students?|Help me|Reply immediately',
            ],
            [
              'Polite follow-up',
              'Respect the response window and reference your request without pressure.',
              'I applied on Sunday. Now that the review window has passed, may I ask about next steps?',
              'Add an appropriate follow-up date to your calendar.',
              '1|The reply window ends tomorrow. What now?|Send again today|Wait for the window to close|Use personal accounts',
              '2|The window has ended. What do you write?|Why ignore me?|Send repeated copies|Reference my application date and ask for an update',
              '0|How would you reply to a rejection?|Thank them and ask about a later intake if appropriate|Insist on reversing it|Resubmit immediately',
            ],
          ],
        ),
    pack(lang, ...capstone(lang)),
  ];
}
