import { Interview } from './Interview';
import { practiceUnit, localNotice } from './personal';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Download, RefreshCcw, Lightbulb, LibraryBig, Share2, Info } from 'lucide-react';
import type { Lang, LearnerSession } from '../types';
import { ids } from './catalog';
import { Dialog, Listen, Dictate } from './Access';
import {
  diagnose,
  initial,
  journeyKey,
  read,
  store,
  modeFor,
  reviewOrder,
  outcome,
  encodeEvidence,
  type Plan,
  type Unit,
  type Progress,
} from './model';

type Props = {
  id: string;
  plan: Plan;
  lang: Lang;
  testMode?: boolean;
  onBack: () => void;
  openLesson?: () => void;
  interview?: { token: string | null };
  field?: {
    source: string[];
    onPass: () => void;
    onSave?: (s: LearnerSession) => Promise<void>;
    title: string;
    refChainId: string | null;
    reviewed: boolean;
    parallel?: boolean;
  };
  fallback?: {
    reason: string;
    onRetry: () => void;
  };
};
const steps = ['pace', 'profile', 'before', 'interview', 'path', 'learn', 'after', 'result'];
function fingerprint(plan: Plan) {
  let hash = 0;
  for (const ch of JSON.stringify(plan)) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return String(hash);
}
export function Journey({ id, plan, lang, testMode = false, onBack, field, interview, fallback, openLesson }: Props) {
  const ar = lang === 'ar',
    t = (a: string, b: string) => (ar ? a : b);
  const key =
    journeyKey(id, field?.parallel ? 'both' : lang, testMode, !field) +
    (field && !field.onSave ? ':preview' : '');
  const version = field?.parallel ? 'paired-' + id : field ? fingerprint(plan) : 'p1';
  const [s, set] = useState<Progress>(() => {
    const saved = read<(Progress & { version: string }) | null>(key, null);
    return saved?.version === version &&
      steps.includes(saved.phase) &&
      saved.ids.every((id) => plan.units.some((u) => u.id === id))
      ? saved
      : initial();
  });
  const [choice, pick] = useState<number | null>(null),
    [reset, ask] = useState(false),
    [saving, saveState] = useState<'idle' | 'sending' | 'failed'>('idle');
  const [again, retry] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null),
    feedback = useRef<HTMLDivElement>(null);
  const { phase, index, pace } = s;
  const program = s.personal;
  const route = s.ids.map((id) =>
    practiceUnit(
      plan.units.find((u) => u.id === id)!,
      program,
    ),
  );
  const base = plan.units.find((u) => u.id === s.ids[index]);
  const activity = program?.activities.find((a) => a.id === base?.id);
  const attempts = base ? s.attempts[base.id] || [] : [];
  // After a personalized miss, use a different (source) scenario for practice.
  // Transfer scores always use the unmodified criterion and original item.
  const alternate = phase === 'learn' && !!activity && (again || attempts.length > 1);
  const current = phase === 'before' ? plan.units[index] : alternate ? base! : route[index];
  const last = attempts.at(-1);
  const submitted = phase === 'learn' && last !== undefined && !again;
  const correct = last === current?.decision.correct;
  const total =
    phase === 'profile' ? plan.profile.length : phase === 'before' ? plan.units.length : route.length;
  const update = (partial: Partial<Progress>) => set((prev) => ({ ...prev, ...partial }));
  function advance(partial: Partial<Progress>) {
    pick(null);
    retry(false);
    update(partial);
  }
  useEffect(() => {
    store(key, { ...s, version });
  }, [s, key, version]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [phase, index, again, s.sessionId]);
  useEffect(() => {
    if (submitted) {
      feedback.current?.focus({ preventScroll: true });
      feedback.current?.scrollIntoView({ block: 'center' });
    }
  }, [submitted, last]);
  const result = phase === 'result' ? outcome(route, s) : null;
  const sending = useRef(false);
  const submit = async () => {
    if (!field?.onSave || !result || s.saved || sending.current) return;
    sending.current = true;
    saveState('sending');
    const session = {
      id: s.sessionId,
      createdAt: s.finished!,
      initiativeId: id,
      initiativeTitle: field.title,
      category: 'assessments' as const,
      score: result.final,
      identifiedGap: encodeEvidence(route, s),
      refChainId: field.refChainId,
    };
    try {
      await field.onSave(session);
      const persisted = read<Progress | null>(key, null);
      if (persisted?.sessionId === s.sessionId) store(key, { ...persisted, saved: true });
      set((prev) => (prev.sessionId === s.sessionId ? { ...prev, saved: true } : prev));
      saveState('idle');
    } catch {
      saveState('failed');
    } finally {
      sending.current = false;
    }
  };
  useEffect(() => {
    if (phase === 'result' && !s.saved) void submit();
  }, [phase]);
  const more = index + 1 < total;
  function next() {
    if (choice === null) return;
    if (phase === 'pace') {
      advance({ pace: choice === 0 ? 'short' : 'full', phase: 'profile', index: 0 });
      return;
    }
    if (phase === 'profile') {
      advance({
        picks: [...s.picks.slice(0, index), choice],
        index: more ? index + 1 : 0,
        phase: more ? 'profile' : 'before',
      });
      return;
    }
    if (phase === 'before') {
      const before = { ...s.before, [current.id]: choice };
      const ids = more ? [] : diagnose(plan, { ...s, before }).map((u) => u.id);
      advance({
        before,
        ids,
        phase: more ? 'before' : interview ? 'interview' : 'path',
        index: more ? index + 1 : 0,
      });
      return;
    }
    if (phase === 'learn') {
      advance({ attempts: { ...s.attempts, [current.id]: [...attempts, choice] } });
      return;
    }
    if (phase === 'after') {
      advance({
        after: { ...s.after, [current.id]: choice },
        index: more ? index + 1 : 0,
        phase: more ? 'after' : 'result',
        finished: more ? undefined : Date.now(),
      });
    }
  }
  function prev() {
    if (phase === 'profile') {
      if (index === 0) {
        advance({ phase: 'pace' });
        pick(pace === 'short' ? 0 : 1);
      } else {
        advance({ index: index - 1 });
        pick(s.picks[index - 1]);
      }
    } else if (phase === 'before') {
      if (index === 0) {
        advance({ phase: 'profile', index: plan.profile.length - 1 });
        pick(s.picks.at(-1)!);
      } else {
        const i = index - 1;
        advance({ phase: 'before', index: i });
        pick(s.before[plan.units[i].id]);
      }
    }
  }
  const labels = [
    t('مدة المسار', 'Pace'),
    t('احتياجك', 'Your goal'),
    t('التشخيص', 'Diagnostic'),
    t('تخصيص', 'Personalise'),
    t('خطة التعلّم', 'Your path'),
    t('التدريب', 'Practice'),
    t('موقف جديد', 'Transfer'),
    t('النتيجة', 'Results'),
  ];
  const step = steps.indexOf(phase);
  const prompt =
    phase === 'pace'
      ? t('كم من الوقت لديك؟', 'How much time do you have?')
      : phase === 'profile'
        ? plan.profile[index].prompt
        : phase === 'before' || phase === 'after'
          ? current[phase].prompt
          : phase === 'learn'
            ? current.decision.prompt
            : '';
  const opts =
    phase === 'pace'
      ? [
          t('مسار مركّز · مهارتان · نحو ٥ دقائق', 'Focused · 2 skills · about 5 min'),
          t('مسار موسّع · ٣ مهارات · نحو ٨ دقائق', 'Extended · 3 skills · about 8 min'),
        ]
      : phase === 'profile'
        ? plan.profile[index].options.map((o) => o.label)
        : phase === 'before' || phase === 'after'
          ? current[phase].options
          : phase === 'learn'
            ? current.decision.options
            : [];
  const answers = phase === 'before' ? [...opts, t('لست متأكدًا بعد', 'I’m not sure yet')] : opts;
  const name =
    phase === 'pace'
      ? plan.title
      : phase === 'path'
        ? program?.title || t('هذا مسارك الشخصي', 'Your personal path')
        : phase === 'learn'
          ? current.title
          : phase === 'result'
            ? t('ماذا تغيّر في أدائك؟', 'How did your performance change?')
            : prompt;
  const pathway = route.map(
    (u) =>
      u.title +
      ' – ' +
      (s.before[u.id] === u.before.correct
        ? t('تحدٍ مباشر', 'Direct challenge')
        : t('تدريب موجّه', 'Guided practice')),
  );
  const guided = phase === 'learn' && (alternate || modeFor(current, s) !== 'fast');
  const speech = [
    labels[step],
    name,
    ...(phase === 'pace' ? [plan.intro, prompt] : []),
    ...(phase === 'path'
      ? [program?.brief, ...pathway, ...(program?.activities.map((a) => a.reason) || [])]
      : []),
    ...(phase === 'learn'
      ? [activity?.task, current.goal, ...(guided ? current.cards.map((c) => c.text) : []), prompt]
      : []),
    ...answers,
    ...(submitted ? [current.feedback[last!], ...(!correct ? [current.remedy] : [])] : []),
    ...(result
      ? [
          t('قبل التدريب', 'Before') + ' ' + result.baseline + '%',
          t('بعد التدريب', 'After') + ' ' + result.final + '%',
          ...reviewOrder(route, s).map((u) => u.title + '. ' + u.action),
        ]
      : []),
  ].join('. ');
  const meter =
    phase === 'result'
      ? 100
      : Math.round((100 * (step + (total ? index / total : 0))) / (steps.length - 1));
  const profileText = s.picks.map((p, i) => plan.profile[i].options[p].label).join(' · ');
  const follow =
    s.saved && field?.onSave && !testMode
      ? location.origin +
        location.pathname +
        '#initiative=' +
        encodeURIComponent(id) +
        '&follow=' +
        s.sessionId
      : '';
  const practice = ids.indexOf(id);
  const artifact =
    program?.output ||
    (field
      ? t('خطوة التطبيق', 'Application note')
      : [
          t('إجابتي للمقابلة', 'My interview answer'),
          t('سطر من سيرتي الذاتية', 'My CV bullet'),
          t('رسالة طلب التدريب', 'My internship message'),
          t('خطة اختبار مشروع التخرّج', 'My graduation project test plan'),
        ][practice]);
  const hint = field
    ? t('سأطبّق ... في ... وسأتأكد من النتيجة عبر ...', 'I will apply … in … and check the result by …')
    : [
        t(
          'واجهت … وكان دوري … فقمت بـ … وكانت النتيجة …',
          'I faced … My role was … I took … The result was …',
        ),
        t('أنجزت … باستخدام … مما ساعد على …', 'Created … using … which helped …'),
        t(
          'مرحبًا، أنا … لفتني … هل يمكنكم …؟ شكرًا لكم.',
          'Hello, I am … I noticed … Could you …? Thank you.',
        ),
        t(
          'يواجه … مشكلة … تحقّقت منها عبر … خلال ٤٨ ساعة سأجرّب … باستخدام … وسأؤجّل … سأقارن … وإذا … فسأغيّر …',
          '… struggles with … I checked this by … Within 48 hours I will test … using … I will defer … I will compare … If … I will change …',
        ),
      ][practice];
  const customHint =
    program?.scaffold ||
    (field
      ? hint
      : practice === 0 && s.picks[0] === 0
        ? t(
            'أدرس … وفي مشروع … استطعت … وأريد تطبيق ذلك في …',
            'I study … In a project I … I would like to apply this to …',
          )
        : practice === 2 && s.picks[0] === 1
          ? t(
              'مرحبًا، تقدّمت بطلب … بتاريخ … هل من مستجدات بخصوص …؟ شكرًا لوقتكم.',
              'Hello, I applied for … on … May I ask for an update on …? Thank you for your time.',
            )
          : hint);
  const remaining = plan.units.filter((u) => !s.ids.includes(u.id) && s.before[u.id] !== u.before.correct);
  const ordered = reviewOrder(route, s);
  function download() {
    if (!result) return;
    const lines = [
      program?.title || plan.title,
      ...(program ? [program.brief, ...program.activities.map((a) => a.task)] : []),
      profileText,
      t('قبل التدريب', 'Before') + ' ' + result.baseline + '%',
      t('بعد التدريب', 'After') + ' ' + result.final + '%',
      t('خلال ٤٨ ساعة', 'Within 48 hours'),
      ...ordered.map((u) => (s.done.includes(u.id) ? '☑ ' : '☐ ') + u.title + ' — ' + u.action),
      ...remaining.map((u) => t('للمراجعة · ', 'Review · ') + u.title + ' — ' + u.action),
      artifact,
      s.draft || customHint,
      ...(follow
        ? [
            t(
              'رابط متابعتك الشخصي بعد ٤٨ ساعة، لا تشاركه',
              'Your personal follow-up link after 48 hours. Keep it private.',
            ),
            follow,
          ]
        : []),
    ];
    const url = URL.createObjectURL(
      new Blob(['\uFEFF' + lines.join('\n\n')], { type: 'text/plain;charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ATHAR-' + lang + '.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const cards = phase === 'learn' && (
    <div className="stack">
      {current.cards.map((c, i) => (
        <div className="example" key={i}>
          <h2>{c.title}</h2>
          <p>{c.text}</p>
        </div>
      ))}
    </div>
  );
  const nextButton = (action: () => void, label: string, disabled = false) => (
    <button className="solid" onClick={action} disabled={disabled}>
      {label}
    </button>
  );
  function backButton() {
    return (
      <button className="plain" onClick={onBack}>
        <LibraryBig />
        {t('المبادرات', 'Initiatives')}
      </button>
    );
  }
  return (
    <section className="ath journey" lang={lang} dir={ar ? 'rtl' : 'ltr'}>
      <div className="line">
        {backButton()}
        {phase !== 'pace' && (
          <button className="plain" onClick={() => ask(true)} disabled={saving === 'sending'}>
            <RefreshCcw />
            {t('البدء من جديد', 'Restart')}
          </button>
        )}
      </div>
      {phase === 'interview' && interview ? (
        <Interview
          key={lang + s.sessionId}
          id={id}
          plan={plan}
          progress={s}
          lang={lang}
          sample={!field}
          testMode={testMode}
          token={interview.token}
          finish={(personal, localReason, goal) =>
            advance({ personal, localReason, goal, phase: 'path', index: 0 })
          }
        />
      ) : (
        <div className="paper stack">
          <div className="line">
            <strong className="kicker">
              {labels[step]}{' '}
              {['profile', 'before', 'learn', 'after'].includes(phase) && (
                <bdi>
                  {index + 1} / {total}
                </bdi>
              )}
            </strong>
            <Listen key={phase + index + lang + attempts.length} text={speech} lang={lang} />
          </div>
          <progress max={100} value={meter} aria-label={t('التقدّم في المسار', 'Path progress')} />
          <h1 tabIndex={-1} ref={heading}>
            {name}
          </h1>
          {fallback && (
            <div role="status" className="example warm">
              <b>
                {t(
                  'وضع محلي مبني على محتوى المبادرة (دون تسجيل نتيجة)',
                  'Local source-grounded mode (results not recorded)',
                )}
              </b>
              <p>{localNotice(fallback.reason, lang)}</p>
              <button className="plain" onClick={fallback.onRetry}>
                {t('إعادة محاولة تجهيز المسار بالذكاء الاصطناعي', 'Retry AI preparation')}
              </button>
            </div>
          )}
          {program && (
            <small className="kicker">
              {t(
                'مبادرة مخصّصة بالذكاء الاصطناعي حسب هدفك وأدائك',
                'AI-personalized initiative tailored to your goal and baseline',
              )}
              {program.lang !== lang &&
                t(' · الأنشطة الخاصة بلغة التشخيص', ' · Personal activities use your diagnostic language')}
            </small>
          )}
          {openLesson && (phase === 'pace' || result) && (
            <button className="plain" onClick={openLesson}>
              {t('جرّب التحدّي المعتمد بإجابة مفتوحة', 'Try the approved open-response challenge')}
            </button>
          )}
          {phase === 'pace' && (
            <>
              <p>{plan.intro}</p>
              {interview && (
                <p>
                  {t(
                    'نحدّد أولوياتك من إجاباتك. بعد التشخيص، يمكنك تخصيص الأمثلة والأنشطة بالذكاء الاصطناعي لتناسب وضعك الفعلي.',
                    'Your answers set your priorities. After the diagnostic, you can personalize examples and activities with AI to fit your real situation.',
                  )}
                </p>
              )}
              <div className="tip">
                <Info />
                <span>
                  {field
                    ? fallback
                      ? t(
                          'تعمل هذه المبادرة حاليًا بالتكيّف المحلي من محتواها المعتمد دون تسجيل نتيجة في مرصد الأثر.',
                          'This initiative is currently running in local source-grounded adaptation mode without recording results to the impact dashboard.',
                        )
                      : field.reviewed
                        ? t(
                            'مبادرة مجتمعية مستمدة من خبرة بشرية معتمدة ومراجعة قبل النشر.',
                            'Community initiative derived from approved human experience and reviewed before publication.',
                          )
                        : t('مسار مُولّد من محتوى المبادرة المعتمدة.', 'Path prepared from approved initiative materials.')
                    : t(
                        'مبادرة تدريبية مستوحاة من الخبرات. لا تُرسل نتائجها إلى مرصد الأثر.',
                        'Experience-inspired practice. Results stay private and are excluded from the impact dashboard.',
                      )}{' '}
                  {t('الوقت تقديري ولا يوجد مؤقت.', 'Estimates only. No timer.')}{' '}
                  {field?.onSave &&
                    t(
                      'عند الإكمال تُرسل نتيجة الاختبار والفجوات إلى المرصد دون المسودة.',
                      'Completion sends your scores and skill gaps to the dashboard, excluding your draft.',
                    )}
                </span>
              </div>
              <h2>{prompt}</h2>
            </>
          )}
          {phase === 'path' && (
            <>
              <p>{profileText}</p>
              {program && (
                <div className="tip" dir="auto" lang={program.lang}>
                  <Lightbulb />
                  <div>
                    <p>{program.brief}</p>
                    <b>{program.output}</b>
                  </div>
                </div>
              )}
              {!program && s.localReason && (
                <div role="status" className="example warm">
                  <b>{t('جهّزنا تدريبك من محتوى المبادرة', 'Practice tailored from the initiative')}</b>
                  <p>{localNotice(s.localReason, lang)}</p>
                  <button className="plain" onClick={() => advance({ phase: 'interview' })}>
                    {t('إعادة محاولة التخصيص بالذكاء الاصطناعي', 'Retry AI personalisation')}
                  </button>
                </div>
              )}
              {!program && s.goal && (
                <div className="tip">
                  <Lightbulb />
                  <div>
                    <strong>{t('طبّق التمارين على هدفك', 'Use your goal for these exercises')}</strong>
                    <p dir="auto">{s.goal}</p>
                  </div>
                </div>
              )}
              {!program && interview && !s.localReason && (
                <small>
                  {t(
                    'مسار أساسي مخصّص من الأنشطة المتاحة. لم تُولّد أنشطة جديدة.',
                    'Base path using existing activities. No new activities generated.',
                  )}
                </small>
              )}
              <div className="line">
                <b>{t('مواقف أجبت عنها بشكل صحيح', 'Correct baseline responses')}</b>
                <bdi>
                  {plan.units.filter((u) => u.before.correct === s.before[u.id]).length} /{' '}
                  {plan.units.length}
                </bdi>
              </div>
              <p>
                {t(
                  'بدأنا بالمهارات التي احتجت فيها إلى مساعدة، ثم رتّبنا الأولويات حسب هدفك. نعتمد على موقف واحد لكل مهارة. نعدّ «لست متأكدًا» حاجةً للتدريب.',
                  'Missed skills come first, then your priorities. One scenario per skill. Unsure responses indicate a practice need.',
                )}
              </p>
              {route.map((u) => (
                <div key={u.id} className="example">
                  <h2>{u.title}</h2>
                  {!program && s.before[u.id] !== u.before.correct && (
                    <p>
                      {u.before.options[s.before[u.id]] !== undefined
                        ? t('اخترت «', 'You chose “') +
                          u.before.options[s.before[u.id]] +
                          t('». راجع الفرق مع «', '”. Compare it with “') +
                          u.before.options[u.before.correct] +
                          t('».', '”.')
                        : t(
                            'تردّدت في هذا الموقف. نبدأ من القاعدة.',
                            'You were unsure here. Start with the principle.',
                          )}{' '}
                      {u.goal}
                    </p>
                  )}
                  {program && (
                    <p dir="auto" lang={program.lang}>
                      {program.activities.find((a) => a.id === u.id)?.reason}
                    </p>
                  )}
                  <p>
                    {s.before[u.id] === u.before.correct
                      ? t(
                          'أجبت بشكل صحيح، فسننتقل إلى التحدّي مباشرة.',
                          'You answered correctly. Start with a challenge.',
                        )
                      : t(
                          'سنبدأ بمثال وتدريب موجّه بناءً على إجابتك الأولى.',
                          'Your first answer suggests starting with a worked example.',
                        )}
                  </p>
                </div>
              ))}
              {remaining.length > 0 && (
                <p>
                  {t('للمراجعة بعد المسار حسب الوقت المختار', 'For later review given your chosen pace')} ·{' '}
                  {remaining.map((u) => u.title).join('، ')}
                </p>
              )}
              <div className="line">
                {nextButton(
                  () => advance({ phase: 'learn', index: 0 }),
                  t('ابدأ التدريب', 'Start practice'),
                )}
              </div>
            </>
          )}
          {phase === 'learn' && (
            <>
              <div className="tip">
                <Lightbulb />
                <span>
                  {guided ? t('تدريب موجّه', 'Guided practice') : t('تحدٍ مباشر', 'Direct challenge')}
                </span>
              </div>
              {guided ? (
                <>
                  <p>{current.goal}</p>
                  <Guidance key={current.id} label={t('مثال توضيحي', 'Worked example')}>
                    {cards}
                  </Guidance>
                </>
              ) : (
                <details>
                  <summary>{t('أحتاج إلى شرح', 'Show an explanation')}</summary>
                  <p>{current.goal}</p>
                  {cards}
                </details>
              )}
              {!program && s.goal && (
                <div className="example">
                  <h2>{t('طبّق على هدفك', 'Apply it to your goal')}</h2>
                  <p dir="auto">{s.goal}</p>
                  <p>{current.action}</p>
                </div>
              )}
              {activity && !alternate && (
                <div className="example">
                  <h2>{t('جرّب بنفسك', 'Try it yourself')}</h2>
                  <p lang={program?.lang} dir="auto">
                    {activity.task}
                  </p>
                </div>
              )}
              {alternate && (
                <p>
                  {t(
                    'لنطبّق نفس المهارة في موقف مختلف من المحتوى الأصلي.',
                    'Try the same skill in a different scenario from the original material.',
                  )}
                </p>
              )}
              {current.lab && <Lab key={current.id} lab={current.lab} />}
              {field && (
                <details>
                  <summary>{t('مصدر المهارة', 'Skill source')}</summary>
                  <p dir="auto">{field.source[current.sourceIndex]}</p>
                </details>
              )}
              <h2 dir="auto" lang={!alternate ? program?.lang : lang}>
                {prompt}
              </h2>
            </>
          )}
          {opts.length > 0 && (
            <fieldset className="stack answers">
              <legend className="sr-only">{prompt}</legend>
              {answers.map((o, n) => (
                <label
                  key={phase + index + '-' + n}
                  className={
                    'choice ' +
                    ((submitted ? last : choice) === n ? 'selected' : '') +
                    ' ' +
                    (again && !alternate && last === n ? 'excluded' : '')
                  }
                >
                  <input
                    type="radio"
                    name="answer"
                    value={n}
                    checked={(submitted ? last : choice) === n}
                    disabled={submitted || (again && !alternate && last === n)}
                    onChange={() => pick(n)}
                  />
                  <span dir="auto" lang={phase === 'learn' && !alternate ? program?.lang : lang}>
                    {o}
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          {submitted ? (
            <div tabIndex={-1} ref={feedback} className="stack">
              <div className={'example ' + (correct ? '' : 'warm')} role="status">
                <h3>
                  {correct
                    ? t('اختيار موفّق', 'Good choice')
                    : attempts.length === 1
                      ? t('جرّب مرة أخرى', 'Try again')
                      : t('راجع القرار', 'Review the decision')}
                </h3>
                <p>{current.feedback[last!]}</p>
                {!correct && <p>{current.remedy}</p>}
                {!correct && attempts.length > 1 && (
                  <p>
                    <b>{t('الاختيار الأنسب', 'Best option')}</b> ·{' '}
                    {current.decision.options[current.decision.correct]}
                  </p>
                )}
              </div>
              {!correct && attempts.length === 1
                ? nextButton(
                    () => {
                      retry(true);
                      pick(null);
                    },
                    activity ? t('جرّب موقفًا آخر', 'Try another scenario') : t('أعد المحاولة', 'Try again'),
                  )
                : nextButton(
                    () => advance({ phase: more ? 'learn' : 'after', index: more ? index + 1 : 0 }),
                    more
                      ? t('المهارة التالية', 'Next skill')
                      : t('اختبر نفسك بمواقف جديدة', 'Try new scenarios'),
                  )}
            </div>
          ) : (
            opts.length > 0 && (
              <div className="line">
                <div>
                  {['profile', 'before'].includes(phase) && (
                    <button className="plain" onClick={prev}>
                      {t('السابق', 'Back')}
                    </button>
                  )}
                </div>
                {nextButton(
                  next,
                  phase === 'learn'
                    ? t('تحقق من قراري', 'Check my decision')
                    : phase === 'after' && !more
                      ? t('اعرض النتيجة', 'View results')
                      : phase === 'before' && !more
                        ? interview
                          ? t('تخصيص التدريب', 'Tailor practice')
                          : t('اعرض مساري', 'Show my path')
                        : t('متابعة', 'Continue'),
                  choice === null,
                )}
              </div>
            )
          )}
          {result && (
            <>
              <div className="metrics">
                {[
                  [t('قبل التدريب', 'Before'), result.baseline],
                  [t('بعد التدريب', 'After'), result.final],
                  [t('فجوات عولجت', 'Gaps addressed'), result.closure],
                ].map(([label, val]) => (
                  <div key={label}>
                    <span>{label}</span>
                    <bdi>{val === null ? t('لا تنطبق', 'N/A') : val + '%'}</bdi>
                  </div>
                ))}
              </div>
              <p>
                {result.gaps.length
                  ? t(
                      'عدد الإجابات التي صحّحتها من بين أخطاء البداية ضمن المسار هو ' +
                        result.closed +
                        ' من ' +
                        result.gaps.length +
                        '.',
                      'You corrected ' +
                        result.closed +
                        ' of ' +
                        result.gaps.length +
                        ' initial misses on this path.',
                    )
                  : t(
                      'أجبت عن كل أسئلة المسار القبلية بشكل صحيح.',
                      'You got every baseline item on this path right.',
                    )}{' '}
                {t('النتائج تخصّ المواقف المختبرة فقط.', 'Scores cover the tested scenarios only.')}
              </p>
              {ordered.map((u) => (
                <details key={u.id} className="example">
                  <summary>
                    {u.title} ·{' '}
                    {s.after[u.id] !== u.after.correct
                      ? t('تحتاج مراجعة', 'Review')
                      : s.before[u.id] !== u.before.correct
                        ? t('تحسّن', 'Improved')
                        : t('إجابة صحيحة', 'Correct')}
                  </summary>
                  <p>{u.after.prompt}</p>
                  <p>
                    {t('إجابتك', 'Your answer')} · {u.after.options[s.after[u.id]]}
                  </p>
                  <p>
                    {t('الأنسب', 'Best option')} · {u.after.options[u.after.correct]}
                  </p>
                  <p>{u.goal}</p>
                </details>
              ))}
              <h2>{t('خطتك خلال ٤٨ ساعة', 'Your 48-hour plan')}</h2>
              {ordered.map((u) => (
                <label className="choice" key={u.id}>
                  <input
                    type="checkbox"
                    checked={s.done.includes(u.id)}
                    onChange={(e) =>
                      update({
                        done: e.target.checked ? [...s.done, u.id] : s.done.filter((k) => k !== u.id),
                      })
                    }
                  />
                  {u.action}
                </label>
              ))}
              {remaining.map((u) => (
                <details key={u.id}>
                  <summary>
                    {t('مراجعة إضافية', 'Extra review')} · {u.title}
                  </summary>
                  <p>{u.goal}</p>
                  <p>{u.remedy}</p>
                  <p>{u.action}</p>
                </details>
              ))}
              <label className="stack">
                <b>{artifact}</b>
                <span>{customHint}</span>
                <textarea
                  rows={4}
                  maxLength={2400}
                  dir="auto"
                  value={s.draft || ''}
                  onChange={(e) => update({ draft: e.target.value })}
                />
              </label>
              <Dictate
                lang={lang}
                add={(txt) =>
                  set((old) => ({ ...old, draft: ((old.draft || '') + ' ' + txt).trim().slice(0, 2400) }))
                }
              />
              <small>
                {t(
                  'تبقى المسودة وعلامات الإنجاز في هذا التبويب فقط. نزّل خطتك قبل إغلاقه.',
                  'Drafts and checkmarks stay in this tab. Download your plan before closing it.',
                )}
              </small>
              {follow && (
                <p>
                  {t(
                    'تتضمّن خطتك رابط متابعة خاصًا بك. افتحه بعد ٤٨ ساعة لتُخبرنا بما طبّقته، ولا تشارك الرابط.',
                    'Your download includes a personal link. Open it after 48 hours to report what you applied. Keep it private.',
                  )}
                </p>
              )}
              <div className="line">
                <button className="solid" onClick={download}>
                  <Download />
                  {t('تنزيل خطتي', 'Download plan')}
                </button>
                {field && (
                  <button className="plain" onClick={field.onPass}>
                    <Share2 />
                    {t('مرّر الأثر', 'Pass it on')}
                  </button>
                )}
                {backButton()}
              </div>
              {field?.onSave && (
                <div role="status">
                  {s.saved ? (
                    t('حُفظت نتيجة التقييم.', 'Assessment saved.')
                  ) : saving === 'failed' ? (
                    <button className="plain" onClick={submit}>
                      {t('تعذّر الحفظ. أعد المحاولة', 'Save failed. Retry')}
                    </button>
                  ) : (
                    t('جارٍ حفظ النتيجة…', 'Saving result…')
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
      {reset && (
        <Dialog title={t('بدء محاولة جديدة؟', 'Start a new attempt?')} close={() => ask(false)}>
          <p>
            {t(
              'سيُمسح التقدّم والمسودة لهذه المبادرة من هذا التبويب.',
              'This will clear this initiative’s progress and draft from this tab.',
            )}
          </p>
          <div className="line">
            <button className="plain" onClick={() => ask(false)}>
              {t('إلغاء', 'Cancel')}
            </button>
            {nextButton(
              () => {
                ask(false);
                pick(null);
                retry(false);
                set(initial());
                saveState('idle');
              },
              t('بدء جديد', 'Restart'),
            )}
          </div>
        </Dialog>
      )}
    </section>
  );
}
function Guidance({ children, label }: { children: ReactNode; label: string }) {
  const simple = useSyncExternalStore(subscribeAccess, () =>
    document.documentElement.classList.contains('a-simple'),
  );
  return (
    <>
      {simple ? (
        <details>
          <summary>{label}</summary>
          {children}
        </details>
      ) : (
        children
      )}
    </>
  );
}
function Lab({ lab }: { lab: NonNullable<Unit['lab']> }) {
  const [value, set] = useState(lab.initial);
  return (
    <div className="example">
      <label>
        {lab.label} · {value}
        <input
          className="w-full"
          type="range"
          min={lab.min}
          max={lab.max}
          step={lab.step}
          value={value}
          onChange={(e) => set(Number(e.target.value))}
        />
      </label>
      <output>
        {lab.resultLabel} · {+(value * lab.factor).toFixed(3)}
      </output>
      <p>{lab.note}</p>
    </div>
  );
}

function subscribeAccess(cb: () => void) {
  window.addEventListener('atharAccess', cb);
  return () => window.removeEventListener('atharAccess', cb);
}
