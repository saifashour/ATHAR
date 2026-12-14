import type { Lang } from '../types';
export type Criterion = { name: string; zero: string; one: string; two: string };
export type Blueprint = {
  title: string;
  source: string;
  exception: string;
  example: string;
  mistake: string;
  criteria: Criterion[];
  scenarios: { task: string; pressure: string }[];
};
export type Listing = {
  id: string;
  title: string;
  lang: Lang;
  sourceId?: string;
  version: string;
  learning?: boolean;
};
export type Mark = {
  criterionId: number;
  score: number | null;
  quote: string;
  reason: string;
  missing: string;
  needsReview: boolean;
};
export type Assessment = { marks: Mark[]; total: number | null };
export type Lesson = { example: string; task: string; why: string; action: string; template: string };
export type Stage =
  'baseline' | 'probe' | 'lesson' | 'feedback' | 'challenge' | 'clarify' | 'result' | 'pending';
export interface Screen {
  continuation?: string;
  sid: string;
  seq: number;
  stage: Stage;
  title: string;
  prompt: string;
  lang: Lang;
  version: string;
  sample: boolean;
  before?: Assessment;
  after?: Assessment;
  criteria?: Criterion[];
  focus?: number[];
  source?: string;
  exception?: string;
  lesson?: Lesson;
  feedback?: string;
  practice?: string;
  difference?: number;
  returnKey?: string;
  due?: number;
  recorded?: boolean;
  first?: string;
  last?: string;
}
export type Row = {
  id: string;
  program: string;
  created: number;
  finished?: number;
  before?: number;
  after?: number;
  gaps?: string[];
  reply?: 'yes' | 'no';
  proof?: string;
  review?: string;
  appeal?: string;
};
export const delay = 48 * 3600 * 1000;
export function summarise(rows: Row[], now: number) {
  const unique = [...new Map(rows.map((r) => [r.id, r])).values()];
  const paired = unique.filter((r) => r.finished && r.before != null && r.after != null);
  const eligible = paired.filter((r) => r.finished! + delay <= now);
  const gaps = new Map<string, number>();
  const deltas = paired.map((r) => {
    for (const g of r.gaps ?? []) gaps.set(g, (gaps.get(g) ?? 0) + 1);
    return r.after! - r.before!;
  });
  return {
    sessions: unique.length,
    pairs: paired.length,
    missing: unique.length - paired.length,
    up: deltas.filter((d) => d > 0).length,
    same: deltas.filter((d) => d === 0).length,
    down: deltas.filter((d) => d < 0).length,
    mean: deltas.length ? Number((deltas.reduce((a, b) => a + b, 0) / deltas.length).toFixed(2)) : null,
    eligible: eligible.length,
    responded: eligible.filter((r) => r.reply).length,
    yes: eligible.filter((r) => r.reply === 'yes').length,
    attached: eligible.filter((r) => r.proof).length,
    reviewed: eligible.filter((r) => r.review).length,
    supported: eligible.filter((r) => r.review === 'supports').length,
    top: [...gaps.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5),
  };
}
export type Stats = ReturnType<typeof summarise>;
export const demo = 'first-internship';
export function internship(lang: Lang): Blueprint {
  const ar = lang === 'ar';
  const criteria = (
    ar
      ? [
          ['تحديد المشكلة', 'لم تذكر مشكلة', 'وصفت المشكلة بشكل عام', 'حدّدت المشكلة وقيدًا مؤثرًا'],
          ['مساهمتك الشخصية', 'وصفت عمل الفريق فقط', 'سمّيت دورك بشكل عام', 'حدّدت ما فعلته أنت وكيف نفّذته'],
          [
            'سبب القرار',
            'ذكرت الفعل من دون تفسير',
            'قدّمت سببًا عامًا',
            'ربطت قرارك بقيد أو قارنت بين بديلين',
          ],
          ['دليل النتيجة', 'لم تذكر النتيجة', 'ذكرت تحسّنًا عامًا', 'وصفت نتيجة ملموسة وكيف تحقّقت منها'],
        ]
      : [
          [
            'Problem',
            'No problem described',
            'General problem',
            'A precise problem and a meaningful constraint',
          ],
          [
            'Your contribution',
            'Team actions only',
            'A general personal role',
            'A specific personal action and how it was done',
          ],
          [
            'Reasoning',
            'Action without a reason',
            'A broad reason',
            'A choice connected to a constraint or a trade-off',
          ],
          ['Evidence', 'No outcome', 'General improvement', 'An observable result and how it was checked'],
        ]
  ).map(([name, zero, one, two]) => ({ name, zero, one, two }));
  const scenes = ar
    ? [
        'في مقابلة تدريب، احكِ عن مشكلة واجهت فريقك أثناء مشروع بوقت محدود.',
        'في مقابلة تدريب، احكِ عن عائق واجه فريقك أثناء نشاط بموارد محدودة.',
      ]
    : [
        'In an internship interview, describe a problem your team faced on a project with limited time.',
        'In an internship interview, describe a setback your team faced during an activity with limited resources.',
      ];
  return {
    title: ar ? 'مقابلة التدريب الأولى' : 'Your first internship interview',
    source: ar
      ? 'اربط قرارًا اتخذته بنفسك بأثر استطعت التحقّق منه.'
      : 'Connect a decision you made to a result you could check.',
    exception: ar
      ? 'إذا لم يتوفر رقم، اذكر ملاحظة يمكن التحقق منها.'
      : 'If there is no metric, give an observation someone could verify.',
    example: ar
      ? 'قارنتُ قائمة التسجيل مع الحضور، ثم راجعت الأسماء المكررة مع المنظّم.'
      : 'I compared sign-ups against attendance and checked duplicate names with the organiser.',
    mistake: ar
      ? 'نسبة كل خطوة إلى الفريق دون توضيح دورك.'
      : 'Crediting the team without describing your own role.',
    criteria,
    scenarios: scenes.map((s, i) => ({
      task:
        s +
        (ar
          ? ' ما دورك، ولماذا تصرّفت بهذه الطريقة، وكيف تحقّقت من النتيجة؟'
          : ' What did you do, why, and how did you check the outcome?'),
      pressure: ar
        ? i
          ? 'كيف تصف ما جرى لو طُلب منك دليل واحد؟'
          : 'أيّ جزء من قصتك يمكنك تأكيده بمثال محدد؟'
        : i
          ? 'What one piece of evidence would you offer?'
          : 'Which part could you support with a concrete example?',
    })),
  };
}
