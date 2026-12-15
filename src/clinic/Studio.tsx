import { useEffect, useState } from 'react';
import { Check, ClipboardList, Download, Mic, RefreshCcw } from 'lucide-react';
import type { Initiative, Lang, Experience } from '../types';
import { Dictate } from '../learn/Access';
import { scrub } from '../learn/personal';
import { clinic, download, linkTo, useCatalog, useStatus } from './client';
import type { Blueprint, Listing, Stats } from './core';
type Team = { token: string; lang: Lang; test: boolean };
type Report = { stats: Stats; queue: { id: string; appeal?: string; proof?: string; review?: string }[] };
type Brief = { topic: string; count: number; pairs: number; intervention: string; question: string };

export function ClinicStudio({
  lang,
  token,
  test,
  initiatives,
  experiences,
}: Team & { initiatives: Initiative[]; experiences: Experience[] }) {
  const t = (a: string, b: string) => (lang === 'ar' ? a : b);
  const [text, set] = useState(''),
    [draft, edit] = useState<Blueprint>(),
    [approved, confirm] = useState(false),
    [waiting, busy] = useState(false),
    [error, fail] = useState(false),
    [source, link] = useState(''),
    [saved, publish] = useState<Listing>();
  const [edition, updated] = useState(0);
  const service = useStatus();
  const published = useCatalog(test, token, edition, true);
  const prompts = [
    t('شو صار، وشو كان القرار الصعب؟', 'What happened and what made the decision hard?'),
    t(
      'شو الإشارة اللي فاتتك؟ شو كنت رح تعمل بشكل مختلف؟',
      'Which signal did you miss? What would you change?',
    ),
    t('شو كانت النتيجة؟ متى ما بتنفع نصيحتك؟', 'What happened next? When would your advice not work?'),
  ];
  useEffect(() => {
    set('');
    edit(undefined);
    confirm(false);
    publish(undefined);
    link('');
    fail(false);
  }, [test, lang]);
  async function reviewCapstone() {
    busy(true);
    fail(false);
    try {
      const proposal = await clinic<Blueprint>('capstone-review', { lang, test }, token);
      link('capstone');
      set([proposal.source, proposal.mistake, proposal.example, proposal.exception].join('\n'));
      publish(undefined);
      change(proposal);
    } catch {
      fail(true);
    } finally {
      busy(false);
    }
  }
  async function submit() {
    busy(true);
    fail(false);
    try {
      if (!draft) edit(await clinic<Blueprint>('draft', { incident: scrub(text), lang, test }, token));
      else {
        const result = await clinic<Listing>(
          'approve',
          {
            lang,
            test,
            approved,
            publishLesson: true,
            sourceId: source.startsWith('experience:') ? '' : source,
            book: draft,
          },
          token,
        );
        publish(result);
        updated((n) => n + 1);
        set('');
        edit(undefined);
        link('');
        confirm(false);
      }
    } catch {
      fail(true);
    } finally {
      busy(false);
    }
  }
  function change(next: Blueprint) {
    edit(next);
    confirm(false);
  }
  return (
    <section className="ath clinic-team stack">
      <div className="line">
        <h1>{t('صمّم مبادرة إلكترونية من الخبرة', 'Build a digital initiative from experience')}</h1>
        <b className="kicker">
          <Mic />
          {test ? t('وضع الاختبار', 'Test mode') : t('مبادرة ميدانية', 'Field initiative')}
        </b>
      </div>
      <p>
        {t(
          'اطلب إذن صاحب الخبرة. استخدم مقتطفًا منقّحًا فقط. يذهب النص إلى Gemini وتظهر القاعدة المعتمدة للمتدرّب.',
          'Get the contributor’s permission. Send only a redacted incident to Gemini. Learners will see the approved rule.',
        )}
      </p>
      {service?.renderLocal && (
        <p role="status" className="clinic-warning">
          {t(
            'المبادرات الجديدة والنتائج محفوظة محليًا. قبل النشر الميداني، تأكد أن ملف SQLite على قرص دائم أو اضبط ATHAR_POSTGRES_URL. قد تؤدي إعادة التشغيل إلى فقدان النتائج وتعطّل روابط المتابعة.',
            'New initiatives and results are local. Before field use, keep SQLite on a persistent disk or set ATHAR_POSTGRES_URL. A restart could otherwise erase results and break check-in links.',
          )}
        </p>
      )}
      {service?.storage === 'practice' && (
        <p role="status" className="clinic-warning">
          {t(
            'التدريب متاح. لنشر المبادرات وحفظ المتابعة اضبط ATHAR_POSTGRES_URL على الخادم.',
            'Practice is available. Set ATHAR_POSTGRES_URL on the server to publish initiatives and record follow-up.',
          )}
        </p>
      )}
      <fieldset className="stack" disabled={waiting}>
        {!draft ? (
          <>
            {!text && !source && (
              <div className="clinic-note stack">
                <b>{t('مشروع تخرّج يحلّ مشكلة حقيقية', 'A graduation project that solves a real problem')}</b>
                <span>{t(
                  'مسودة منقّحة بانتظار مراجعة صاحب الخبرة. فتحها لا ينشرها ولا يرسلها إلى Gemini.',
                  'Redacted draft for contributor review. Opening it does not publish or send it to Gemini.',
                )}</span>
                <button type="button" className="plain" onClick={reviewCapstone}>
                  {t('راجع مسودة مشروع التخرّج', 'Review graduation project draft')}
                </button>
              </div>
            )}
            <label>
              {t(
                'ابدأ بخبرة معتمدة أو مبادرة منشورة (اختياري)',
                'Start from an approved interview or published initiative (optional)',
              )}
              <select
                className="clinic-input"
                value={source}
                onChange={(e) => {
                  const value = e.target.value;
                  link(value);
                  // Never copy contributor metadata, raw facts or the interview transcript.
                  const exp = experiences.find((x) => 'experience:' + x.id === value);
                  const content = exp
                    ? [
                        ...(exp.tacitKnowledge?.goldenRules || []),
                        ...(exp.tacitKnowledge?.earlyWarningSigns || []),
                        ...(exp.tacitKnowledge?.practicalSkills || []),
                      ].join('\n')
                    : initiatives.find((i) => i.id === value)?.experienceContext || '';
                  set(scrub(content).slice(0, 4800));
                }}
              >
                <option value="">{t('مبادرة مستقلة', 'Standalone initiative')}</option>
                {source === 'capstone' && (
                  <option value="capstone">{t('مسودة مشروع التخرّج', 'Graduation project draft')}</option>
                )}
                {experiences.length > 0 && (
                  <optgroup label={t('المقابلات المعتمدة', 'Approved field interviews')}>
                    {experiences.map((x) => (
                      <option key={x.id} value={'experience:' + x.id}>
                        {x.title}
                      </option>
                    ))}
                  </optgroup>
                )}
                {initiatives
                  .filter((i) => i.status === 'published')
                  .map((i) => (
                    <option value={i.id} key={i.id}>
                      {i.title}
                    </option>
                  ))}
              </select>
            </label>
            {source.startsWith('experience:') && (
              <p className="clinic-note">
                {t(
                  'نسخنا القواعد وإشارات التحذير والمهارات فقط. راجع النص واحذف أي تفاصيل شخصية قبل إرساله.',
                  'Only rules, warning signs and skills were copied. Review and remove identifying details before sending.',
                )}
              </p>
            )}
            <ol className="list-decimal ps-6">
              {prompts.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ol>
            <label>
              {t('الحادثة دون أسماء أو معلومات شخصية', 'Incident without personal information')}
              <textarea
                rows={3}
                dir="auto"
                maxLength={4800}
                value={text}
                onChange={(e) => set(e.target.value)}
              />
            </label>
            <Dictate lang={lang} add={(v) => set((s) => (s + ' ' + v).slice(0, 4800))} />
          </>
        ) : (
          <>
            <b>
              {t(
                'صحّح المسودة مع صاحب الخبرة قبل الاعتماد',
                'Correct this draft with the contributor before approval',
              )}
            </b>
            {(['title', 'source', 'exception', 'example', 'mistake'] as const).map((k, i) => (
              <label key={k}>
                {
                  [
                    t('العنوان', 'Title'),
                    t('قاعدة من التجربة', 'Rule'),
                    t('الاستثناء', 'Exception'),
                    t('مثال', 'Example'),
                    t('خطأ شائع', 'Common mistake'),
                  ][i]
                }
                <textarea
                  rows={2}
                  maxLength={i ? 700 : 120}
                  value={draft[k]}
                  onChange={(e) => change({ ...draft, [k]: e.target.value })}
                />
              </label>
            ))}
            {draft.criteria.map((c, i) => (
              <div key={i} className="clinic-note stack">
                {(['name', 'zero', 'one', 'two'] as const).map((k, n) => (
                  <label key={k}>
                    {n === 0
                      ? t('المعيار', 'Criterion') + ' ' + (i + 1)
                      : t('وصف الدرجة ', 'Score ') + (n - 1)}
                    <input
                      className="clinic-input"
                      maxLength={n === 0 ? 90 : 250}
                      value={c[k]}
                      onChange={(e) =>
                        change({
                          ...draft,
                          criteria: draft.criteria.map((v, j) =>
                            j === i ? { ...c, [k]: e.target.value } : v,
                          ),
                        })
                      }
                    />
                  </label>
                ))}
              </div>
            ))}
            {draft.scenarios.map((c, i) => (
              <div className="stack" key={i}>
                {(['task', 'pressure'] as const).map((k) => (
                  <label key={k}>
                    {k === 'task' ? t('الموقف ', 'Scenario ') : t('سؤال الضغط ', 'Pressure question ')}
                    {i + 1}
                    <textarea
                      rows={2}
                      maxLength={k === 'task' ? 700 : 300}
                      value={c[k]}
                      onChange={(e) =>
                        change({
                          ...draft,
                          scenarios: draft.scenarios.map((v, j) =>
                            i === j ? { ...c, [k]: e.target.value } : v,
                          ),
                        })
                      }
                    />
                  </label>
                ))}
              </div>
            ))}
            <button
              className="plain"
              onClick={() => {
                edit(undefined);
                confirm(false);
              }}
            >
              {t('العودة للخبرة', 'Back to incident')}
            </button>
            <label>
              <input type="checkbox" checked={approved} onChange={(e) => confirm(e.target.checked)} />{' '}
              {t(
                'وافق صاحب الخبرة على المحتوى والمعايير وتكافؤ الموقفين وأسئلة الضغط ونشر الأنشطة للمتعلّمين دون نص المقابلة.',
                'Contributor approved the text, criteria, matched tasks, pressure questions and release of these activities without the interview transcript.',
              )}
            </label>
          </>
        )}
        <button
          className="solid"
          disabled={draft ? !approved || service?.storage === 'practice' : text.trim().length < 15}
          onClick={submit}
        >
          {waiting
            ? t('جارٍ التنفيذ…', 'Working…')
            : draft
              ? t('اعتمد وانشر المبادرة', 'Approve and publish initiative')
              : t('اقترح معايير وموقفين', 'Draft criteria and two tasks')}
        </button>
      </fieldset>
      {error && (
        <p role="alert">
          {t(
            'تعذّر إتمام الطلب. راجع الاتصال والمفتاح والحقول وتفرّد المعايير.',
            'Could not complete. Check connection, service key and distinct criteria.',
          )}
        </p>
      )}
      {saved && (
        <p role="status">
          {t('تم حفظ النسخة', 'Edition saved')} · {saved.title} · {saved.version}
        </p>
      )}
      {published.length > 0 && (
        <details>
          <summary>
            {t('المبادرات الإلكترونية المعتمدة', 'Approved digital initiatives')} ({published.length})
          </summary>
          {published.map((p) => (
            <label key={p.id} className="stack">
              {p.title}
              <input
                className="clinic-input"
                dir="ltr"
                readOnly
                onFocus={(e) => e.target.select()}
                value={
                  test
                    ? t('افتح من معاينة المتعلم في وضع الاختبار', 'Open in test learner preview')
                    : linkTo(p.id)
                }
              />
            </label>
          ))}
        </details>
      )}
    </section>
  );
}
export function ClinicReport({ lang, token, test }: Team) {
  const t = (a: string, b: string) => (lang === 'ar' ? a : b);
  const list = useCatalog(test, token);
  const [id, select] = useState(''),
    [report, load] = useState<Report>(),
    [brief, set] = useState<Brief>(),
    [refresh, update] = useState(0),
    [err, fail] = useState(false),
    [busy, wait] = useState(false);
  useEffect(() => {
    let active = true;
    load(undefined);
    set(undefined);
    fail(false);
    clinic<Report>('report', { test, id }, token)
      .then((x) => {
        if (active) load(x);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [id, token, test, refresh, lang]);
  const r = report?.stats;
  async function action(row?: string, act?: string) {
    fail(false);
    wait(true);
    try {
      if (row) {
        await clinic('review', { id: row, test, action: act }, token);
        update((v) => v + 1);
      } else set(await clinic<Brief>('brief', { id, test, lang }, token));
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  const metrics = r
    ? [
        [t('جلسات بموافقة', 'Consented sessions'), r.sessions],
        [t('قياسات مزدوجة', 'Paired'), r.pairs],
        [t('غير مكتمل', 'Incomplete'), r.missing],
        [t('تحسّن', 'Improved'), r.up],
        [t('ثبات', 'Stable'), r.same],
        [t('تراجع', 'Declined'), r.down],
        [t('متوسط فرق النقاط', 'Mean point change'), r.mean ?? '—'],
        [t('مؤهلة للمتابعة', 'Eligible'), r.eligible],
        [t('لم يردّ', 'No reply'), r.eligible - r.responded],
        [t('ردّوا من المؤهلين', 'Replies / eligible'), r.responded + ' / ' + r.eligible],
        [t('أبلغوا بالتنفيذ من الردود', 'Reported completion / replies'), r.yes + ' / ' + r.responded],
        [t('لم ينفّذوا', 'Did not act'), r.responded - r.yes],
        [t('أرفقوا مقتطفًا', 'Submitted excerpt'), r.attached],
        [t('مقتطفات راجعها الفريق', 'Reviewed'), r.reviewed],
        [t('دليل يدعم الخطوة', 'Supporting excerpt'), r.supported],
      ]
    : [];
  const exportText = [
    test ? t('اختبار', 'Test') : t('ميداني', 'Field'),
    list.find((p) => p.id === id)?.title || t('كل المبادرات', 'All initiatives'),
    ...metrics.map((m) => m.join(' · ')),
    ...(r?.top || []).map((m) => m.join(' · ')),
    brief?.topic,
    brief?.intervention,
    brief?.question,
    t(
      'بيانات جلسات. لا تثبت أثرًا سببيًا أو توظيفًا.',
      'Session data. Does not demonstrate causation or employment.',
    ),
  ].join('\n');
  return (
    <section className="ath clinic-team stack">
      <div className="line">
        <h2>
          {t('أثر المبادرات التطبيقية', 'Applied initiative outcomes')} ·{' '}
          {test ? t('اختبار', 'Test') : t('ميداني', 'Field')}
        </h2>
        <button className="plain" disabled={busy} onClick={() => update((v) => v + 1)}>
          <RefreshCcw />
          {t('تحديث', 'Refresh')}
        </button>
      </div>
      <label>
        {t('المبادرة وإصدارها', 'Initiative and edition')}
        <select
          disabled={busy}
          className="clinic-input"
          value={id}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">{t('كل المبادرات', 'All initiatives')}</option>
          {list.map((p) => (
            <option key={p.id} value={p.id}>
              {!p.learning && t('مقابلة سابقة · ', 'Earlier interview · ')}
              {p.title} · {p.version.slice(0, 6)}
            </option>
          ))}
        </select>
      </label>
      <p>
        {t(
          'نحسب جلسات آخر ٩٠ يومًا. قد يشارك الشخص أكثر من مرة. فرق الأداء تقدير آلي من ٨ نقاط. المتابعة إفادة ذاتية.',
          'Sessions in the last 90 days may include repeat visits. Performance is an AI estimate out of 8. Follow-up is self-reported.',
        )}
      </p>
      {err && <p role="alert">{t('تعذّر تنفيذ الطلب. حاول مجددًا.', 'Request failed. Retry.')}</p>}
      {r && (
        <>
          <div className="clinic-metrics">
            {metrics.map(([label, value]) => (
              <div key={label}>
                <b dir="ltr">{value}</b>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <h3>{t('المهارات التي تحتاج تدريبًا إضافيًا', 'Skills needing more practice')}</h3>
          {r.top.map(([skill, n]) => (
            <div key={skill} className="line">
              <span>{skill}</span>
              <bdi>
                {n} / {r.pairs}
              </bdi>
            </div>
          ))}
          <div className="actions">
            <button
              className="solid"
              disabled={busy || r.pairs < 5 || !(r.top[0]?.[1] >= 3)}
              onClick={() => action()}
            >
              <ClipboardList />
              {t('اقترح تدخّلًا للمجتمع', 'Suggest an intervention')}
            </button>
            <button className="plain" onClick={() => download(exportText, 'ATHAR-brief.txt')}>
              <Download />
              {t('تصدير الملخص', 'Export summary')}
            </button>
          </div>
          {!(r.pairs >= 5 && r.top[0]?.[1] >= 3) && (
            <small>
              {t(
                'يتطلّب الاقتراح ٥ قياسات مكتملة على الأقل وفجوة مشتركة في ٣ جلسات.',
                'Suggestions require at least five paired sessions and three with a shared gap.',
              )}
            </small>
          )}
          {brief && (
            <div className="clinic-note">
              <b>
                {brief.topic} ·{' '}
                <bdi>
                  {brief.count} / {brief.pairs}
                </bdi>
              </b>
              <p>{brief.intervention}</p>
              <p>{brief.question}</p>
            </div>
          )}
          {report!.queue.map((row) => (
            <div key={row.id} className="clinic-note stack">
              {row.appeal && (
                <>
                  <b>{t('طلب مراجعة', 'Review request')}</b>
                  <p dir="auto">{row.appeal}</p>
                  <button className="plain" disabled={busy} onClick={() => action(row.id, 'acknowledge')}>
                    {t('تأكيد الاطلاع وحذف النص', 'Acknowledge and erase text')}
                  </button>
                </>
              )}
              {row.proof && !row.review && (
                <>
                  <b>
                    {t(
                      'مقتطف اختياري، لا يثبت التنفيذ وحده',
                      'Shared excerpt, not proof of execution on its own',
                    )}
                  </b>
                  <p dir="auto">{row.proof}</p>
                  <div className="actions">
                    <button className="plain" disabled={busy} onClick={() => action(row.id, 'supports')}>
                      <Check />
                      {t('يدعم خطوة ملموسة', 'Supports a concrete step')}
                    </button>
                    <button className="plain" disabled={busy} onClick={() => action(row.id, 'unclear')}>
                      {t('غير كافٍ', 'Insufficient')}
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </>
      )}
    </section>
  );
}
