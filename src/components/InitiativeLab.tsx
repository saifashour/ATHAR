import { useState } from 'react';
import type { I18nDict } from '../i18n.ts';
import { atharApi } from '../services/api.ts';
import type { Experience, Initiative, Lang, ResearchSource } from '../types.ts';
import { buildTrackedInitiativeUrl, getCategoryLabel } from '../utils/atharLogic.ts';

interface InitiativeLabProps {
  lang: Lang;
  t: I18nDict;
  authToken: string;
  experiences: Experience[];
  initiatives: Initiative[];
  autoResearchExperienceId: string | null;
  onClearAutoResearch: () => void;
  onGoToInterview: () => void;
  onSaveInitiative: (init: Initiative) => Promise<void>;
  onPublishInitiative: (id: string) => Promise<void>;
  onPreviewInitiative: (id: string) => void;
  onCopyText: (text: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function InitiativeLab({
  lang,
  t,
  authToken,
  experiences,
  initiatives,
  autoResearchExperienceId,
  onClearAutoResearch,
  onGoToInterview,
  onSaveInitiative,
  onPublishInitiative,
  onPreviewInitiative,
  onCopyText,
  onToast,
}: InitiativeLabProps) {
  const isAr = lang === 'ar';
  const [activeExp, setActiveExp] = useState<Experience | null>(null);
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);
  const [researchResult, setResearchResult] = useState<{
    summary: string;
    sources: ResearchSource[];
  } | null>(null);

  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [generatedInitId, setGeneratedInitId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);

  const runResearch = async (exp: Experience) => {
    setActiveExp(exp);
    setResearchLoading(true);
    setResearchError(null);
    setResearchResult(null);
    setGenError(null);
    setGeneratedInitId(null);

    const otherExps = experiences
      .filter((e) => e.id !== exp.id)
      .map((e) => `- ${e.title}: ${(e.tacitKnowledge?.goldenRules || []).join('; ')}`)
      .join('\n');

    try {
      const res = await atharApi.runCommunityResearch(authToken, {
        lang,
        experience: exp,
        otherExperiencesSummary: otherExps,
      });
      setResearchResult(res);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذّر إتمام البحث الموثّق.'
            : 'Grounded research failed.';
      setResearchError(msg);
      onToast(msg, 'error');
    } finally {
      setResearchLoading(false);
    }
  };

  // Trigger automatic research when arriving directly after approving an experience
  if (autoResearchExperienceId && !researchLoading && activeExp?.id !== autoResearchExperienceId) {
    const found = experiences.find((e) => e.id === autoResearchExperienceId);
    if (found) {
      onClearAutoResearch();
      void runResearch(found);
    }
  }

  const handleGenerateInitiative = async () => {
    if (!activeExp || !researchResult) return;
    setGenerating(true);
    setGenError(null);
    setGeneratedInitId(null);

    try {
      const res = await atharApi.generateInitiative(authToken, {
        lang,
        experience: activeExp,
        researchSummary: researchResult.summary,
      });
      const built = res.initiative;
      const newInit: Initiative = {
        id: `init_${Date.now()}`,
        status: 'pending_review',
        lang,
        createdAt: Date.now(),
        sourceExperienceId: activeExp.id,
        sourceExperienceTitle: activeExp.title,
        contributorName: activeExp.contributorName,
        experienceContext:
          (activeExp.tacitKnowledge?.goldenRules || []).join(' | ') ||
          activeExp.facts?.context ||
          '',
        researchSources: researchResult.sources || [],
        title: built.title,
        targetAudience: built.targetAudience,
        communityNeedAddressed: built.communityNeedAddressed,
        justification: built.justification,
        components: (built.components || []).slice(0, 5),
      };

      await onSaveInitiative(newInit);
      setGeneratedInitId(newInit.id);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذّر توليد المبادرة.'
            : 'Initiative generation failed.';
      setGenError(msg);
      onToast(msg, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handlePublish = async (id: string) => {
    setPublishingId(id);
    try {
      await onPublishInitiative(id);
    } finally {
      setPublishingId(null);
    }
  };

  const pendingCount = initiatives.filter((i) => i.status === 'pending_review').length;

  return (
    <section className="view-panel space-y-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-emeraldBrand">
          {t.labBadge}
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-inkLight mt-1">{t.labTitle}</h1>
        <p className="text-sm text-inkMuted mt-1">{t.labSub}</p>
      </div>

      {/* STEP A: Approved Experiences */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold text-inkLight text-base">{t.labExpsHeading}</h2>
          <span className="px-2.5 py-1 rounded-lg bg-emeraldBrand/15 text-emeraldBrand text-xs font-bold">
            {experiences.length}
          </span>
        </div>

        {experiences.length === 0 ? (
          <div className="bg-surface rounded-3xl p-10 border border-dashed border-emeraldBrand/25 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-emeraldBrand/15 text-emeraldBrand flex items-center justify-center text-xl">
              ✦
            </div>
            <h3 className="text-base sm:text-lg font-extrabold text-inkLight">
              {isAr ? 'لا توجد خبرات بشرية معتمدة بعد' : 'No approved human experiences yet'}
            </h3>
            <p className="text-xs sm:text-sm text-inkMuted max-w-md mx-auto leading-relaxed">
              {isAr
                ? 'ابدأ بإدخال أول مقابلة ميدانية في استوديو الفريق التطوعي لتظهر هنا جاهزة للبحث وبناء المبادرات.'
                : 'Start by capturing your first field interview in the Volunteer Studio to see it here.'}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onGoToInterview}
                className="px-5 py-2.5 rounded-2xl bg-emeraldBrand hover:bg-emerald-400 text-obsidian text-xs font-extrabold transition-all"
              >
                {isAr ? 'الانتقال لإدخال مقابلة ميدانية' : 'Go to Field Interview Studio'}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {experiences.map((e) => (
              <div
                key={e.id}
                className="bg-surface rounded-2xl p-5 border border-emeraldBrand/15 shadow-card flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-emeraldBrand">
                    {e.field || e.domain || ''}
                  </span>
                  <h3 className="font-extrabold text-inkLight text-sm">{e.title}</h3>
                  <p className="text-xs text-inkMuted line-clamp-2">{e.facts?.context || ''}</p>
                </div>
                <button
                  type="button"
                  disabled={researchLoading}
                  onClick={() => void runResearch(e)}
                  className="w-full py-2.5 rounded-xl bg-emeraldBrand/15 hover:bg-emeraldBrand text-emeraldBrand hover:text-obsidian disabled:opacity-60 font-bold text-xs transition-all"
                >
                  {isAr
                    ? 'تشغيل البحث الموثّق وبناء المبادرة ←'
                    : 'Run Grounded Research & Build →'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* STEP B: Grounded Community Research Output */}
      {(researchLoading || researchResult || researchError) && activeExp && (
        <div className="bg-surface rounded-3xl p-6 sm:p-8 border border-emeraldBrand/25 shadow-card space-y-5">
          {researchLoading ? (
            <div className="flex items-center gap-3 text-emeraldBrand">
              <div className="w-5 h-5 border-2 border-emeraldBrand border-t-transparent rounded-full animate-spin" />
              <span className="font-bold text-sm">
                {isAr
                  ? 'جارٍ إجراء بحث مجتمعي حقيقي عبر Google Search وربط الخبرات المعتمدة...'
                  : 'Running Google Search grounded community research & linking approved experiences...'}
              </span>
            </div>
          ) : researchError ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-red-400 font-bold">{researchError}</p>
              <button
                type="button"
                onClick={() => void runResearch(activeExp)}
                className="px-4 py-2 rounded-xl bg-red-500/20 text-red-300 text-xs font-bold hover:bg-red-500/30"
              >
                {t.retryBtn}
              </button>
            </div>
          ) : (
            researchResult && (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-emeraldBrand/15">
                  <div>
                    <span className="text-xs font-bold text-emeraldBrand">
                      {isAr
                        ? 'نتائج البحث المجتمعي الموثّق (Google Search)'
                        : 'Grounded Community Needs Research'}
                    </span>
                    <h3 className="text-lg font-extrabold text-inkLight mt-0.5">
                      {activeExp.title}
                    </h3>
                  </div>
                  <span className="px-3 py-1 rounded-xl bg-emeraldBrand/15 text-emeraldBrand text-xs font-bold">
                    {researchResult.sources.length}{' '}
                    {isAr ? 'مصادر موثّقة' : 'Verified Sources'}
                  </span>
                </div>

                <div className="text-inkLight leading-relaxed whitespace-pre-line text-sm bg-obsidian p-5 rounded-2xl border border-emeraldBrand/15">
                  {researchResult.summary}
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-extrabold text-emeraldBrand">
                    {isAr ? 'المصادر القابلة للتحقق:' : 'Verifiable Sources:'}
                  </h4>
                  {researchResult.sources.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {researchResult.sources.map((s, idx) => (
                        <a
                          key={idx}
                          href={s.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-obsidian border border-emeraldBrand/25 hover:border-amber-400 text-xs font-semibold text-emeraldBrand transition-all"
                        >
                          <span aria-hidden="true">↗</span>
                          <span className="truncate max-w-[240px]">{s.title}</span>
                        </a>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
                      {isAr
                        ? 'لم يتم إرجاع روابط خارجية مباشرة لهذا الاستعلام، يمكنك المتابعة لتوليد المبادرة من الخبرة المعتمدة.'
                        : 'No external source links returned for this query; you may proceed to generate the initiative.'}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={generating}
                  onClick={handleGenerateInitiative}
                  className="w-full py-3.5 rounded-2xl bg-emeraldBrand hover:bg-emerald-400 disabled:opacity-60 text-obsidian font-extrabold text-sm shadow-glow transition-all"
                >
                  {isAr
                    ? 'توليد المبادرة الرقمية التفاعلية (من الفئات الستة) ←'
                    : 'Generate Playable Interactive Initiative (from 6 Categories) →'}
                </button>
              </>
            )
          )}
        </div>
      )}

      {/* STEP C: Dynamic Initiative Generation Status */}
      {(generating || generatedInitId || genError) && (
        <div className="bg-surface rounded-3xl p-6 sm:p-8 border-2 border-amber-500/40 shadow-card space-y-4">
          {generating ? (
            <div className="flex items-center gap-3 text-amber-300">
              <div className="w-5 h-5 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
              <span className="font-bold text-sm">
                {isAr
                  ? 'جارٍ اختيار أنسب 3 إلى 5 فئات (دروس ذكية، محاكاة، تدريبات، إرشاد، اختبارات، خطط عملية) وبناء المبادرة...'
                  : 'Dynamically selecting 3–5 best categories & building playable initiative...'}
              </span>
            </div>
          ) : genError ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-red-400 font-bold">{genError}</p>
              <button
                type="button"
                onClick={handleGenerateInitiative}
                className="px-4 py-2 rounded-xl bg-red-500/20 text-red-300 text-xs font-bold hover:bg-red-500/30"
              >
                {t.retryBtn}
              </button>
            </div>
          ) : (
            generatedInitId && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-emeraldBrand font-extrabold text-sm">
                  <span className="w-6 h-6 rounded-full bg-emeraldBrand/20 flex items-center justify-center">
                    ✓
                  </span>
                  <span>
                    {isAr
                      ? 'تم بناء المبادرة الرقمية بنجاح! راجعها أدناه واضغط «اعتماد ونشر».'
                      : 'Digital initiative built! Review it in the Approval Queue below and click Approve & Publish.'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onPreviewInitiative(generatedInitId)}
                  className="px-4 py-2 rounded-xl bg-emeraldBrand text-obsidian text-xs font-extrabold"
                >
                  {isAr ? 'معاينة فورية' : 'Preview Now'}
                </button>
              </div>
            )
          )}
        </div>
      )}

      {/* STEP D: Human Review & Approval Queue */}
      <div className="space-y-4 pt-4 border-t border-emeraldBrand/15">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold text-inkLight text-base">{t.labQueueHeading}</h2>
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 text-xs font-bold">
            {pendingCount}
          </span>
        </div>

        {initiatives.length === 0 ? (
          <p className="text-xs text-inkMuted text-center py-6 bg-surface rounded-2xl border border-dashed border-emeraldBrand/20">
            {isAr ? 'لا توجد مبادرات رقمية مولّدة بعد.' : 'No generated digital initiatives yet.'}
          </p>
        ) : (
          <div className="space-y-4">
            {initiatives.map((init) => {
              const isPub = init.status === 'published';
              const publicUrl = buildTrackedInitiativeUrl(
                window.location.origin,
                window.location.pathname,
                init.id
              );
              return (
                <div
                  key={init.id}
                  className={`bg-surface rounded-3xl p-6 border ${
                    isPub ? 'border-emeraldBrand/35' : 'border-amber-500/40'
                  } shadow-card space-y-4`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <span
                        className={`inline-block px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                          isPub
                            ? 'bg-emeraldBrand/20 text-emeraldBrand'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {isPub
                          ? isAr
                            ? 'منشورة في «أريد أن أتعلم»'
                            : 'Published in I Want to Learn'
                          : isAr
                            ? 'بانتظار الاعتماد البشري'
                            : 'Pending Human Review'}
                      </span>
                      <h3 className="text-lg font-extrabold text-inkLight mt-1.5">{init.title}</h3>
                      <p className="text-xs text-inkMuted">
                        {isAr ? 'الفئة المستهدفة:' : 'Target Audience:'} {init.targetAudience}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onPreviewInitiative(init.id)}
                        className="px-4 py-2 rounded-xl bg-surfaceLight hover:bg-emeraldBrand/20 text-inkLight text-xs font-bold transition-all"
                      >
                        {isAr ? 'معاينة وتجربة' : 'Preview'}
                      </button>
                      {!isPub ? (
                        <button
                          type="button"
                          disabled={publishingId === init.id}
                          onClick={() => void handlePublish(init.id)}
                          className="px-4 py-2 rounded-xl bg-emeraldBrand hover:bg-emerald-400 disabled:opacity-60 text-obsidian text-xs font-extrabold transition-all"
                        >
                          {publishingId === init.id
                            ? isAr
                              ? 'جارٍ النشر...'
                              : 'Publishing...'
                            : isAr
                              ? 'اعتماد ونشر في «أريد أن أتعلم»'
                              : 'Approve & Publish'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onCopyText(publicUrl)}
                          className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-obsidian text-xs font-extrabold transition-all"
                        >
                          {isAr ? 'نسخ الرابط العام' : 'Copy Public Link'}
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-inkMuted leading-relaxed">{init.justification}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(init.components || []).map((c, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-obsidian border border-emeraldBrand/20 text-emeraldBrand text-[11px] font-bold"
                      >
                        {getCategoryLabel(c.category, lang)}
                      </span>
                    ))}
                  </div>
                  {init.researchSources && init.researchSources.length > 0 && (
                    <div className="pt-2 border-t border-emeraldBrand/15 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-bold text-inkMuted">
                        {isAr ? 'المصادر الموثّقة:' : 'Cited Sources:'}
                      </span>
                      {init.researchSources.map((s, idx) => (
                        <a
                          key={idx}
                          href={s.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emeraldBrand underline hover:text-amber-300"
                        >
                          {s.title}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
