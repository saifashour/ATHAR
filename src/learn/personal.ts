import type { Lang } from '../types';
import type { Plan, Progress, Question, Unit } from './model';

export type InterviewRequest = {
  mode?: 'learning';
  id: string;
  lang: Lang;
  testMode: boolean;
  sample: boolean;
  pace: Progress['pace'];
  picks: number[];
  answers: number[];
  edition: string;
  simple?: boolean;
  situation: string;
  followUp?: { question: string; reply: string };
};
export type Probe = { question: string; suggestions: string[] };
export type Activity = {
  id: string;
  reason: string;
  example: string;
  task: string;
  decision: Question;
  feedback: string[];
  remedy: string;
  action: string;
};
export type PersonalPlan = {
  lang: Lang;
  title: string;
  brief: string;
  output: string;
  scaffold: string;
  activities: Activity[];
};
export type PersonalResponse = { probe: Probe } | { program: PersonalPlan };

// Detect a regenerated or stale assessment before mapping the learner's option indices.
// This is a consistency check, never an authorization token.
export function edition(plan: Plan) {
  const shape = JSON.stringify([
    plan.title,
    plan.profile.map((q) => [q.prompt, q.options.map((o) => [o.label, o.units])]),
    plan.units.map((u) => [
      u.id,
      u.sourceIndex,
      u.title,
      u.goal,
      u.before.prompt,
      u.before.options,
      u.before.correct,
      u.after.prompt,
      u.after.options,
      u.after.correct,
    ]),
  ]);
  let hash = 2166136261;
  for (let i = 0; i < shape.length; i++) hash = Math.imul(hash ^ shape.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16);
}

export function scrub(value: string) {
  return value.trim().replace(/https?:\/\/\S+|www\.\S+|\S+@\S+|(?:\+?[0-9٠-٩][\s().-]*){7,}/gi, '[…]');
}

export function practiceUnit(base: Unit, program?: PersonalPlan): Unit {
  const activity = program?.activities.find((a) => a.id === base.id);
  if (!activity) return base;
  return {
    ...base,
    cards: [
      {
        title: program?.lang === 'ar' ? 'مثال من سياقك' : 'An example in your context',
        text: activity.example,
      },
    ],
    decision: activity.decision,
    feedback: activity.feedback,
    remedy: activity.remedy,
    action: activity.action,
  };
}

// Keep network, permission, usage and validation issues distinct. These messages
// describe the fallback truthfully and never include raw provider diagnostics.
export function localNotice(code: string, lang: Lang): string {
  const messages: Record<string, [string, string]> = {
    provider_key: [
      'تعذّر استخدام مفتاح Gemini. يحتاج الفريق إلى مراجعة إعداد الخدمة.',
      'Gemini could not use the configured key. The team needs to check the service settings.',
    ],
    provider_denied: [
      'رفضت خدمة Gemini طلب الوصول. يمكن للفريق مراجعة صلاحيات المشروع.',
      'Gemini denied access. The team can review project permissions.',
    ],
    provider_quota: ['بلغت خدمة Gemini حدّ الاستخدام المتاح حاليًا.', 'Gemini reached a usage limit.'],
    provider_model: [
      'نموذج Gemini المحدّد غير متاح لهذا المشروع.',
      'This Gemini model is unavailable for the project.',
    ],
    provider_request: [
      'تعذّر على Gemini معالجة طلب التخصيص.',
      'Gemini could not process the personalisation request.',
    ],
    provider_busy: ['خدمة Gemini مشغولة مؤقتًا.', 'Gemini is temporarily busy.'],
    provider_timeout: ['تأخّر رد Gemini عن الوقت المتاح.', 'Gemini took too long to respond.'],
    provider_network: ['تعذّر اتصال الخادم بخدمة Gemini.', 'The server could not reach Gemini.'],
    busy: ['وصلت المنصة إلى حدّ الطلبات مؤقتًا.', 'The platform is temporarily busy.'],
    invalid_generation: [
      'لم يجتز التدريب المولّد فحص الجودة.',
      'The generated practice did not pass validation.',
    ],
    edition_changed: [
      'تغيّرت نسخة التقييم. يمكنك إتمام نسختك الحالية.',
      'The assessment has changed. You can finish this version.',
    ],
    unavailable: ['تعذّر التوليد بالذكاء الاصطناعي حاليًا.', 'AI generation is currently unavailable.'],
  };
  return (Object.hasOwn(messages, code) ? messages[code] : messages.unavailable)[lang === 'ar' ? 0 : 1];
}
