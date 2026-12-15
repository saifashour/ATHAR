import { ids as practiceIds } from './learn/catalog';
import { Header, type Tab } from './learn/Home';
import { read, store } from './learn/model';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { HeaderAndFlowBar } from './components/HeaderAndFlowBar.tsx';
import { LearnHub } from './components/LearnHub.tsx';
import { DiagnosticsModal, PassImpactModal, TeamPortalModal, WipeModal } from './components/Modals.tsx';
import { i18n } from './i18n.ts';
import { atharApi } from './services/api.ts';
import {
  markImpactChainOpened,
  publishInitiative,
  runIsolatedDbReadWriteCheck,
  saveExperience,
  saveImpactChain,
  saveInitiative,
  saveLearnerSession,
  subscribeAtharCollections,
  wipeIsolatedTestData,
} from './services/firebase.ts';
import type {
  DiagnosticCheckItem,
  Experience,
  ImpactChain,
  Initiative,
  Lang,
  LearnerSession,
  ToastItem,
  ViewId,
} from './types.ts';
import { parseDeepLink } from './utils/atharLogic.ts';

const TeamInterviews = lazy(() =>
  import('./clinic/TeamInterviews').then((m) => ({ default: m.TeamInterviews })),
);
const FieldInterviewStudio = lazy(() =>
  import('./components/FieldInterviewStudio').then((m) => ({ default: m.FieldInterviewStudio })),
);
const InitiativeLab = lazy(() =>
  import('./components/InitiativeLab').then((m) => ({ default: m.InitiativeLab })),
);
const ImpactObservatory = lazy(() =>
  import('./components/ImpactObservatory').then((m) => ({ default: m.ImpactObservatory })),
);

function AtharWorkspace() {
  const [lang, setLang] = useState<Lang>(() => read('athar:lang', 'ar'));
  const [tab, setTab] = useState<Tab>('discover');
  const [view, setView] = useState<ViewId>('learn');

  // Volunteer auth state kept strictly in React memory (never localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authConfigured, setAuthConfigured] = useState<boolean>(true);
  const [previewAsLearner, setPreviewAsLearner] = useState<boolean>(false);
  const [testMode, setTestMode] = useState<boolean>(false);

  // Real Firestore-backed collections (100% empty on launch — zero fake data)
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [sessions, setSessions] = useState<LearnerSession[]>([]);
  const [impactChains, setImpactChains] = useState<ImpactChain[]>([]);

  // Lab & Player coordination
  const [autoResearchExpId, setAutoResearchExpId] = useState<string | null>(null);
  const [activeInitiativeId, setActiveInitiativeId] = useState<string | null>(null);
  const [clinicId, setClinicId] = useState(() => new URLSearchParams(location.search).get('lesson') || '');
  const [returnKey, setReturnKey] = useState(
    () => new URLSearchParams(location.hash.slice(1)).get('return') || '',
  );
  const openClinic = (id: string) => {
    window.history.pushState(null, '', location.pathname + '?lesson=' + encodeURIComponent(id));
    setClinicId(id);
    setReturnKey('');
    setView('learn');
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.has('clinic')) {
      url.searchParams.delete('clinic');
      history.replaceState(null, '', url);
    }
    const sync = () => {
      setClinicId(new URLSearchParams(location.search).get('lesson') || '');
      setReturnKey(new URLSearchParams(location.hash.slice(1)).get('return') || '');
    };
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  const [activeRefChainId, setActiveRefChainId] = useState<string | null>(null);

  // Modals
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [diagModalOpen, setDiagModalOpen] = useState(false);
  const [diagRunning, setDiagRunning] = useState(false);
  const [diagResults, setDiagResults] = useState<DiagnosticCheckItem[]>([]);
  const [passModalOpen, setPassModalOpen] = useState(false);
  const [passEdition, setPassEdition] = useState<{ lang: Lang; initiative: Initiative } | null>(null);
  const [wipeModalOpen, setWipeModalOpen] = useState(false);
  const [wiping, setWiping] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const isExecutor = authToken !== null;
  const canAccessExecutor = isExecutor && !previewAsLearner;
  const t = i18n[lang];

  const showToast = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  // Sync HTML lang & RTL/LTR direction
  useEffect(() => {
    store('athar:lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Check initial team auth configuration status on mount
  useEffect(() => {
    atharApi
      .getAuthStatus(null)
      .then((res) => {
        setAuthConfigured(res.configured);
      })
      .catch(() => {
        // default to configured=true; server will respond accurately on open
      });
  }, []);

  // Subscribe to Firestore (strictly isolated between prod and test collections)
  useEffect(() => {
    setExperiences([]);
    setInitiatives([]);
    setSessions([]);
    setImpactChains([]);

    const unsubscribe = subscribeAtharCollections(
      testMode,
      {
        onExperiences: setExperiences,
        onInitiatives: setInitiatives,
        onSessions: setSessions,
        onImpactChains: setImpactChains,
        onError: (err) => {
          if (authToken && err.message === 'Unable to open a private source') {
            showToast(
              document.documentElement.lang === 'ar'
                ? 'تعذّر فتح مصدر خاص. تحقّق من مفتاح التشفير على الخادم.'
                : 'Unable to open a private source. Check the server encryption key.',
              'warning',
            );
          }
          console.error('[ATHAR Firestore subscription]', err);
        },
      },
      authToken,
    );

    return unsubscribe;
  }, [testMode, authToken, showToast]);

  // Handle deep-link routing (?initiative=ID&ref=NODE_ID)
  useEffect(() => {
    const syncDeepLink = () => {
      const { initiativeId, refChainId } = parseDeepLink(window.location.search, window.location.hash);
      if (refChainId && initiativeId) {
        const chain = impactChains.find((c) => c.id === refChainId && c.initiativeId === initiativeId);
        setActiveRefChainId(chain?.id ?? null);
        if (chain && !chain.opened) {
          void markImpactChainOpened(chain.id, testMode).catch(() => {});
        }
      }
      if (
        initiativeId &&
        (practiceIds.includes(initiativeId) || initiatives.some((i) => i.id === initiativeId && i.status === 'published')) &&
        activeInitiativeId !== initiativeId
      ) {
        setActiveInitiativeId(initiativeId);
        setView('learn');
      }
    };

    syncDeepLink();
    window.addEventListener('hashchange', syncDeepLink);
    window.addEventListener('popstate', syncDeepLink);
    return () => {
      window.removeEventListener('hashchange', syncDeepLink);
      window.removeEventListener('popstate', syncDeepLink);
    };
  }, [initiatives, impactChains, activeInitiativeId, testMode]);

  const handleOpenTeamModal = async () => {
    if (isExecutor && previewAsLearner) {
      handleTogglePreviewAsLearner();
      return;
    }
    try {
      const status = await atharApi.getAuthStatus(authToken);
      setAuthConfigured(status.configured);
      if (!status.configured && status.setupDisabled) {
        showToast(
          lang === 'ar'
            ? 'بوابة الفريق تحتاج ضبط TEAM_ACCESS_CODE على الخادم.'
            : 'Set TEAM_ACCESS_CODE on the server to enable the team portal.',
          'warning',
        );
        return;
      }
    } catch {
      // keep current state
    }
    setTeamModalOpen(true);
  };

  const handleSwitchView = (target: ViewId) => {
    if (target !== 'learn' && !canAccessExecutor) {
      void handleOpenTeamModal();
      return;
    }
    setView(target);
    window.scrollTo(0, 0);
  };

  const handleAuthenticated = (token: string) => {
    handleClosePlayer();
    setAuthToken(token);
    setAuthConfigured(true);
    setPreviewAsLearner(false);
    setTeamModalOpen(false);
    setView('interview');
    showToast(lang === 'ar' ? 'أهلًا بك في بوابة الفريق' : 'Welcome to the team portal', 'success');
  };

  const handleLockPortal = async () => {
    const prevToken = authToken;
    handleClosePlayer();
    setAutoResearchExpId(null);
    setTab('discover');
    setPassEdition(null);
    setDiagResults([]);
    setTestMode(false);
    setAuthToken(null);
    setPreviewAsLearner(false);
    setView('learn');
    setActiveInitiativeId(null);
    if (prevToken) {
      await atharApi.logoutTeam(prevToken).catch(() => {});
    }
    showToast(
      lang === 'ar' ? 'تم تسجيل الخروج والعودة لوضع المتعلم.' : 'Portal locked. Returned to Learner view.',
      'info',
    );
  };

  const handleTogglePreviewAsLearner = () => {
    if (!isExecutor) return;
    handleClosePlayer();
    setTab('discover');
    setView(previewAsLearner ? 'interview' : 'learn');
    setPreviewAsLearner(!previewAsLearner);
  };

  const handleToggleTestMode = () => {
    if (!canAccessExecutor) return;
    setAutoResearchExpId(null);
    handleClosePlayer();
    setTestMode((prev) => {
      const next = !prev;
      showToast(
        next
          ? lang === 'ar'
            ? 'تم تفعيل وضع الاختبار المعزول'
            : 'Switched to Isolated Test Mode'
          : lang === 'ar'
            ? 'العودة إلى بيئة الإنتاج'
            : 'Switched to Production Mode',
        'info',
      );
      return next;
    });
  };

  const handleRunSystemDiagnostics = async () => {
    if (!authToken || !canAccessExecutor) return;
    const isAr = lang === 'ar';
    setDiagModalOpen(true);
    setDiagRunning(true);

    const initial: DiagnosticCheckItem[] = [
      {
        id: 'gemini_json',
        name: isAr ? '1. اتصال Gemini API واستجابة JSON المهيكلة' : '1. Gemini API & Structured JSON',
        status: 'pending',
        detail: isAr ? 'جارٍ الاختبار...' : 'Testing...',
      },
      {
        id: 'google_search',
        name: isAr ? '2. البحث الموثّق عبر Google Search Grounding' : '2. Google Search Grounding',
        status: 'pending',
        detail: isAr ? 'جارٍ الاختبار...' : 'Testing...',
      },
      {
        id: 'firestore_rw',
        name: isAr
          ? '3. القراءة والكتابة في قاعدة البيانات المعزولة (Firestore)'
          : '3. Isolated Firestore Read & Write',
        status: 'pending',
        detail: isAr ? 'جارٍ الاختبار...' : 'Testing...',
      },
      {
        id: 'microphone',
        name: isAr ? '4. صلاحيات الميكروفون ودعم MediaRecorder' : '4. Microphone & MediaRecorder Support',
        status: 'pending',
        detail: isAr ? 'جارٍ الفحص...' : 'Checking...',
      },
      {
        id: 'deep_link',
        name: isAr
          ? '5. توجيه الروابط العميقة (?initiative=ID&ref=NODE_ID)'
          : '5. Deep-Link Routing (?initiative=ID&ref=NODE_ID)',
        status: 'pending',
        detail: isAr ? 'جارٍ الفحص...' : 'Checking...',
      },
    ];
    setDiagResults(initial);

    const updateCheck = (id: string, status: DiagnosticCheckItem['status'], detail: string) => {
      setDiagResults((prev) => prev.map((item) => (item.id === id ? { ...item, status, detail } : item)));
    };

    // Check 5: Deep-link parser verification
    const parsedProbe = parseDeepLink('?initiative=init_probe_1&ref=chain_probe_2', '');
    if (parsedProbe.initiativeId === 'init_probe_1' && parsedProbe.refChainId === 'chain_probe_2') {
      updateCheck(
        'deep_link',
        'ok',
        isAr
          ? 'تم التحقق من تحليل ?initiative=ID&ref=NODE_ID بنجاح'
          : 'Verified ?initiative=ID&ref=NODE_ID parsing & routing',
      );
    } else {
      updateCheck('deep_link', 'fail', 'Deep-link parser mismatch');
    }

    // Check 4: Microphone & MediaRecorder support
    const hasMediaRecorder =
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined';
    if (hasMediaRecorder) {
      let permNote = isAr ? 'MediaRecorder مدعوم وجاهز للتسجيل المباشر' : 'MediaRecorder supported & ready';
      if (navigator.permissions?.query) {
        try {
          const perm = await navigator.permissions.query({
            name: 'microphone' as PermissionName,
          });
          permNote = isAr
            ? `MediaRecorder مدعوم (حالة إذن الميكروفون: ${perm.state})`
            : `MediaRecorder supported (mic permission: ${perm.state})`;
        } catch {
          // permissions API may not support microphone query in all browsers
        }
      }
      updateCheck('microphone', 'ok', permNote);
    } else {
      updateCheck(
        'microphone',
        'warn',
        isAr
          ? 'التسجيل المباشر غير مدعوم؛ يمكن استخدام رفع ملف أو نص'
          : 'Direct recording unsupported; use audio upload or text',
      );
    }

    // Check 3: Isolated Firestore R/W probe
    const dbRes = await runIsolatedDbReadWriteCheck();
    updateCheck('firestore_rw', dbRes.ok ? 'ok' : 'fail', dbRes.detail);

    // Checks 1 & 2: Gemini API JSON + Google Search Grounding
    try {
      const aiDiag = await atharApi.runGeminiDiagnostics(authToken);
      updateCheck('gemini_json', aiDiag.jsonCheck.ok ? 'ok' : 'fail', aiDiag.jsonCheck.detail);
      updateCheck('google_search', aiDiag.searchCheck.ok ? 'ok' : 'fail', aiDiag.searchCheck.detail);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Diagnostics failed';
      updateCheck('gemini_json', 'fail', msg);
      updateCheck('google_search', 'fail', msg);
    } finally {
      setDiagRunning(false);
    }
  };

  const handleWipeTestData = async () => {
    if (!testMode || !canAccessExecutor) return;
    setWiping(true);
    try {
      await wipeIsolatedTestData();
      setActiveInitiativeId(null);
      setWipeModalOpen(false);
      showToast(
        lang === 'ar' ? 'تم مسح جميع بيانات الاختبار بنجاح' : 'All isolated test data cleared',
        'success',
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذّر مسح بيانات الاختبار.'
            : 'Failed to clear test data.',
        'error',
      );
    } finally {
      setWiping(false);
    }
  };

  const handleCopyText = async (text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      showToast(lang === 'ar' ? 'تم النسخ إلى الحافظة!' : 'Copied to clipboard!', 'success');
    } catch {
      showToast(lang === 'ar' ? 'تعذّر النسخ.' : 'Copy failed.', 'warning');
    }
  };

  const handleApproveExperience = async (exp: Experience) => {
    if (!authToken || !canAccessExecutor) throw Error('Team access required');
    const saved = await saveExperience(exp, testMode, authToken);
    showToast(
      lang === 'ar'
        ? 'تم اعتماد الخبرة وحفظها! انتقلنا إلى معمل المبادرات.'
        : 'Experience approved & saved! Opening Initiative Lab.',
      'success',
    );
    setAutoResearchExpId(saved.id);
    setView('lab');
  };

  const handleSaveInitiative = async (init: Initiative) => {
    await saveInitiative(init, testMode);
  };

  const handlePublishInitiative = async (id: string) => {
    await publishInitiative(id, testMode);
    showToast(
      lang === 'ar'
        ? 'تم اعتماد ونشر المبادرة! تظهر الآن ضمن المبادرات الإلكترونية.'
        : 'Approved & Published! Now in Explore.',
      'success',
    );
  };

  const handleOpenPlayer = (id: string) => {
    setClinicId('');
    setReturnKey('');
    if (canAccessExecutor) setPreviewAsLearner(true);
    setActiveInitiativeId(id);
    setView('learn');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleClosePlayer = () => {
    setClinicId('');
    setReturnKey('');
    setActiveInitiativeId(null);
    setActiveRefChainId(null);
    window.scrollTo(0, 0);
    document.getElementById('main')?.focus({ preventScroll: true });
    if (window.location.search || window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  };

  const navigate = (next: Tab) => {
    handleClosePlayer();
    setTab(next);
    setView('learn');
  };
  const pendingCount = initiatives.filter((i) => i.status === 'pending_review').length;
  const activeInitiative = initiatives.find((i) => i.id === activeInitiativeId) || null;

  return (
    <div className="min-h-screen flex flex-col">
      {!canAccessExecutor ? (
        <Header
          lang={lang}
          tab={tab}
          view={view}
          navigate={navigate}
          team={isExecutor ? undefined : () => void handleOpenTeamModal()}
          toggle={() => setLang(lang === 'ar' ? 'en' : 'ar')}
        />
      ) : (
        <HeaderAndFlowBar
          lang={lang}
          view={view}
          testMode={testMode}
          pendingCount={pendingCount}
          onBrandClick={() => handleSwitchView(canAccessExecutor ? 'interview' : 'learn')}
          onSwitchView={handleSwitchView}
          onToggleTestMode={handleToggleTestMode}
          onRunDiagnostics={() => void handleRunSystemDiagnostics()}
          onOpenWipeModal={() => setWipeModalOpen(true)}
          onTogglePreviewAsLearner={handleTogglePreviewAsLearner}
          onLockPortal={() => void handleLockPortal()}
          onToggleLanguage={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
        />
      )}
      {previewAsLearner && isExecutor && (
        <div className="ath preview-strip">
          <span>
            {lang === 'ar' ? 'معاينة المتعلّم' : 'Learner preview'}
            {testMode && (lang === 'ar' ? ' · اختبار' : ' · Test')}
          </span>
          <button className="plain" onClick={handleTogglePreviewAsLearner}>
            {lang === 'ar' ? 'إنهاء المعاينة' : 'Exit preview'}
          </button>
          <button className="plain" onClick={() => void handleLockPortal()}>
            {lang === 'ar' ? 'تسجيل الخروج' : 'Sign out'}
          </button>
        </div>
      )}
      <main
        id="main"
        tabIndex={-1}
        className={
          view === 'learn'
            ? 'learner flex-1'
            : 'flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9'
        }
      >
        <Suspense
          fallback={
            <p className="ath bound" role="status">
              {lang === 'ar' ? 'جارٍ تحميل أدوات الفريق…' : 'Loading team tools…'}
            </p>
          }
        >
          {view === 'interview' && canAccessExecutor && authToken && (
            <TeamInterviews
              key={String(testMode)}
              token={authToken}
              lang={lang}
              test={testMode}
              experiences={experiences}
              initiatives={initiatives}
            >
              {(visible) => (
                <FieldInterviewStudio
                  visible={visible}
                  lang={lang}
                  t={t}
                  authToken={authToken}
                  onApproveExperience={handleApproveExperience}
                  onToast={showToast}
                />
              )}
            </TeamInterviews>
          )}

          {view === 'lab' && canAccessExecutor && authToken && (
            <InitiativeLab
              lang={lang}
              t={t}
              authToken={authToken}
              testMode={testMode}
              experiences={experiences}
              initiatives={initiatives}
              autoResearchExperienceId={autoResearchExpId}
              onClearAutoResearch={() => setAutoResearchExpId(null)}
              onGoToInterview={() => handleSwitchView('interview')}
              onSaveInitiative={handleSaveInitiative}
              onPublishInitiative={handlePublishInitiative}
              onPreviewInitiative={handleOpenPlayer}
              onCopyText={(txt) => void handleCopyText(txt)}
              onToast={showToast}
            />
          )}

          {view === 'learn' && (
            <LearnHub
              clinicId={clinicId}
              returnKey={returnKey}
              openClinic={openClinic}
              sessions={sessions}
              tab={tab}
              navigate={navigate}
              authToken={authToken}
              testMode={testMode}
              lang={lang}
              t={t}
              canAccessExecutor={isExecutor}
              initiatives={initiatives}
              activeInitiativeId={activeInitiativeId}
              activeRefChainId={activeRefChainId}
              onOpenPlayer={handleOpenPlayer}
              onClosePlayer={handleClosePlayer}
              onOpenPassImpact={(editionLang, initiative) => {
                setPassEdition({ lang: editionLang, initiative });
                setPassModalOpen(true);
              }}
              onSaveSession={async (sess) => {
                await saveLearnerSession(sess, testMode);
              }}
              onToast={showToast}
            />
          )}

          {view === 'observatory' && canAccessExecutor && (
            <ImpactObservatory
              testMode={testMode}
              lang={lang}
              t={t}
              canAccessExecutor={canAccessExecutor}
              authToken={authToken}
              experiences={experiences}
              initiatives={initiatives}
              sessions={sessions}
              impactChains={impactChains}
              onToast={showToast}
            />
          )}
        </Suspense>
      </main>

      {view !== 'learn' && (
        <footer className="border-t border-emeraldBrand/15 bg-surface/50 py-5 px-4 text-center text-xs text-inkMuted">
          <p>{t.footerTag}</p>
        </footer>
      )}

      {/* MODALS */}
      <TeamPortalModal
        open={teamModalOpen}
        t={t}
        authConfigured={authConfigured}
        onClose={() => setTeamModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <DiagnosticsModal
        open={diagModalOpen}
        t={t}
        running={diagRunning}
        results={diagResults}
        onRerun={() => void handleRunSystemDiagnostics()}
        onClose={() => setDiagModalOpen(false)}
      />

      <PassImpactModal
        open={passModalOpen}
        lang={passEdition?.lang || lang}
        t={i18n[passEdition?.lang || lang]}
        initiative={passEdition?.initiative || activeInitiative}
        onClose={() => {
          setPassModalOpen(false);
          setPassEdition(null);
        }}
        onSaveChain={async (chain) => {
          await saveImpactChain(chain, testMode);
        }}
        onCopyText={(txt) => void handleCopyText(txt)}
        onToast={showToast}
      />

      <WipeModal
        open={wipeModalOpen}
        t={t}
        wiping={wiping}
        onCancel={() => setWipeModalOpen(false)}
        onConfirm={() => void handleWipeTestData()}
      />

      {/* TOAST CONTAINER */}
      <div aria-live="polite" className="fixed bottom-5 end-5 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((toast) => {
          const cls =
            toast.type === 'success'
              ? 'bg-emeraldBrand text-obsidian'
              : toast.type === 'error'
                ? 'bg-red-600 text-white'
                : toast.type === 'warning'
                  ? 'bg-amber-400 text-obsidian'
                  : 'bg-surfaceLight text-inkLight border border-emeraldBrand/30';
          return (
            <div
              key={toast.id}
              className={`${cls} px-4 py-3 rounded-2xl shadow-lg text-xs sm:text-sm font-extrabold pointer-events-auto transition-all`}
            >
              {toast.message}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AtharWorkspace />
    </ErrorBoundary>
  );
}
