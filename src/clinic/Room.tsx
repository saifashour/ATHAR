import { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  Download,
  LockKeyhole,
  MessagesSquare,
  BookOpen,
  Sparkles,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
} from 'lucide-react';
import { Dialog, Listen, Dictate } from '../learn/Access';
import { clearSession, lessonKey, read, store } from '../learn/model';
import { scrub } from '../learn/personal';
import type { Lang } from '../types';
import { demo, internship, type Screen } from './core';
import { clinic, download, useStatus } from './client';

const translate = (lang: Lang) => (a: string, b: string) => (lang === 'ar' ? a : b);
type Props = {
  learning?: boolean;
  id: string;
  title?: string;
  test: boolean;
  token: string | null;
  lang: Lang;
  exit: () => void;
  alternative: () => void;
};
type Data = {
  goal: string;
  minutes: number;
  nonce: string;
  record: boolean;
  screen?: Screen;
  answer: string;
  draft: string;
  ack?: boolean;
  offline?: number;
  first?: string;
  final?: string;
  chosen?: number;
};
const blank = (): Data => ({
  goal: '',
  minutes: 5,
  nonce: crypto.randomUUID(),
  record: false,
  answer: '',
  draft: '',
});
const label = (score: number | null) => (score === null ? '—' : score + ' / 8');
export function Room({ learning = false, id, title, test, token, lang, exit, alternative }: Props) {
  const t = translate(lang),
    ar = lang === 'ar',
    Arrow = ar ? ArrowLeft : ArrowRight;
  const key = lessonKey(test, id);
  const keep = learning && !token;
  const op = (name: string) => (learning ? 'learn/' + name : name);
  const [d, set] = useState<Data>(() => (keep ? read(key, blank()) : blank()));
  const s = d.screen,
    book = internship(lang),
    state = useStatus();
  const [wait, busy] = useState(false),
    [failure, fail] = useState(''),
    [confirm, ask] = useState(false);
  const request = useRef<AbortController | null>(null),
    heading = useRef<HTMLHeadingElement>(null);
  const update = (patch: Partial<Data>) => set((prev) => ({ ...prev, ...patch }));
  const offline = d.offline !== undefined,
    phase = s?.stage;
  const feedback = phase === 'challenge' && !d.ack;
  const finish = phase === 'result' || d.offline === 3;
  const step =
    finish || phase === 'pending'
      ? 3
      : feedback || phase === 'feedback' || phase === 'lesson' || d.offline === 1
        ? 1
        : phase === 'challenge' || phase === 'clarify' || d.offline === 2
          ? 2
          : 0;
  const intro = !offline && !s;
  const prompt = offline
    ? d.offline === 0
      ? book.scenarios[0].task
      : d.offline === 1
        ? book.criteria[d.chosen ?? 0].two
        : book.scenarios[1].task
    : s?.prompt || '';
  const textLang = s?.lang || lang;
  const strongest = s?.before?.marks.filter((m) => m.score === 2 && !s.focus?.includes(m.criterionId))[0];
  const titleText =
    s?.title || title || (id === demo ? book.title : t('مبادرة مجتمعية', 'Community initiative'));
  const controls = learning
    ? [
        t('قياس قبلي', 'Baseline'),
        t('درس مخصّص', 'Your lesson'),
        t('تطبيق مستقل', 'Apply it'),
        t('نتيجتك', 'Results'),
      ]
    : [
        t('موقفك', 'Your situation'),
        t('تدريبك', 'Coaching'),
        t('جرّب بنفسك', 'Try again'),
        t('نتيجتك', 'Results'),
      ];
  const question = intro
    ? learning
      ? t('حدّد هدفك من التدريب', 'Set your learning goal')
      : t('شو هدفك من المقابلة؟', 'What would you like to achieve?')
    : phase === 'pending'
      ? t('نحتاج دليلًا أوضح', 'More evidence needed')
      : finish
        ? t('شو تغيّر بإجابتك؟', 'What changed in your answer?')
        : feedback
          ? t('قبل ما تجرّب من جديد', 'Before the next challenge')
          : phase === 'probe' || phase === 'clarify'
            ? t('خلّينا نوضّح نقطة', 'One more detail')
            : step === 1
              ? t('تدريبك الشخصي', 'Your personal exercise')
              : step === 2
                ? t('موقف جديد، بدون مساعدة', 'A fresh task, on your own')
                : learning
                  ? t('جرّب هذا الموقف قبل التدريب', 'Try this task before the lesson')
                  : t('احكِ عن موقف عشته', 'Describe a real situation');
  useEffect(() => {
    if (keep) store(key, d);
  }, [d, key, keep]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [s?.seq, d.offline, feedback]);
  useEffect(() => () => request.current?.abort(), []);
  const end = () => {
    request.current?.abort();
    if (s) void clinic(op('end'), { sid: s.sid, test }, token).catch(() => {});
    if (keep) {
      clearSession();
      store('athar:lang', lang);
    }
    exit();
  };
  function offlineStart() {
    if (s) void clinic(op('end'), { sid: s.sid, test }, token).catch(() => {});
    fail('');
    set({ ...blank(), offline: 0, goal: d.goal });
  }
  async function send() {
    if (wait) return;
    if (offline) {
      if (d.offline === 0) update({ first: d.answer, answer: '', offline: 1 });
      if (d.offline === 1) update({ draft: d.answer, answer: '', offline: 2 });
      if (d.offline === 2) update({ final: d.answer, answer: '', offline: 3 });
      return;
    }
    busy(true);
    fail('');
    const control = new AbortController();
    request.current = control;
    try {
      const body = s
        ? { sid: s.sid, continuation: s.continuation, lang: s.lang, seq: s.seq, answer: scrub(d.answer) }
        : {
            id,
            test,
            lang,
            minutes: d.minutes,
            goal: scrub(d.goal || titleText),
            consent: true,
            record: d.record,
            nonce: d.nonce,
            simple: document.documentElement.classList.contains('a-simple'),
          };
      const next = await clinic<Screen>(
        op(s ? 'step' : 'begin'),
        body,
        token,
        AbortSignal.any([control.signal, AbortSignal.timeout(145000)]),
      );
      if (!control.signal.aborted)
        update({
          screen: next,
          answer: '',
          ack: false,
          draft: next.stage === 'result' ? next.practice || '' : d.draft,
        });
    } catch (e) {
      if (!control.signal.aborted) fail((e as Error).message);
    } finally {
      busy(false);
    }
  }
  const error =
    failure === '422'
      ? t(
          'استخدم موقفًا مختلفًا بكلماتك. لا تكفي نسخة من إجابة سابقة لقياس التغيّر.',
          'Use a different example in your own words. A copied response cannot measure transfer.',
        )
      : failure === '410'
        ? t(
            'انتهت صلاحية الجلسة. احتفظ بإجابتك أو ابدأ من جديد.',
            'Session expired. Keep your answer or start again.',
          )
        : failure === '400'
          ? t('راجع الإجابة واحذف أي معلومات شخصية.', 'Check your answer and remove personal details.')
          : failure === '429'
            ? t('طلبات كثيرة. حاول بعد دقيقة.', 'Too many requests. Retry in a minute.')
            : failure === '404'
              ? t('هذه المبادرة غير متاحة.', 'This activity is unavailable.')
              : t(
                  'التقييم غير متاح حاليًا. احتفظنا بإجابتك في هذا التبويب.',
                  'Assessment unavailable. Your answer is still in this tab.',
                );
  const actions = (
    <>
      {wait ? (
        <div className="line">
          <p role="status">
            {intro
              ? t('نجهّز موقفك…', 'Preparing your task…')
              : step === 1
                ? t('نراجع محاولتك…', 'Reviewing practice…')
                : t('نراجع أدلّة الإجابة…', 'Reviewing the evidence…')}
          </p>
          <button className="plain" onClick={() => request.current?.abort()}>
            {t('إلغاء', 'Cancel')}
          </button>
        </div>
      ) : (
        <div className="actions">
          {failure === '410' ? (
            <button
              className="solid"
              onClick={() => {
                fail('');
                set(blank());
              }}
            >
              {t('بدء جلسة جديدة', 'New session')}
            </button>
          ) : (
            <button
              className="solid"
              disabled={(!intro && !d.answer.trim()) || !!(intro && state && !state.configured)}
              onClick={send}
            >
              {failure
                ? t('إعادة المحاولة', 'Retry')
                : intro
                  ? t('أوافق وأبدأ', 'Agree and begin')
                  : offline
                    ? t('متابعة', 'Continue')
                    : step === 1
                      ? t('راجع محاولتي', 'Review my attempt')
                      : t('اعتمد إجابتي', 'Submit my answer')}{' '}
              <Arrow />
            </button>
          )}
          {(intro || failure) &&
            (id === demo ? (
              <button className="plain" onClick={offlineStart}>
                {t('تدريب ذاتي بدون إرسال', 'Practise without sending')}
              </button>
            ) : (
              <button className="plain" onClick={alternative}>
                {t('تدريبات بديلة', 'Practice options')}
              </button>
            ))}
        </div>
      )}
      {failure && (
        <div className="clinic-warning" role="alert">
          {error}
        </div>
      )}
    </>
  );
  return (
    <section className={learning ? "ath journey clinic-shell online-initiative" : "ath clinic-shell"} lang={lang} dir={ar ? "rtl" : "ltr"}>
      <div className="line">
        <button className="plain" onClick={exit}>
          {ar ? <ArrowRight /> : <ArrowLeft />}
          {learning ? t('المبادرات', 'Initiatives') : t('المحاكاة', 'Simulations')}
        </button>
        <button className="plain" onClick={() => ask(true)}>
          <Trash2 />
          {t('إنهاء ومسح الجلسة', 'End and clear')}
        </button>
      </div>
      <div className={learning ? "online-frame" : "clinic-frame"}>
        {!learning && <aside>
          <div className="clinic-tag">
            {learning ? <BookOpen /> : <MessagesSquare />}
            {learning
              ? t('مبادرة إلكترونية', 'Online initiative')
              : id === demo
                ? t('مقابلة تجريبية', 'Practice interview')
                : test
                  ? t('اختبار الفريق', 'Team test')
                  : t('خبرة مجتمعية', 'Community initiative')}
          </div>
          <h2 dir="auto">{titleText}</h2>
          <ol>
            {controls.map((x, i) => (
              <li
                key={i}
                aria-current={step === i ? 'step' : undefined}
                className={i < step ? 'complete' : ''}
              >
                <b>{i < step ? <Check /> : i + 1}</b>
                {x}
              </li>
            ))}
          </ol>
          <small>
            <Clock3 />
            {d.minutes} {t('دقائق تقريبًا، خذ وقتك', 'min estimate, take your time')}
          </small>
        </aside>}
        <div className={learning ? "paper stack clinic-page" : "stack clinic-page"}>
          {learning && <>
            <div className="line"><strong className="kicker">{controls[step]}</strong><small>{step + 1} / {controls.length}</small></div>
            <progress max={100} value={finish ? 100 : Math.round(100 * step / (controls.length - 1))} aria-label={t("التقدّم في المبادرة", "Initiative progress")} />
            <small dir="auto">{titleText} · {d.minutes} {t("دقائق تقريبًا", "min estimate")}</small>
          </>}
          <h1 tabIndex={-1} ref={heading}>
            {question}
          </h1>
          {intro ? (
            <>
              <p>
                {id === demo
                  ? t(
                      'تخيّل أنك تتقدّم لأول تدريب. استخدم تجربة من الدراسة أو التطوّع. هذه التجربة خارج إحصاءات الفريق.',
                      'Imagine applying for your first internship. Use a class or volunteer experience. This practice stays out of team statistics.',
                    )
                  : t(
                      'طبّق ما تعرفه في موقف قصير. نستخدم إجابتك لاختيار درس، ثم نقيس أداءك في موقف جديد بنفس المعايير.',
                      'Try a short task. Your response guides your lesson. Apply it to a fresh task scored against the same criteria.',
                    )}
              </p>
              <label className="stack">
                {t(
                  'ماذا تريد أن تحسّن؟ وما أصعب جزء؟ (اختياري)',
                  'What do you want to improve, and what feels difficult? (Optional)',
                )}
                <textarea
                  dir="auto"
                  rows={2}
                  disabled={wait}
                  maxLength={500}
                  value={d.goal}
                  onChange={(e) => update({ goal: e.target.value })}
                  placeholder={
                    learning
                      ? t(
                          'مثلاً، بدي أفهم كيف أختار بين حلّين',
                          'For example, deciding between two solutions',
                        )
                      : t(
                          'مثلاً، بدي أوضح دوري في مشروع الفريق',
                          'For example, explain my role in a group project',
                        )
                  }
                />
              </label>
              <fieldset disabled={wait}>
                <legend>{t('وقت التدريب', 'Practice time')}</legend>
                <div className="clinic-pace">
                  {[5, 8].map((n) => (
                    <label key={n}>
                      <input
                        name="minutes"
                        type="radio"
                        checked={d.minutes === n}
                        onChange={() => update({ minutes: n })}
                      />
                      {n === 5
                        ? t('٥ دقائق · مهارة واحدة', '5 min · One skill')
                        : t('٨ دقائق · لحد مهارتين', '8 min · Up to two skills')}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="clinic-note stack">
                <b>
                  <LockKeyhole /> {t('قبل أن تبدأ', 'Before you start')}
                </b>
                <p>
                  {t(
                    'سنرسل هدفك وإجاباتك إلى Gemini للتقييم والتدريب. لا تذكر أسماء أو بيانات اتصال. تبقى المسودة في هذا التبويب والجلسة على الخادم لمدة ٤٥ دقيقة. امسحها عند الانتهاء.',
                    'Your goal and answers go to Gemini for assessment and coaching. Omit names and contact details. The draft stays in this tab, and the server session lasts 45 minutes. Clear it when done.',
                  )}
                </p>
                {learning && (!token || test) && (
                  <label>
                    <input
                      disabled={wait}
                      type="checkbox"
                      checked={d.record}
                      onChange={(e) => update({ record: e.target.checked })}
                    />{' '}
                    {t(
                      'أوافق على حفظ الدرجات والفجوات دون اسمي لمدة تصل إلى ٩٠ يومًا لقياس الأثر وتفعيل متابعة ٤٨ ساعة.',
                      'Save scores and gaps without my name for up to 90 days to measure progress and enable a 48-hour check-in.',
                    )}
                    {state?.renderLocal && (
                      <small>
                        {' '}
                        {t(
                          'قد يتوقف رابط المتابعة إذا أُعيد تشغيل الخادم دون تخزين دائم.',
                          'Without persistent storage, a server restart can invalidate the check-in link.',
                        )}
                      </small>
                    )}
                  </label>
                )}
              </div>
              {state && !state.configured && (
                <div className="clinic-warning" role="status">
                  {t(
                    'التقييم الآلي غير متاح على هذا الخادم. التدريب الذاتي متاح دون درجة.',
                    'AI scoring is unavailable on this server. Self-practice is unscored.',
                  )}
                </div>
              )}
              {actions}
            </>
          ) : finish && s ? (
            <Result s={s} lang={lang} draft={d.draft} edit={(draft) => update({ draft })} />
          ) : phase === 'pending' && s ? (
            <>
              <p>
                {t(
                  'لن نحسب مجموعًا لأن بعض الأدلة غير كافية أو تحتاج مراجعة.',
                  'Some evidence is incomplete or needs review. No total was calculated.',
                )}
              </p>
              <Evidence s={s} lang={lang} />
              <button
                className="plain"
                onClick={() =>
                  download(
                    [s.first, s.last, ...(s.after || s.before)!.marks.map((m) => m.reason)].join('\n'),
                  )
                }
              >
                <Download />
                {t('تنزيل للمراجعة', 'Download for review')}
              </button>
            </>
          ) : finish ? (
            <>
              <div className="clinic-note">
                {t('تدريب ذاتي · لا توجد درجة آلية', 'Self-practice · No automated score')}
              </div>
              <b>{t('قبل', 'Before')}</b>
              <blockquote dir="auto">{d.first}</blockquote>
              <b>{t('بعد', 'After')}</b>
              <blockquote dir="auto">{d.final}</blockquote>
              <p>{book.criteria[d.chosen ?? 0].two}</p>
              <p>
                {t(
                  'خلال ٤٨ ساعة، جرّب الإجابة مع زميل واطلب منه تحديد الدليل الذي سمعه.',
                  'Within 48 hours practise with a peer and ask which evidence they heard.',
                )}
              </p>
              <button
                className="solid"
                onClick={() => download([titleText, d.first, d.draft, d.final].join('\n\n'))}
              >
                <Download />
                {t('تنزيل محاولاتي', 'Download my work')}
              </button>
            </>
          ) : feedback ? (
            <>
              <div className="clinic-note stack" lang={textLang} dir="auto">
                {s?.feedback}
              </div>
              <button className="solid" onClick={() => update({ ack: true })}>
                {t('ابدأ التحدّي المستقل', 'Start independent task')}
                <Arrow />
              </button>
            </>
          ) : (
            <>
              {offline && (
                <span className="kicker">
                  {t('تدريب ذاتي · لا تُرسَل الإجابة ولا تُحتسب درجة', 'Self-practice · No upload or score')}
                </span>
              )}
              {d.offline === 1 && (
                <>
                  <blockquote dir="auto">{d.first}</blockquote>
                  <fieldset>
                    <legend>{t('اختر ما تريد توضيحه أكثر', 'Choose one area to strengthen')}</legend>
                    {book.criteria.map((c, i) => (
                      <label key={i} className="choice">
                        <input
                          name="chosen"
                          type="radio"
                          checked={(d.chosen ?? 0) === i}
                          onChange={() => update({ chosen: i })}
                        />
                        {c.name}
                      </label>
                    ))}
                  </fieldset>
                  <p>
                    {t(
                      'أعد كتابة إجابتك مع مراعاة الوصف التالي.',
                      'Rewrite your answer with this goal in mind.',
                    )}
                  </p>
                </>
              )}
              {phase === 'lesson' && s?.lesson && (
                <>
                  <div className="clinic-note stack" lang={textLang}>
                    <b>
                      <Sparkles />
                      {s.before?.total === 8
                        ? t(
                            'أتقنت المهارات الأربع. جرّب قيدًا أصعب.',
                            'All four mastered. Try a harder constraint.',
                          )
                        : s.focus?.map((i) => s.criteria![i].name).join(' · ')}
                    </b>
                    <blockquote dir="auto">{s.before?.marks[s.focus![0]].quote}</blockquote>
                    <p dir="auto">{s.lesson.why}</p>
                    {strongest && (
                      <p>
                        {t('نقطة قوّة عندك', 'Your strength')} · {s.criteria![strongest.criterionId].name}
                      </p>
                    )}
                    <details>
                      <summary>{t('ليش اخترنا هذا التدريب؟', 'Why this exercise?')}</summary>
                      {s.focus?.map((i) => (
                        <p key={i}>{s.before!.marks[i].reason}</p>
                      ))}
                      <b>
                        {s.sample
                          ? t('قاعدة التدريب', 'Practice rule')
                          : t('من الخبرة المعتمدة', 'Reviewed experience')}
                      </b>
                      <p dir="auto">{s.source}</p>
                      <p dir="auto">{s.exception}</p>
                    </details>
                  </div>
                  <div className="stack">
                    <b>{t('مثال توضيحي مولّد', 'Generated example')}</b>
                    <p dir="auto">{s.lesson.example}</p>
                  </div>
                </>
              )}
              {phase === 'feedback' && (
                <div className="clinic-note" dir="auto">
                  {s?.feedback}
                </div>
              )}
              {step === 2 && (
                <p>
                  {t(
                    'استخدم مثالًا مختلفًا. سنقيس نفس المهارات دون تلميحات.',
                    'Use a different example. The same skills are assessed without hints.',
                  )}
                </p>
              )}
              <div className="clinic-prompt" dir="auto" lang={textLang}>
                {prompt}
              </div>
              <label className="stack">
                {t('إجابتك', 'Your answer')}
                <textarea
                  key={s?.seq ?? d.offline}
                  dir="auto"
                  rows={4}
                  value={d.answer}
                  maxLength={2000}
                  disabled={wait}
                  onChange={(e) => update({ answer: e.target.value })}
                  placeholder={t('اكتب بكلماتك…', 'In your own words…')}
                />
              </label>
              <div className="line">
                <small>
                  {t(
                    'راجع النص قبل الاعتماد. لا يمكن تعديل الإجابة بعد إرسالها.',
                    'Review the text first. Submitted answers are locked.',
                  )}
                </small>
                {!wait && (
                  <div className="actions">
                    <Listen lang={textLang} text={prompt} />
                    {!offline && (
                      <Dictate
                        key={s?.seq}
                        lang={textLang}
                        add={(v) =>
                          set((old) => ({ ...old, answer: (old.answer + ' ' + v).trim().slice(0, 2000) }))
                        }
                      />
                    )}
                  </div>
                )}
              </div>
              {actions}
            </>
          )}
          {finish && (
            <button className="plain" onClick={() => ask(true)}>
              <Trash2 />
              {t('إنهاء الجلسة', 'End session')}
            </button>
          )}
        </div>
      </div>
      {confirm && (
        <Dialog title={t('مسح بيانات هذا الجهاز؟', 'Clear this session?')} close={() => ask(false)}>
          <p>
            {t(
              'تُمسح مسودات هذا التبويب وتقدّمك. احتفظ بالخطة أو الرابط الخاص أولًا. تبقى الإحصاءات التي وافقت عليها.',
              'Clears drafts and progress for this tab. Save your plan or private link first. Consented statistics remain.',
            )}
          </p>
          <button className="solid" onClick={end}>
            {t('مسح وإنهاء', 'Clear and exit')}
          </button>
          <button className="plain" onClick={() => ask(false)}>
            {t('إلغاء', 'Cancel')}
          </button>
        </Dialog>
      )}
    </section>
  );
}

function Evidence({ s, lang }: { s: Screen; lang: Lang }) {
  const t = translate(lang);
  return (
    <div className="stack">
      {s.criteria?.map((c, i) => {
        const before = s.before!.marks[i],
          after = s.after?.marks[i];
        return (
          <details className="clinic-proof" key={i} open={i === 0}>
            <summary>
              {c.name}{' '}
              <bdi>
                {before.score ?? '—'} {after ? ' → ' + (after.score ?? '—') : ''}
              </bdi>
            </summary>
            <div className="stack">
              {[before, after].map(
                (m, j) =>
                  m && (
                    <div key={j}>
                      <b>
                        {j ? t('بعد', 'After') : t('قبل', 'Before')} ·{' '}
                        {m.needsReview ? t('بحاجة للمراجعة', 'Review needed') : m.score + ' / 2'}
                      </b>
                      {m.quote && <blockquote dir="auto">{m.quote}</blockquote>}
                      <p dir="auto">{m.reason}</p>
                      {m.missing && <p dir="auto">{m.missing}</p>}
                    </div>
                  ),
              )}
              <small>
                {t('الإتقان', 'Mastery')} · {c.two}
              </small>
            </div>
          </details>
        );
      })}
    </div>
  );
}
function Result({
  s,
  lang,
  draft,
  edit,
}: {
  s: Screen;
  lang: Lang;
  draft: string;
  edit: (v: string) => void;
}) {
  const t = translate(lang),
    n = s.difference!,
    Icon = n > 0 ? ArrowUpRight : n < 0 ? ArrowDownRight : Minus;
  const [message, notice] = useState(''),
    [reason, set] = useState(''),
    [revoked, revoke] = useState(() => read('athar:revoked:' + s.sid, false));
  const url = s.returnKey && !revoked ? location.origin + location.pathname + '#return=' + s.returnKey : '';
  const names = s.criteria!.filter((_, i) => s.after!.marks[i].score! < 2).map((c) => c.name);
  const report = () =>
    [
      s.title,
      s.version,
      t('أداء مستقل قبل وبعد', 'Independent performance before and after'),
      label(s.before!.total) + ' → ' + label(s.after!.total),
      s.first,
      s.last,
      ...s.criteria!.map((c, i) =>
        [
          c.name,
          ...[s.before!, s.after!].map((a) => {
            const m = a.marks[i];
            return [m.score + ' / 2', m.quote, m.reason, m.missing].join(' · ');
          }),
        ].join('\n'),
      ),
      t('مسودتي بعد التدريب', 'My coached draft'),
      draft,
      s.lesson!.action,
      url,
    ].join('\n\n');
  async function act(op: string) {
    try {
      await clinic(op, { key: s.returnKey, reason });
      if (op === 'revoke') {
        revoke(true);
        store('athar:revoked:' + s.sid, true);
      }
      notice(t('تم استلام طلبك', 'Request received'));
    } catch {
      notice(t('تعذّر إتمام الطلب. تحقّق من الرابط.', 'Request unavailable. Check the link.'));
    }
  }
  return (
    <>
      <div className="clinic-score">
        <div>
          {t('قبل', 'Before')}
          <strong dir="ltr">{label(s.before!.total)}</strong>
        </div>
        <div>
          {t('بعد', 'After')}
          <strong dir="ltr">{label(s.after!.total)}</strong>
        </div>
        <div>
          <Icon />
          <bdi>
            {n > 0 ? '+' : ''}
            {n}
          </bdi>{' '}
          {n === 0 ? t('ثبات', 'Stable') : t('نقاط', 'points')}
        </div>
      </div>
      <p>
        {t(
          'تقدير آلي لأدائك في موقفين. افتح كل مهارة لمراجعة الدليل.',
          'An AI estimate across two tasks. Open each skill to review its evidence.',
        )}
      </p>
      <div className="clinic-note">
        {[1, 0, -1].map((k, i) => {
          const skills = s.criteria!.filter(
            (_, j) => Math.sign(s.after!.marks[j].score! - s.before!.marks[j].score!) === k,
          );
          return skills.length ? (
            <p key={k}>
              <strong>{[t('تحسّن', 'Improved'), t('ثبات', 'Stable'), t('تراجع', 'Declined')][i]}</strong> ·{' '}
              {skills.map((c) => c.name).join('، ')}
            </p>
          ) : null;
        })}
      </div>
      <Evidence s={s} lang={lang} />
      <p>
        {names.length
          ? t('واصل التدريب على ', 'Next focus · ') + names.join('، ')
          : t('حققت معايير الموقف الأربعة.', 'All four criteria met in the second task.')}
      </p>
      <div className="clinic-note stack">
        <b>{t('خطوتك خلال ٤٨ ساعة', 'Your next 48 hours')}</b>
        <p dir="auto">{s.lesson!.action}</p>
      </div>
      <label className="stack">
        {t('مسودة قابلة للتعديل من تدريبك', 'Edit your coached practice draft')}
        <small dir="auto">{s.lesson!.template}</small>
        <textarea dir="auto" rows={4} value={draft} onChange={(e) => edit(e.target.value)} />
      </label>
      {url && (
        <>
          <label className="stack">
            {t(
              'رابط خاص للعودة بعد ٤٨ ساعة. لا تشاركه.',
              'Private 48-hour check-in link. Keep it to yourself.',
            )}
            <input
              className="clinic-input"
              dir="ltr"
              readOnly
              onFocus={(e) => e.target.select()}
              value={url}
            />
          </label>
          <div className="actions">
            <button
              className="plain"
              onClick={() =>
                (navigator.clipboard?.writeText(url) ?? Promise.reject())
                  .then(() => notice(t('نُسخ الرابط', 'Copied')))
                  .catch(() => notice(t('انسخ الرابط يدويًا', 'Copy manually')))
              }
            >
              {t('نسخ الرابط', 'Copy link')}
            </button>
            <button className="plain" onClick={() => act('revoke')}>
              {t('إبطال الرابط', 'Revoke link')}
            </button>
          </div>
          <details>
            <summary>{t('أطلب مراجعة التقييم', 'Request review')}</summary>
            <label>
              {t(
                'اكتب سبب الاعتراض دون معلومات شخصية. يصل هذا النص للفريق.',
                'Explain why without personal details. The team will receive this text.',
              )}
              <textarea maxLength={450} value={reason} onChange={(e) => set(e.target.value)} />
            </label>
            <button className="plain" disabled={!reason.trim()} onClick={() => act('appeal')}>
              {t('إرسال السبب', 'Send reason')}
            </button>
          </details>
        </>
      )}
      <span role="status">{message}</span>
      <button className="solid" onClick={() => download(report())}>
        <Download />
        {t('نزّل خطتي والأدلة', 'Download plan and evidence')}
      </button>
      <small>
        {t(
          'الملف يتضمن إجاباتك. لا تتركه على جهاز مشترك.',
          'Your answers are included. Remove the file from shared devices.',
        )}
      </small>
    </>
  );
}
export function FollowUp({ lang, receipt, exit }: { lang: Lang; receipt: string; exit: () => void }) {
  const t = translate(lang);
  const [status, set] = useState<{ done: boolean; eligible: boolean; due: number; title: string }>(),
    [proof, edit] = useState(''),
    [share, allow] = useState(false),
    [error, fail] = useState(false),
    [busy, wait] = useState(false);
  function load() {
    fail(false);
    clinic<NonNullable<typeof status>>('follow', { key: receipt })
      .then(set)
      .catch(() => fail(true));
  }
  useEffect(load, [receipt]);
  async function send(reply: string) {
    wait(true);
    try {
      await clinic('follow', { key: receipt, reply, proof: share ? scrub(proof) : '', share });
      set({ ...status!, done: true });
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="ath journey">
      <div className="paper stack">
        <h1>{t('متابعة بعد ٤٨ ساعة', '48-hour check-in')}</h1>
        {status && <h2 dir="auto">{status.title}</h2>}
        {error ? (
          <p role="alert">
            {t(
              'تعذّر فتح المتابعة. قد يكون الرابط منتهيًا أو ملغى.',
              'Check-in unavailable. Link may be expired or revoked.',
            )}
          </p>
        ) : !status ? (
          <p role="status">…</p>
        ) : status.done ? (
          <p role="status">{t('تم تسجيل ردّك. شكرًا!', 'Your response was recorded. Thank you!')}</p>
        ) : !status.eligible ? (
          <>
            <p>
              {t('تفتح المتابعة في ', 'Check-in opens ')}
              {new Date(status.due).toLocaleString(lang)}
            </p>
            <button className="plain" onClick={load}>
              {t('تحديث', 'Refresh')}
            </button>
          </>
        ) : (
          <>
            <p>
              {t(
                'هل نفّذت الخطوة التي اتفقت عليها؟ يمكنك الإجابة مرة واحدة.',
                'Did you take your planned step? You can answer once.',
              )}
            </p>
            <label>
              <input type="checkbox" checked={share} onChange={(e) => allow(e.target.checked)} />{' '}
              {t(
                'أوافق على مشاركة مقتطف منقّح مع الفريق للمراجعة (اختياري)',
                'Share a redacted excerpt with the team for review (optional)',
              )}
            </label>
            {share && (
              <label>
                {t(
                  'بدون أسماء أو بيانات اتصال. المسودة تثبت إعدادها فقط.',
                  'Omit names and contact details. A draft only evidences preparation.',
                )}
                <textarea maxLength={650} value={proof} onChange={(e) => edit(e.target.value)} />
              </label>
            )}
            <div className="actions">
              <button className="solid" disabled={busy} onClick={() => send('yes')}>
                {t('نعم، نفّذت', 'Yes')}
              </button>
              <button disabled={busy} className="plain" onClick={() => send('no')}>
                {t('لم أنفّذ', 'Not yet')}
              </button>
            </div>
          </>
        )}
        <button className="plain" onClick={exit}>
          {t('المبادرات', 'Initiatives')}
        </button>
      </div>
    </section>
  );
}
