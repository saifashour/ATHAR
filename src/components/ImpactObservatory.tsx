import {ClinicReport} from '../clinic/Studio';
import {summary,isFollow} from '../learn/impact';
import {evidence} from '../learn/model';
import { useState } from 'react';
import type { I18nDict } from '../i18n.ts';
import { atharApi } from '../services/api.ts';
import type { Experience, ImpactChain, Initiative, Lang, LearnerSession } from '../types.ts';
import { buildLineageGraph } from '../utils/atharLogic.ts';

interface ImpactObservatoryProps {
  testMode:boolean;
  lang: Lang;
  t: I18nDict;
  canAccessExecutor: boolean;
  authToken: string | null;
  experiences: Experience[];
  initiatives: Initiative[];
  sessions: LearnerSession[];
  impactChains: ImpactChain[];
  onToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function ImpactObservatory({
  testMode,lang,
  t,
  canAccessExecutor,
  authToken,
  experiences,
  initiatives,
  sessions: allSessions,
  impactChains,
  onToast,
}: ImpactObservatoryProps) {
  const report=summary(allSessions,Date.now());
  const sessions=allSessions.filter(s=>!isFollow(s));
  const isAr = lang === 'ar';
  const tr=(a:string,b:string)=>isAr?a:b;
  const showGap=(session:LearnerSession)=>{
    const v=evidence(session.identifiedGap);
    if(!v)return session.identifiedGap;
    return tr('قبل ','Before ')+v.before+'% · '+tr('بعد ','After ')+v.after+'% · '+(v.left.join(' / ')||tr('لا أخطاء بعدية','No transfer errors'));
  };
  const pubCount = initiatives.filter((i) => i.status === 'published').length;
  const graph = buildLineageGraph(experiences, initiatives, impactChains);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisText, setAnalysisText] = useState<string | null>(null);

  const handleRunAnalyzer = async () => {
    if (!authToken) return;
    if (sessions.length === 0) {
      onToast(
        isAr
          ? 'لا توجد بيانات تعلم حقيقية كافية للتحليل بعد.'
          : 'Not enough real learner data to analyze yet.',
        'warning'
      );
      return;
    }

    setAnalyzing(true);
    try {
      const res = await atharApi.analyzeLearning(authToken, { lang, sessions });
      setAnalysisText(res.text);
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذّر تشغيل المحلل.'
            : 'Analyzer failed.',
        'error'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <section className="view-panel space-y-8">
      {canAccessExecutor && authToken && <ClinicReport key={String(testMode)} lang={lang} token={authToken} test={testMode}/>}
      <p>{tr('السجلات السابقة وتمارين الاختيار · مستقلة عن نتائج المبادرات التطبيقية','Legacy and choice exercises · separate from applied initiative results')}</p>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emeraldBrand">
            {t.obsBadge}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-inkLight mt-1">{t.obsTitle}</h1>
        </div>
        {canAccessExecutor && (
          <button
            type="button"
            disabled={analyzing}
            onClick={() => void handleRunAnalyzer()}
            className="self-start sm:self-auto px-5 py-3 rounded-2xl bg-emeraldBrand hover:bg-emerald-400 disabled:opacity-60 text-obsidian font-extrabold text-xs sm:text-sm shadow-glow transition-all"
          >
            {analyzing
              ? isAr
                ? 'جارٍ تحليل البيانات الفعلية...'
                : 'Analyzing real learner data...'
              : t.runAnalyzerBtn}
          </button>
        )}
      </div>

      {/* Real KPI Counters (All Start at 0) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface rounded-2xl p-5 border border-emeraldBrand/15 shadow-card">
          <p className="text-xs font-semibold text-inkMuted">{t.kpiExps}</p>
          <p data-testid="kpi-experiences" className="text-3xl font-extrabold text-emeraldBrand mt-1">
            {experiences.length}
          </p>
        </div>
        <div className="bg-surface rounded-2xl p-5 border border-emeraldBrand/15 shadow-card">
          <p className="text-xs font-semibold text-inkMuted">{t.kpiInits}</p>
          <p data-testid="kpi-initiatives" className="text-3xl font-extrabold text-inkLight mt-1">
            {pubCount}
          </p>
        </div>
        <div className="bg-surface rounded-2xl p-5 border border-emeraldBrand/15 shadow-card">
          <p className="text-xs font-semibold text-inkMuted">{t.kpiLearners}</p>
          <p data-testid="kpi-learners" className="text-3xl font-extrabold text-inkLight mt-1">
            {sessions.length}
          </p>
        </div>
        <div className="bg-surface rounded-2xl p-5 border border-emeraldBrand/15 shadow-card">
          <p className="text-xs font-semibold text-inkMuted">{t.kpiTransfers}</p>
          <p data-testid="kpi-transfers" className="text-3xl font-extrabold text-amber-400 mt-1">
            {impactChains.length}
          </p>
        </div>
      </div>

      <section className="bg-surface rounded-3xl p-6 border border-emeraldBrand/15 space-y-4">
        <h2 className="font-bold text-xl text-inkLight">{tr('فجوات المهارات','Skill gaps')}</h2>
        <p className="text-inkMuted">{tr('جلسات تكيّفية مكتملة ضمن السجلات المحمّلة','Completed adaptive sessions in loaded records')} · {report.assessed}</p>
        {report.n>0&&<>
        <div className="grid gap-3 sm:grid-cols-3">{[[tr('قبل التدريب','Before'),report.before],[tr('موقف جديد','Transfer'),report.after],[tr('أخطاء أولية صُحّحت','Initial misses corrected'),report.closure]].map(([name,value])=><div key={name} className="bg-obsidian rounded-xl p-4 text-inkLight">{name}<strong className="block text-emeraldBrand text-2xl">{value===null?tr('لا تنطبق','N/A'):value+'%'}</strong></div>)}</div>
        <p className="text-inkLight">{tr('الأسئلة المتناظرة','Matched skill pairs')} · {report.n} · {tr('تصحيح الأخطاء','Corrections')} <bdi>{report.fixed}/{report.gaps}</bdi></p>
        {report.top.length>0&&<><h3 className="font-bold text-inkLight">{tr('أكثر المهارات التي بقيت بحاجة إلى تدريب','Most frequent outstanding skills')}</h3><ul>{report.top.map(([skill,num])=><li key={skill} className="text-inkLight"><bdi>{skill}</bdi> · {num}</li>)}</ul></>}
        <p className="text-inkLight">{tr('متابعة ٤٨ ساعة حسب إفادة المشاركين','Self-reported 48-hour follow-up')} · {tr('الجلسات المستحقة','Eligible')} {report.eligible} · {tr('الردود','Replies')} {report.responded} · {tr('نفّذوا خطوة','Took action')} {report.applied}</p>
        </>}
        <small className="text-inkMuted">{tr('الأرقام تخصّ الجلسات ضمن حدّ التحميل الحالي (١٠٠ سجل). قد يشارك الشخص أكثر من مرة. لا يُعدّ عدم الرد إخفاقًا.','Counts refer to sessions within the 100-record load limit. One person can participate twice. Missing replies are not failures.')}</small>
      </section>
      {/* Interactive SVG Impact Lineage Map */}
      <div className="bg-surface rounded-3xl p-6 border border-emeraldBrand/15 shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-extrabold text-inkLight text-base">{t.lineageTitle}</h2>
          <span className="text-xs text-inkMuted">{t.lineageSub}</span>
        </div>
        <div className="w-full overflow-x-auto bg-obsidian rounded-2xl border border-emeraldBrand/15 p-4 min-h-[220px] flex items-center justify-center">
          {experiences.length === 0 && initiatives.length === 0 ? (
            <p className="text-xs text-inkMuted text-center py-8">
              {isAr
                ? 'ستظهر هنا خريطة السلالة المعرفية التفاعلية تلقائياً فور اعتماد أول خبرة بشرية وبناء مبادرتها.'
                : 'The interactive impact lineage map will render here automatically once the first experience and initiative are created.'}
            </p>
          ) : (
            <svg viewBox={`0 0 740 ${graph.height}`} className="w-full min-w-[640px] h-auto">
              {graph.initNodes.map((n) =>
                n.fromExpY !== null ? (
                  <path
                    key={`edge-exp-${n.id}`}
                    d={`M 200 ${n.fromExpY} C 240 ${n.fromExpY}, 240 ${n.y}, 280 ${n.y}`}
                    stroke="var(--brand)"
                    strokeWidth="2"
                    fill="none"
                  />
                ) : null
              )}
              {graph.chainNodes.map((n) =>
                n.fromInitY !== null ? (
                  <path
                    key={`edge-init-${n.id}`}
                    d={`M 460 ${n.fromInitY} C 500 ${n.fromInitY}, 500 ${n.y}, 540 ${n.y}`}
                    stroke="#ad671e"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                    fill="none"
                  />
                ) : null
              )}

              {graph.expNodes.map((n) => (
                <g key={n.id}>
                  <rect x="20" y={n.y - 18} width="180" height="36" rx="12" fill="var(--brand)" />
                  <text
                    x="110"
                    y={n.y + 4}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="11"
                    fontWeight="800"
                  >
                    {n.label}
                  </text>
                </g>
              ))}

              {graph.initNodes.map((n) => (
                <g key={n.id}>
                  <rect
                    x="280"
                    y={n.y - 18}
                    width="180"
                    height="36"
                    rx="12"
                    fill="var(--tint)"
                    stroke="var(--brand)"
                    strokeWidth="1.5"
                  />
                  <text
                    x="370"
                    y={n.y + 4}
                    textAnchor="middle"
                    fill="var(--ink)"
                    fontSize="11"
                    fontWeight="700"
                  >
                    {n.label}
                  </text>
                </g>
              ))}

              {graph.chainNodes.map((n) => (
                <g key={n.id}>
                  <rect
                    x="540"
                    y={n.y - 18}
                    width="180"
                    height="36"
                    rx="12"
                    fill="#fff2dd"
                    stroke="#ad671e"
                    strokeWidth="1.5"
                  />
                  <text
                    x="630"
                    y={n.y + 4}
                    textAnchor="middle"
                    fill="#6f3909"
                    fontSize="11"
                    fontWeight="700"
                  >
                    {n.label}
                  </text>
                </g>
              ))}
            </svg>
          )}
        </div>
      </div>

      {/* AI Community Learning Analysis Output */}
      {analysisText && (
        <div className="bg-surface rounded-3xl p-6 border-2 border-amber-500/40 shadow-card space-y-4">
          <h3 className="font-extrabold text-amber-300 text-base">
            {isAr
              ? 'تقرير التعلم المجتمعي المستمر (بيانات فعلية)'
              : 'Continuous Community Learning Report (Real Data)'}
          </h3>
          <div className="text-sm text-inkLight leading-relaxed whitespace-pre-line">
            {analysisText}
          </div>
        </div>
      )}

      {/* Only team members see legacy individual rows. */}
      {canAccessExecutor&&<div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-surface rounded-3xl p-6 border border-emeraldBrand/15 shadow-card space-y-4">
          <h3 className="font-extrabold text-inkLight text-sm">{t.chainsListTitle}</h3>
          <div className="space-y-3">
            {impactChains.length === 0 ? (
              <p className="text-xs text-inkMuted py-6 text-center">
                {isAr
                  ? 'لا توجد سلاسل انتقال أثر مسجلة بعد.'
                  : 'No impact transfer chains recorded yet.'}
              </p>
            ) : (
              impactChains.map((c) => (
                <div
                  key={c.id}
                  className="p-3.5 rounded-2xl bg-obsidian border border-emeraldBrand/15 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-bold text-inkLight">
                    <span>{canAccessExecutor?c.fromLearner+' / '+c.toRecipient:tr('مشاركة مبادرة','Initiative share')}</span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] ${
                        c.opened
                          ? 'bg-emeraldBrand/20 text-emeraldBrand'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {c.opened
                        ? isAr
                          ? 'فُتح الرابط'
                          : 'Opened'
                        : isAr
                          ? 'تم التمرير'
                          : 'Shared'}
                    </span>
                  </div>
                  <p className="text-inkMuted">{c.initiativeTitle}</p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-surface rounded-3xl p-6 border border-emeraldBrand/15 shadow-card space-y-4">
          <h3 className="font-extrabold text-inkLight text-sm">{t.sessionsListTitle}</h3>
          <div className="space-y-3">
            {sessions.length === 0 ? (
              <p className="text-xs text-inkMuted py-6 text-center">
                {isAr
                  ? 'لا توجد جلسات تعلم أو فجوات مرصودة بعد.'
                  : 'No real learner sessions recorded yet.'}
              </p>
            ) : (
              sessions.map((s) => (
                <div
                  key={s.id}
                  className="p-3.5 rounded-2xl bg-obsidian border border-emeraldBrand/15 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-bold text-inkLight">
                    <span>{s.initiativeTitle}</span>
                    <span className="text-emeraldBrand">{s.score}%</span>
                  </div>
                  <p className="text-inkMuted">
                    {isAr ? 'الفجوة المرصودة:' : 'Observed Gap:'} {showGap(s)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>}
    </section>
  );
}
