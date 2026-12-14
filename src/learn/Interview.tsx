import { useEffect, useRef, useState } from 'react';
import { Sparkles, LoaderCircle, ShieldCheck } from 'lucide-react';
import type { Lang } from '../types';
import type { Plan, Progress } from './model';
import { edition, scrub, type PersonalPlan, type InterviewRequest } from './personal';
import { atharApi } from '../services/api';
import { Dictate, Listen } from './Access';

type Props = {
  id: string;
  plan: Plan;
  progress: Progress;
  lang: Lang;
  sample: boolean;
  testMode: boolean;
  token: string | null;
  finish: (program?: PersonalPlan) => void;
};
export function Interview({ id, plan, progress, lang, sample, testMode, token, finish }: Props) {
  const t = (a: string, b: string) => (lang === 'ar' ? a : b);
  const [situation, describe] = useState(''),
    [busy, wait] = useState(false),
    [error, report] = useState('');
  const active = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const primary = plan.units.find((u) => u.id === progress.ids[0]);
  const limit = 500;
  const hint = sample
    ? {
        interview: t(
          'عندي مقابلة تدريب في تصميم المواقع. خبرتي كلها من مشاريع الجامعة.',
          'I have a web design interview. My experience is all from university projects.',
        ),
        cv: t(
          'أريد إبراز تجربتي في تنظيم الأنشطة لوظيفة تنسيق فعاليات.',
          'I want to use my club experience to apply for an events role.',
        ),
        outreach: t(
          'أريد التواصل مع شركة محلية للتدريب في التسويق ولا أعرف أحدًا فيها.',
          'I want a marketing placement at a local company where I know nobody.',
        ),
      }[id]
    : undefined;
  useEffect(() => {
    heading.current?.focus();
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, []);
  async function send() {
    if (active.current) return;
    const body: InterviewRequest = {
      id,
      lang,
      sample,
      testMode,
      edition: edition(plan),
      pace: progress.pace,
      picks: progress.picks,
      simple: document.documentElement.classList.contains('a-simple'),
      answers: plan.units.map((u) => progress.before[u.id]),
      mode: 'learning',
      situation: scrub(situation) || scrub(plan.title).slice(0, limit),
    };
    const controller = new AbortController();
    active.current = controller;
    wait(true);
    report('');
    const timer = window.setTimeout(() => controller.abort(), 85000);
    try {
      const result = await atharApi.personalize(body, token, controller.signal);
      if (active.current !== controller) return;
      if ('program' in result) finish(result.program);
      else throw Error('unexpected_response');
    } catch (err) {
      if (active.current === controller) report(err instanceof Error ? err.message : 'failed');
    } finally {
      clearTimeout(timer);
      if (active.current === controller) {
        active.current = null;
        wait(false);
      }
    }
  }
  function skip() {
    active.current?.abort();
    active.current = null;
    finish();
  }
  return (
    <div className="paper stack">
      <div className="line">
        <strong className="kicker">
          <Sparkles />
          {t('تخصيص التدريب', 'Tailor practice')}
        </strong>
        <Listen
          lang={lang}
          text={plan.units
            .map(
              (u) =>
                u.title +
                ' ' +
                (progress.before[u.id] === u.before.correct
                  ? t('نقطة قوة', 'Strength')
                  : t('للتدريب', 'Practise')),
            )
            .join('. ')}
        />
      </div>
      <h1 ref={heading} tabIndex={-1}>
        {t('من وين نبدأ؟', 'Where should you start?')}
      </h1>
      {primary && (
        <p>
          {progress.before[primary.id] === primary.before.correct
            ? t('نرفع مستوى التحدّي في', 'Try a harder task in')
            : t('نبدأ بالمهارة اللي احتجت فيها دعم', 'Start with a skill that needs practice')}{' '}
          · <strong>{primary.title}</strong>
        </p>
      )}
      <ul className="skill-map">
        {plan.units.map((u) => (
          <li key={u.id}>
            <span>{u.title}</span>
            {progress.before[u.id] === u.before.correct ? (
              <b>{t('إجابة صحيحة', 'Correct')}</b>
            ) : (
              <b className="needs">
                {progress.before[u.id] === u.before.options.length
                  ? t('غير متأكد', 'Unsure')
                  : t('للتدريب', 'Practise')}
              </b>
            )}
          </li>
        ))}
      </ul>
      <label className="stack">
        {t('هدفك أو موقف يهمّك (اختياري)', 'Your goal or context (optional)')}
        <textarea
          rows={3}
          maxLength={limit}
          aria-describedby="intake-notice"
          dir="auto"
          placeholder={hint}
          value={situation}
          disabled={busy}
          onChange={(e) => describe(e.target.value)}
        />
      </label>
      {!busy && (
        <Dictate lang={lang} add={(text) => describe((v) => (v + ' ' + text).trim().slice(0, limit))} />
      )}
      <div className="tip" id="intake-notice">
        <ShieldCheck />
        <span>
          {t(
            'عند اختيار التخصيص، نرسل هدفك وتفضيلاتك وإجابات التشخيص إلى Gemini لبناء التمارين. تجنّب الأسماء وبيانات الاتصال. تُحفظ التمارين المولّدة في هذا التبويب.',
            'Personalisation sends your goal, preferences and diagnostic answers to Gemini. Omit names and contact details. Generated activities stay in this tab.',
          )}
        </span>
      </div>
      {error && (
        <div role="alert" className="example warm">
          {error === 'busy'
            ? t('هناك طلبات كثيرة الآن. جرّب مرة أخرى بعد قليل.', 'Busy right now. Retry in a moment.')
            : error === 'edition_changed'
              ? t(
                  'تغيّر محتوى التقييم. يمكنك إكمال هذه النسخة دون توليد جديد.',
                  'The assessment has changed. You can continue with this version without generation.',
                )
              : t(
                  'تعذّر الاتصال أو التحقّق من المحتوى المولّد. إجاباتك ما زالت هنا. جرّب مجددًا أو أكمل بالتدريب الأساسي.',
                  'Generation or validation failed. Your answers are still here. Retry or use the base activities.',
                )}
        </div>
      )}
      {busy && (
        <p role="status">
          {t('نحضّر لك أمثلة وتمارين تناسب هدفك…', 'Preparing examples and exercises for your goal…')}
        </p>
      )}
      <button className="solid" disabled={busy} onClick={send}>
        {busy ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
        {error
          ? t('إعادة المحاولة', 'Retry')
          : t('خصّص تدريبي بالذكاء الاصطناعي', 'Personalise my practice')}
      </button>
      <button className="plain" onClick={skip}>
        {busy
          ? t('إلغاء الطلب وإكمال التدريب الأساسي', 'Cancel and use base activities')
          : t('تابع بالتدريب الأساسي دون إرسال', 'Use base activities without sending')}
      </button>
    </div>
  );
}
