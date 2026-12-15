import type { Lang } from '../src/types.ts';
import { capstone } from '../src/learn/capstone.ts';
import { blueprint } from './assessor.ts';

// Build an editable review copy using the same four skills as the practice journey.
// The pressure prompts are only served to the team. Loading this never publishes it.
export function capstoneDraft(lang: Lang) {
  const [title, , , , rows] = capstone(lang);
  const ar = lang === 'ar';
  const anchors = ar ? [
    ['لم يحدّد مستفيدًا أو مشكلة', 'سمّى المستفيد أو المشكلة عمومًا', 'حدّد من يواجه المشكلة ووصف أثرها في مهمة فعلية'],
    ['لم يتناول قيدًا', 'ذكر قيدًا دون التحقّق منه', 'حدّد قيدًا وطريقة للتحقّق منه أو بديلًا يحافظ على الاختبار'],
    ['لم يصف تجربة', 'اقترح حلًا دون مهمة قابلة للتجربة', 'وصف نسخة محدودة ومهمة واحدة ينفّذها المستفيد ضمن المهلة'],
    ['لم يحدّد دليلًا', 'اقترح مؤشرًا دون قرار', 'حدّد مقارنة أو ملاحظة قابلة للتحقّق وربطها بقرار الاستمرار أو التعديل'],
  ] : [
    ['No user or problem', 'A user or a broad problem', 'A specific user and an effect on a real task'],
    ['No constraint', 'A constraint without a check', 'A constraint with a check or a fallback that preserves the test'],
    ['No trial', 'A proposed solution without a testable task', 'A limited prototype and one user task within the deadline'],
    ['No evidence proposed', 'A measure without a decision', 'A verifiable comparison or observation tied to a decision to proceed or revise'],
  ];
  const cases = ar ? [
    ['تفقد ورشة صيانة طلبات بين تبديل المناوبات. لديك يومان، وفنّي واحد متاح، ولا يسمح لك باستخدام بيانات العملاء.', 'كيف تتصرّف إذا لم يتفرغ الفني إلا لعشر دقائق؟'],
    ['يعيد طلبة المختبر أدواتهم إلى أدراج خاطئة. لديك يومان، ومشرف واحد متاح، ولا يسمح لك بتغيير ترتيب الأدراج.', 'كيف تتصرّف إذا لم يتفرغ المشرف إلا لعشر دقائق؟'],
  ] : [
    ['A repair shop loses job requests at shift changes. You have two days, one available technician and no access to customer data.', 'What changes if the technician can spare only ten minutes?'],
    ['Students return lab tools to the wrong drawers. You have two days, one available supervisor and cannot rearrange the drawers.', 'What changes if the supervisor can spare only ten minutes?'],
  ];
  const question = ar
    ? ' لمن تصمّم، وما المشكلة؟ ماذا ستجرّب ضمن القيود، وكيف ستقرّر الخطوة التالية؟'
    : ' Who is affected and how? What will you try within those limits, and how will you decide what comes next?';
  return blueprint({
    title,
    source: ar
      ? 'اربط مشروع التخرّج بحاجة يصفها مستفيد. تحقّق من الموارد، ثم اختبر أصغر نسخة مفيدة قبل إضافة مزايا أخرى.'
      : 'Start with a need a user can describe. Check resources and test the smallest useful version before adding features.',
    exception: ar
      ? 'إذا كان الهدف بحثيًا، قد تكون النتيجة المطلوبة اختبار فرضية جديدة. اتفق مع المشرف على نوع الدليل المناسب.'
      : 'A research project may aim to test a novel hypothesis. Agree on appropriate evidence with the supervisor.',
    example: rows[2][2],
    mistake: ar
      ? 'تغيير الفكرة كلما ظهرت تقنية أحدث حتى يقترب موعد التسليم دون تجربة واحدة.'
      : 'Switching ideas whenever a newer technology appears until the deadline arrives without a single test.',
    criteria: rows.map(([name], i) => {
      const [zero, one, two] = anchors[i];
      return { name, zero, one, two };
    }),
    scenarios: cases.map(([context, pressure]) => ({ task: context + question, pressure })),
  });
}
