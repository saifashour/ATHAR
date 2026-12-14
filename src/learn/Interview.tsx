import { useEffect, useRef, useState } from 'react';
import { MessagesSquare, Sparkles, LoaderCircle, ShieldCheck } from 'lucide-react';
import type { Lang } from '../types';
import type { Plan, Progress } from './model';
import { edition, scrub, type Probe, type PersonalPlan, type InterviewRequest } from './personal';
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
    [reply, answer] = useState('');
  const [probe, ask] = useState<Probe | null>(null),
    [busy, wait] = useState(false),
    [error, report] = useState('');
  const active = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const value = probe ? reply : situation,
    set = probe ? answer : describe;
  const question =
    probe?.question || t('ما الموقف الذي تريد أن تتدرّب عليه؟', 'What situation would you like to practise?');
  const help = t(
    'اذكر ما تحاول إنجازه وما يعيقك، دون أسماء أو معلومات شخصية.',
    'Describe your goal and obstacle. Leave out names and personal information.',
  );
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
  }, [probe]);
  async function send() {
    if (!value.trim() || active.current) return;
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
      situation: scrub(situation),
      ...(probe ? { followUp: { question: probe.question, reply: scrub(reply) } } : {}),
    };
    const controller = new AbortController();
    active.current = controller;
    wait(true);
    report('');
    const timer = window.setTimeout(() => controller.abort(), probe ? 85000 : 43000);
    try {
      const result = await atharApi.personalize(body, token, controller.signal);
      if (active.current !== controller) return;
      if ('probe' in result && !probe) ask(result.probe);
      else if ('program' in result && probe) finish(result.program);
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
          <MessagesSquare />
          {t('مقابلة قصيرة', 'Short interview')} <bdi>{probe ? 2 : 1} / 2</bdi>
        </strong>
        <Listen
          key={question}
          lang={lang}
          text={[question, help, ...(probe?.suggestions || [])].join('. ')}
        />
      </div>
      <progress aria-label={t('تقدّم المقابلة', 'Interview progress')} value={probe ? 2 : 1} max={2} />
      {!probe && primary && (
        <div className="example">
          <b>
            {progress.before[primary.id] === primary.before.correct
              ? t('نقطة البداية', 'Starting point')
              : t('أول مهارة تحتاج إلى تدريب', 'First skill to practise')}
          </b>{' '}
          · {primary.title}
        </div>
      )}
      <h1 ref={heading} id="intake-prompt" tabIndex={-1}>
        {question}
      </h1>
      {probe ? (
        <>
          <p>
            {t(
              'اختر ردًا قريبًا من وضعك وعدّله، أو اكتب ردّك الخاص.',
              'Choose and edit a suggestion or write your own response.',
            )}
          </p>
          <div className="stack answers">
            {probe.suggestions.map((s) => (
              <button
                className={'choice ' + (reply === s ? 'selected' : '')}
                key={s}
                type="button"
                disabled={busy}
                aria-pressed={reply === s}
                onClick={() => answer(s)}
              >
                {s}
              </button>
            ))}
          </div>
        </>
      ) : (
        <p>{help}</p>
      )}
      <textarea
        rows={3}
        maxLength={limit}
        aria-labelledby="intake-prompt"
        aria-describedby="intake-notice"
        dir="auto"
        placeholder={probe ? t('جوابي…', 'My reply…') : hint}
        value={value}
        disabled={busy}
        onChange={(e) => set(e.target.value)}
      />
      {!busy && (
        <Dictate
          key={question}
          lang={lang}
          add={(text) => set((v) => (v + ' ' + text).trim().slice(0, limit))}
        />
      )}
      <div className="tip" id="intake-notice">
        <ShieldCheck />
        <span>
          {t(
            'عند المتابعة نرسل ردّك وتفضيلات الشرح ونتائج التشخيص إلى Gemini لتخصيص التدريب. لا نحفظ نص المقابلة في المرصد. تبقى مبادرتك في هذا التبويب.',
            'Continuing sends your reply, preferences and diagnostic results to Gemini. Interview text stays out of the dashboard. Your generated initiative stays in this tab.',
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
          {probe
            ? t('نُعدّ مواقف وتمارين تناسب هدفك…', 'Creating scenarios and tasks around your goal…')
            : t('نحضّر سؤالًا بناءً على إجابتك…', 'Preparing a follow-up based on your reply…')}
        </p>
      )}
      <div className="line">
        {probe && !busy && (
          <button
            className="plain"
            onClick={() => {
              ask(null);
              answer('');
              report('');
            }}
          >
            {t('تعديل الموقف', 'Edit situation')}
          </button>
        )}
        <button className="solid" disabled={!value.trim() || busy} onClick={send}>
          {busy ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
          {error
            ? t('إعادة المحاولة', 'Retry')
            : probe
              ? t('أنشئ مبادرتي', 'Create my initiative')
              : t('متابعة مع Gemini', 'Continue with Gemini')}
        </button>
      </div>
      <button className="plain" onClick={skip}>
        {busy
          ? t('إلغاء الطلب وإكمال التدريب الأساسي', 'Cancel and use base activities')
          : t('متابعة بالتدريب الأساسي دون توليد جديد', 'Use base activities without generation')}
      </button>
    </div>
  );
}
