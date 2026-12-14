import { useEffect, useState } from 'react';
import { Check, ClipboardList, Download, Mic, RefreshCcw } from 'lucide-react';
import type { Initiative, Lang } from '../types';
import { Dictate } from '../learn/Access';
import { scrub } from '../learn/personal';
import { clinic, download, linkTo, useCatalog, useStatus } from './client';
import type { Blueprint, Listing, Stats } from './core';
type Team = { token: string; lang: Lang; test: boolean };
type Report = { stats: Stats; queue: { id: string; appeal?: string; proof?: string; review?: string }[] };
type Brief = { topic: string; count: number; pairs: number; intervention: string; question: string };

export function ClinicStudio({ lang, token, test, initiatives }: Team & { initiatives: Initiative[] }) {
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
  const published = useCatalog(test, token, edition);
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
  async function submit() {
    busy(true);
    fail(false);
    try {
      if (!draft) edit(await clinic<Blueprint>('draft', { incident: scrub(text), lang, test }, token));
      else {
        const result = await clinic<Listing>(
          'approve',
          { lang, test, approved, sourceId: source, book: draft },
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
        <h2>{t('حوّل خبرتك لمقابلة', 'Turn your experience into an interview')}</h2>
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
            'المقابلات والنتائج محفوظة محليًا. قبل النشر الميداني، تأكد أن ملف SQLite على قرص دائم أو اضبط ATHAR_POSTGRES_URL. قد تؤدي إعادة التشغيل إلى فقدان النتائج وتعطّل روابط المتابعة.',
            'Interviews and results are local. Before field use, keep SQLite on a persistent disk or set ATHAR_POSTGRES_URL. A restart could otherwise erase results and break check-in links.',
          )}
        </p>
      )}
      {service?.storage === 'practice' && (
        <p role="status" className="clinic-warning">
          {t(
            'التدريب متاح. لنشر المقابلات وحفظ المتابعة اضبط ATHAR_POSTGRES_URL على الخادم.',
            'Practice is available. Set ATHAR_POSTGRES_URL on the server to publish field interviews and record follow-up.',
          )}
        </p>
      )}
      <fieldset className="stack" disabled={waiting}>
        {!draft ? (
          <>
            <label>
              {t('اربطها بمبادرة منشورة (اختياري)', 'Link a published initiative (optional)')}
              <select
                className="clinic-input"
                value={source}
                onChange={(e) => {
                  const selected = initiatives.find((i) => i.id === e.target.value);
                  link(e.target.value);
                  set(selected?.experienceContext?.slice(0, 4800) || '');
                }}
              >
                <option value="">{t('مبادرة مستقلة', 'Standalone initiative')}</option>
                {initiatives
                  .filter((i) => i.status === 'published')
                  .map((i) => (
                    <option value={i.id} key={i.id}>
                      {i.title}
                    </option>
                  ))}
              </select>
            </label>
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
                'وافق صاحب الخبرة على المحتوى والمعايير وتكافؤ الموقفين وأسئلة الضغط ونشر هذه النسخة.',
                'Contributor approved the text, criteria, matched tasks, pressure questions and release of this edition.',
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
              ? t('اعتمد وانشر المقابلة', 'Approve and publish interview')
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
            {t('روابط المقابلات', 'Interview links')} ({published.length})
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
          {t('أثر المقابلات', 'Interview outcomes')} · {test ? t('اختبار', 'Test') : t('ميداني', 'Field')}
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
