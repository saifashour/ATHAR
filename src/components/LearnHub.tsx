import {Room,FollowUp} from '../clinic/Room';
import {useCatalog} from '../clinic/client';
import {Follow} from '../learn/Follow';
import {Home,type Tab} from '../learn/Home';
import {ids,catalog} from '../learn/catalog';
import {Journey} from '../learn/Journey';
import {embedded} from '../learn/blueprint';
import { useEffect, useState } from 'react';
import { AdaptiveJourney } from './AdaptiveJourney.tsx';
import { i18n, type I18nDict } from '../i18n.ts';
import { atharApi } from '../services/api.ts';
import type { Initiative, Lang, LearnerSession, MentorMessage } from '../types.ts';
import { getCategoryLabel } from '../utils/atharLogic.ts';
import { initiativeTextFields, applyInitiativeTranslation } from '../utils/initiativeTranslation.ts';

const translationMemory = new Map<string, string[]>();
const translationPending = new Map<string, Promise<string[]>>();
function keyFor(init: Initiative, lang: Lang, testMode: boolean): string {
  return JSON.stringify([testMode, init.id, lang, initiativeTextFields(init)]);
}

async function getInitiativeTranslation(init: Initiative, lang: Lang, testMode: boolean, authToken: string | null): Promise<string[]> {
  if (init.lang === lang) return initiativeTextFields(init);
  const key = keyFor(init, lang, testMode);
  const storageKey = 'athar-translation-v1:' + init.id + ':' + lang;
  const isPublic = !testMode && init.status === 'published';
  const remember = (fields: string[]) => {
    applyInitiativeTranslation(init, fields);
    translationMemory.set(key, fields);
    if (translationMemory.size > 32) {
      const oldest = translationMemory.keys().next().value;
      if (oldest !== undefined) translationMemory.delete(oldest);
    }
    if (isPublic) try { localStorage.setItem(storageKey, JSON.stringify({key, fields})); } catch { /* optional */ }
    return fields;
  };
  const cached = translationMemory.get(key);
  if (cached) return remember(cached);
  if (isPublic) {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (saved?.key === key && Array.isArray(saved.fields)) return remember(saved.fields);
    } catch { /* try server */ }
  }
  let pending = translationPending.get(key);
  if (!pending) {
    pending = atharApi.translateInitiative(init.id, lang, testMode, authToken)
      .then(result => remember(result.fields))
      .finally(() => translationPending.delete(key));
    translationPending.set(key, pending);
  }
  return pending;
}

interface LearnHubProps {
  clinicId:string;returnKey:string;openClinic:(id:string)=>void;
  sessions:LearnerSession[];
  tab:Tab; navigate:(tab:Tab)=>void;
  lang: Lang;
  t: I18nDict;
  canAccessExecutor: boolean;
  authToken: string | null;
  testMode: boolean;
  initiatives: Initiative[];
  activeInitiativeId: string | null;
  activeRefChainId: string | null;
  onOpenPlayer: (id: string) => void;
  onClosePlayer: () => void;
  onOpenPassImpact: (lang: Lang, initiative: Initiative) => void;
  onSaveSession: (session: LearnerSession) => Promise<void>;
  onSwitchToInterview: () => void;
  onSwitchToObservatory: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function LearnHub({tab,navigate,sessions,
  lang: siteLang,
  t: siteText,
  clinicId,returnKey,openClinic,canAccessExecutor,
  authToken,
  testMode,
  initiatives,
  activeInitiativeId,
  activeRefChainId,
  onOpenPlayer,
  onClosePlayer,
  onOpenPassImpact,
  onSaveSession,
  onSwitchToInterview,
  onSwitchToObservatory,
  onToast,
}: LearnHubProps) {
  const clinics=useCatalog(testMode,authToken)
  const [baseOnly,setBaseOnly]=useState('')
  useEffect(()=>setBaseOnly(''),[activeInitiativeId])
  const [classic, setClassic] = useState(false);
  const [selectedVersion, setSelectedVersion] = useState<{id: string; lang: Lang} | null>(null);
  const originalInit = initiatives.find(i => i.id === activeInitiativeId && (i.status==='published'||canAccessExecutor)) || null;
  const lang = originalInit && selectedVersion?.id === originalInit.id ? selectedVersion.lang : siteLang;
  const t = originalInit ? i18n[lang] : siteText;
  const isAr = lang === 'ar';
  const published = initiatives.filter(i => i.status === 'published');
  const translationKey = originalInit && originalInit.lang !== lang ? keyFor(originalInit, lang, testMode) : '';
  const [translation, setTranslation] = useState<{key: string; fields: string[]} | null>(null);
  const [translationError, setTranslationError] = useState<{key: string; text: string} | null>(null);
  const [translationRetry, setTranslationRetry] = useState(0);

  const activeInit = originalInit && translationKey && translation?.key === translationKey
    ? applyInitiativeTranslation(originalInit, translation.fields) : originalInit;

  useEffect(()=>{setSelectedVersion(null)},[siteLang,activeInitiativeId]);
  useEffect(() => {
    if (!classic || !originalInit || !translationKey) return;
    let cancelled = false;
    setTranslationError(null);
    getInitiativeTranslation(originalInit, lang, testMode, authToken)
      .then(fields => { if (!cancelled) setTranslation({key: translationKey, fields}); })
      .catch(err => { if (!cancelled) setTranslationError({key: translationKey, text: err instanceof Error ? err.message : 'Translation failed'}); });
    return () => { cancelled = true; };
  }, [classic, translationKey, translationRetry, authToken]);

  const [activeCompIdx, setActiveCompIdx] = useState(0);
  const [selectedChoiceIdx, setSelectedChoiceIdx] = useState<number | null>(null);

  // Mentor chat state
  const [mentorHistory, setMentorHistory] = useState<MentorMessage[]>([]);
  const [mentorInput, setMentorInput] = useState('');
  const [mentorSending, setMentorSending] = useState(false);

  // Applied evaluation state (practical_drills, assessments, action_plans)
  const [submission, setSubmission] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [evalResult, setEvalResult] = useState<{
    feedbackText: string;
    scoreOutOf100: number;
    identifiedGap: string;
  } | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);

  useEffect(() => {
    setClassic(false);
    setActiveCompIdx(0);
    setSelectedChoiceIdx(null);
    setMentorHistory([]);
    setMentorInput('');
    setSubmission('');
    setEvalResult(null);
    setEvalError(null);
  }, [activeInitiativeId]);

  const handleSelectComponent = (idx: number) => {
    setActiveCompIdx(idx);
    setSelectedChoiceIdx(null);
    setSubmission('');
    setEvalResult(null);
    setEvalError(null);
  };

  const handleSendMentor = async () => {
    if (!activeInit || mentorSending) return;
    const text = mentorInput.trim();
    if (!text) return;

    const nextHistory: MentorMessage[] = [...mentorHistory, { role: 'user', text }];
    setMentorHistory(nextHistory);
    setMentorInput('');
    setMentorSending(true);

    try {
      const res = await atharApi.sendMentorMessage({
        lang,
        initiativeTitle: activeInit.title,
        experienceContext: activeInit.experienceContext,
        history: nextHistory,
      });
      setMentorHistory([...nextHistory, { role: 'ai', text: res.text }]);
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذّر الاتصال بالمرشد الذكي.'
            : 'Could not reach AI Mentor.',
        'error'
      );
    } finally {
      setMentorSending(false);
    }
  };

  const handleEvaluate = async () => {
    if (!activeInit) return;
    const comp = activeInit.components?.[activeCompIdx];
    if (!comp) return;
    const text = submission.trim();
    if (!text) {
      onToast(isAr ? 'يرجى كتابة إجابتك أولاً.' : 'Please enter your response first.', 'warning');
      return;
    }

    setEvaluating(true);
    setEvalError(null);
    try {
      const res = await atharApi.evaluateSubmission({
        lang,
        initiativeTitle: activeInit.title,
        categoryLabel: getCategoryLabel(comp.category, lang),
        componentTitle: comp.title,
        promptText: comp.scenarioPrompt || comp.instruction,
        submission: text,
      });
      const out = res.evaluation;
      setEvalResult(out);

      if(activeInit.status==='published'&&(!authToken||testMode))await onSaveSession({
        id: `sess_${Date.now()}`,
        createdAt: Date.now(),
        initiativeId: activeInit.id,
        initiativeTitle: activeInit.title,
        category: comp.category,
        score: out.scoreOutOf100,
        identifiedGap: out.identifiedGap,
        refChainId: activeRefChainId,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذّر التقييم. حاول مجدداً.'
            : 'Evaluation failed. Please retry.';
      setEvalError(msg);
      onToast(msg, 'error');
    } finally {
      setEvaluating(false);
    }
  };

  if(returnKey)return <FollowUp lang={siteLang} receipt={returnKey} exit={onClosePlayer}/>
  if(originalInit?.status==='published'&&!testMode&&new URLSearchParams(location.hash.slice(1)).has('follow'))return <Follow lang={lang} sessions={sessions} initiativeId={originalInit.id} back={onClosePlayer} save={onSaveSession}/>;
  const linked=clinics.find(c=>c.sourceId&&c.sourceId===activeInitiativeId)
  const chosen=clinicId||(linked&&baseOnly!==linked.id?linked.id:'')
  if(chosen)return <Room key={chosen+testMode+Boolean(authToken)} id={chosen} title={clinics.find(c=>c.id===chosen)?.title} lang={siteLang} token={authToken} test={testMode} exit={onClosePlayer} alternative={()=>{
    if(!clinicId&&linked)setBaseOnly(linked.id)
    else {onClosePlayer();onOpenPlayer(ids[0])}
  }}/>

  const localIndex=ids.indexOf(activeInitiativeId||'');
  if(localIndex>=0&&!originalInit)return <Journey key={localIndex} interview={{token:authToken}} plan={catalog(siteLang)[localIndex]} lang={siteLang} id={ids[localIndex]} onBack={onClosePlayer} testMode={testMode}/>;
  if (originalInit && !classic) return <AdaptiveJourney key={originalInit.id + ':' + lang + ':' + testMode} initiative={originalInit} lang={lang} token={authToken} testMode={testMode} refChainId={activeRefChainId} onSave={onSaveSession} onBack={() => {setSelectedVersion(null);onClosePlayer();}} onClassic={() => setClassic(true)} onPass={() => onOpenPassImpact(lang, activeInit || originalInit)} />;

  if (activeInit) {
    const comps = activeInit.components || [];
    const activeComp = comps[activeCompIdx];
    const selectedChoice =
      selectedChoiceIdx !== null ? activeComp?.choices?.[selectedChoiceIdx] : null;

    return (
      <section className="view-panel space-y-6 max-w-6xl mx-auto p-5 text-inkLight bg-obsidian rounded-2xl my-6" lang={lang} dir={isAr ? 'rtl' : 'ltr'}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => { setSelectedVersion(null); onClosePlayer(); }}
            className="px-4 py-2 rounded-xl bg-surface border border-emeraldBrand/25 text-inkLight text-xs font-bold hover:bg-surfaceLight transition-all"
          >
            {isAr ? 'العودة للمبادرات' : 'Back to initiatives'}
          </button>
          <button
            type="button"
            onClick={() => onOpenPassImpact(lang, activeInit)}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-obsidian text-xs font-extrabold transition-all"
          >
            {isAr ? '✦ مرّر الأثر لشخص آخر' : '✦ Pass the Impact'}
          </button>
        </div>

        <button type="button" onClick={() => setClassic(false)} className="px-4 py-2 rounded-xl border border-emeraldBrand/30 text-emeraldBrand text-xs font-bold">{isAr ? 'العودة للتجربة الشخصية' : 'Return to personalized journey'}</button>
        <div className="flex flex-wrap items-center gap-2" aria-label={isAr ? 'لغة المبادرة' : 'Initiative language'}>
          {(['ar', 'en'] as const).map(version => (
            <button key={version} type="button" lang={version} dir={version === 'ar' ? 'rtl' : 'ltr'}
              aria-pressed={lang === version} onClick={() => setSelectedVersion({id: activeInit.id, lang: version})}
              className={`px-4 py-2 rounded-xl border text-xs font-bold ${lang === version ? 'bg-emeraldBrand text-obsidian border-emeraldBrand' : 'bg-surface text-inkLight border-emeraldBrand/20'}`}>
              {version === 'ar' ? 'النسخة العربية' : 'English edition'}
            </button>
          ))}
        </div>

        {translationKey && translation?.key !== translationKey && (
          <div className="rounded-xl p-3 border border-emeraldBrand/20 bg-surface text-sm text-inkLight" role="status">
            {translationError?.key === translationKey ? (
              <div className="space-y-2">
                <p>{isAr ? 'الترجمة غير متاحة حالياً؛ المحتوى الأصلي ما زال متاحاً.' : 'Translation temporarily unavailable; original content remains available.'}</p>
                <p className="text-xs text-inkMuted">{translationError.text}</p>
                <button type="button" onClick={() => setTranslationRetry(n => n+1)} className="px-3 py-2 rounded-lg bg-emeraldBrand text-obsidian font-bold">{isAr ? 'إعادة محاولة الترجمة' : 'Retry translation'}</button>
              </div>
            ) : <p>{isAr ? 'جارٍ ترجمة محتوى المبادرة بالكامل إلى العربية…' : 'Translating the complete initiative into English…'}</p>}
          </div>
        )}
        <div className="bg-gradient-to-br from-surface to-surfaceLight rounded-3xl p-6 border border-emeraldBrand/30 shadow-glow space-y-2">
          <span className="text-xs font-bold text-amber-300">{activeInit.targetAudience}</span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-inkLight">{activeInit.title}</h2>
          <p className="text-xs sm:text-sm text-inkMuted">{activeInit.communityNeedAddressed}</p>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 thin-scroll">
          {comps.map((c, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSelectComponent(idx)}
              className={`whitespace-nowrap px-4 py-2.5 rounded-2xl text-xs font-extrabold border transition-all ${
                idx === activeCompIdx
                  ? 'bg-emeraldBrand text-obsidian border-emeraldBrand shadow-glow'
                  : 'bg-surface text-inkMuted border-emeraldBrand/15 hover:border-emeraldBrand/50 hover:text-inkLight'
              }`}
            >
              {idx + 1}. {getCategoryLabel(c.category, lang)}
            </button>
          ))}
        </div>

        {activeComp && (
          <div className="bg-surface rounded-3xl p-6 sm:p-8 border border-emeraldBrand/15 shadow-card space-y-5">
            <div className="space-y-1 pb-4 border-b border-emeraldBrand/15">
              <span className="text-xs font-bold text-emeraldBrand">
                {getCategoryLabel(activeComp.category, lang)}
              </span>
              <h3 className="text-lg sm:text-xl font-extrabold text-inkLight">
                {activeComp.title}
              </h3>
              <p className="text-xs sm:text-sm text-inkMuted">{activeComp.instruction}</p>
            </div>

            {/* SMART LESSONS & SIMULATIONS */}
            {(activeComp.category === 'smart_lessons' || activeComp.category === 'simulations') && (
              <>
                <div className="bg-obsidian rounded-2xl p-5 border border-emeraldBrand/15 text-sm text-inkLight leading-relaxed whitespace-pre-line">
                  {activeComp.contentBody}
                </div>
                {activeComp.scenarioPrompt && (
                  <p className="text-sm font-bold text-emeraldBrand">{activeComp.scenarioPrompt}</p>
                )}
                {activeComp.choices && activeComp.choices.length > 0 && (
                  <div className="space-y-2.5">
                    {activeComp.choices.map((ch, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setSelectedChoiceIdx(i)}
                        className={`w-full text-start p-4 rounded-2xl bg-obsidian border text-sm font-semibold text-inkLight transition-all ${
                          selectedChoiceIdx === i
                            ? 'border-emeraldBrand bg-surfaceLight'
                            : 'border-emeraldBrand/20 hover:border-emeraldBrand hover:bg-surfaceLight'
                        }`}
                      >
                        <span className="text-emeraldBrand font-extrabold me-2">{i + 1}.</span>
                        {ch.label}
                      </button>
                    ))}
                    {selectedChoice && (
                      <div
                        className={`rounded-2xl p-4 border text-sm leading-relaxed ${
                          selectedChoice.isOptimal
                            ? 'bg-emeraldBrand/15 border-emeraldBrand/40 text-emeraldBrand'
                            : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                        }`}
                      >
                        {selectedChoice.outcome}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* AI MENTORSHIP */}
            {activeComp.category === 'ai_mentorship' && (
              <>
                <div className="bg-obsidian rounded-2xl p-4 text-xs text-inkMuted border border-emeraldBrand/15">
                  {activeComp.contentBody}
                </div>
                <div className="h-64 overflow-y-auto space-y-3 p-4 rounded-2xl bg-obsidian border border-emeraldBrand/15 thin-scroll">
                  {mentorHistory.length === 0 ? (
                    <p className="text-xs text-inkMuted text-center py-8">
                      {isAr
                        ? 'اسأل المرشد الذكي أي سؤال حول هذه الخبرة أو كيفية تطبيقها في واقعك.'
                        : 'Ask the AI Mentor anything about this experience or how to apply it.'}
                    </p>
                  ) : (
                    mentorHistory.map((m, idx) => (
                      <div
                        key={idx}
                        className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm whitespace-pre-line ${
                            m.role === 'user'
                              ? 'bg-emeraldBrand text-obsidian font-bold'
                              : 'bg-surfaceLight border border-emeraldBrand/20 text-inkLight'
                          }`}
                        >
                          {m.text}
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    aria-label={isAr?'سؤالك للمرشد':'Your question for the mentor'}
                    value={mentorInput}
                    onChange={(e) => setMentorInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleSendMentor();
                    }}
                    placeholder={
                      isAr ? 'اكتب سؤالك للمرشد الذكي...' : 'Ask the AI Mentor...'
                    }
                    className="min-w-0 flex-1 rounded-2xl border border-emeraldBrand/20 bg-obsidian px-4 py-3 text-sm text-inkLight focus:outline-none focus:border-emeraldBrand"
                  />
                  <button
                    type="button"
                    disabled={mentorSending}
                    onClick={() => void handleSendMentor()}
                    className="px-5 py-3 rounded-2xl bg-emeraldBrand hover:bg-emerald-400 disabled:opacity-60 text-obsidian font-extrabold text-sm"
                  >
                    {mentorSending ? '...' : isAr ? 'إرسال' : 'Send'}
                  </button>
                </div>
              </>
            )}

            {/* PRACTICAL DRILLS, ASSESSMENTS, ACTION PLANS */}
            {(activeComp.category === 'practical_drills' ||
              activeComp.category === 'assessments' ||
              activeComp.category === 'action_plans') && (
              <>
                <div className="bg-obsidian rounded-2xl p-5 border border-emeraldBrand/15 text-sm text-inkLight leading-relaxed whitespace-pre-line">
                  {activeComp.contentBody}
                </div>
                {activeComp.scenarioPrompt && (
                  <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 text-sm font-bold text-amber-200">
                    {activeComp.scenarioPrompt}
                  </div>
                )}
                <textarea
                  rows={4}
                  aria-label={isAr?'إجابتك أو خطتك':'Your answer or plan'}
                  value={submission}
                  onChange={(e) => setSubmission(e.target.value)}
                  placeholder={
                    isAr
                      ? 'اكتب إجابتك أو خطتك أو محاولتك العملية هنا ليقوم الذكاء الاصطناعي بتحليلها وتقديم تغذية راجعة مخصصة...'
                      : 'Write your response, drill, or context here for tailored AI evaluation...'
                  }
                  className="w-full rounded-2xl border border-emeraldBrand/20 bg-obsidian p-4 text-sm text-inkLight focus:outline-none focus:border-emeraldBrand"
                />
                <button
                  type="button"
                  disabled={evaluating}
                  onClick={() => void handleEvaluate()}
                  className="px-6 py-3.5 rounded-2xl bg-emeraldBrand hover:bg-emerald-400 disabled:opacity-60 text-obsidian font-extrabold text-sm shadow-glow transition-all"
                >
                  {evaluating
                    ? isAr
                      ? 'جارٍ التحليل التكيفي...'
                      : 'Analyzing adaptively...'
                    : activeComp.category === 'action_plans'
                      ? isAr
                        ? 'توليد خطة العمل المخصصة لي'
                        : 'Generate My Personalized Action Plan'
                      : isAr
                        ? 'تقييم إجابتي وتقديم تغذية راجعة تكيفية'
                        : 'Evaluate & Get Adaptive AI Feedback'}
                </button>
                {evalError && (
                  <div className="rounded-2xl p-4 bg-red-500/10 border border-red-500/30 flex items-center justify-between gap-3 text-xs text-red-300">
                    <span>{evalError}</span>
                    <button
                      type="button"
                      onClick={() => void handleEvaluate()}
                      className="px-3 py-1.5 rounded-xl bg-red-500/20 text-red-200 font-bold"
                    >
                      {t.retryBtn}
                    </button>
                  </div>
                )}
                {evalResult && (
                  <div className="rounded-2xl p-5 bg-emeraldBrand/15 border border-emeraldBrand/35 text-inkLight text-sm leading-relaxed whitespace-pre-line">
                    {evalResult.feedbackText}
                    {'\n\n'}
                    {isAr ? 'مؤشر التوظيف العملي:' : 'Application Score:'}{' '}
                    {evalResult.scoreOutOf100}%
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>
    );
  }

  return <Home invite={{start:openClinic,share:onSwitchToInterview,list:clinics,test:testMode}} key={String(testMode)} lang={siteLang} testMode={testMode} navigate={navigate} tab={tab} open={onOpenPlayer}
    remote={published.map(i=>{
      const fixed=embedded(i,siteLang);
      return {id:i.id,parallel:!!embedded(i,'ar')&&!!embedded(i,'en'),title:fixed?.title||i.title,intro:fixed?.intro||i.communityNeedAddressed,lang:fixed?siteLang:i.lang};
    })}/>;
}
