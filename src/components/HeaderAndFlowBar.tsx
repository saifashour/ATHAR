import {Access} from '../learn/Access';
import type { I18nDict } from '../i18n.ts';
import type { Lang, ViewId } from '../types.ts';

interface HeaderAndFlowBarProps {
  lang: Lang;
  t: I18nDict;
  view: ViewId;
  isExecutor: boolean;
  previewAsLearner: boolean;
  canAccessExecutor: boolean;
  testMode: boolean;
  pendingCount: number;
  onBrandClick: () => void;
  onEngineFlowClick: () => void;
  onSwitchView: (v: ViewId) => void;
  onToggleTestMode: () => void;
  onRunDiagnostics: () => void;
  onOpenWipeModal: () => void;
  onTogglePreviewAsLearner: () => void;
  onOpenTeamPortalModal: () => void;
  onLockPortal: () => void;
  onToggleLanguage: () => void;
}

export function HeaderAndFlowBar({
  lang,
  t,
  view,
  isExecutor,
  previewAsLearner,
  canAccessExecutor,
  testMode,
  pendingCount,
  onBrandClick,
  onEngineFlowClick,
  onSwitchView,
  onToggleTestMode,
  onRunDiagnostics,
  onOpenWipeModal,
  onTogglePreviewAsLearner,
  onOpenTeamPortalModal,
  onLockPortal,
  onToggleLanguage,
}: HeaderAndFlowBarProps) {
  const navItems: Array<{ id: ViewId; label: string; executorOnly?: boolean }> = [
    { id: 'interview', label: t.navInterview, executorOnly: true },
    {
      id: 'lab',
      label: pendingCount > 0 ? `${t.navLab} (${pendingCount})` : t.navLab,
      executorOnly: true,
    },
    { id: 'learn', label: t.navLearn },
    { id: 'observatory', label: t.navObservatory },
  ];

  const visibleNavItems = navItems.filter((item) => !item.executorOnly || canAccessExecutor);

  return (
    <>
      {/* EXECUTOR PREVIEW-AS-LEARNER BANNER */}
      {isExecutor && previewAsLearner && (
        <div className="bg-emeraldBrand/15 border-b border-emeraldBrand/40 text-emeraldBrand px-4 py-2 text-xs font-bold">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>{t.previewBannerText}</span>
            <button
              type="button"
              onClick={onTogglePreviewAsLearner}
              className="px-3.5 py-1 rounded-xl bg-emeraldBrand text-obsidian hover:bg-emerald-400 text-xs font-extrabold transition-all"
            >
              {t.exitPreviewBtn}
            </button>
          </div>
        </div>
      )}

      {/* ISOLATED TEST MODE + DIAGNOSTIC BANNER */}
      {canAccessExecutor && testMode && (
        <div className="bg-amber-500/15 border-b border-amber-500/40 text-amber-200 px-4 py-2.5 text-xs sm:text-sm font-bold">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
              <span>{t.testBannerText}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onRunDiagnostics}
                className="px-3.5 py-1.5 rounded-xl bg-emeraldBrand text-obsidian hover:bg-emerald-400 text-xs font-extrabold transition-all flex items-center gap-1.5"
              >
                <span aria-hidden="true">⚡</span>
                <span>{t.sysCheckBtn}</span>
              </button>
              <button
                type="button"
                onClick={onOpenWipeModal}
                className="px-3.5 py-1.5 rounded-xl bg-red-500/20 border border-red-500/40 text-red-300 hover:bg-red-500/30 text-xs font-bold transition-all"
              >
                {t.wipeTestBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOP NAVIGATION */}
      <header className="sticky top-0 z-40 bg-obsidian/90 backdrop-blur-md border-b border-emeraldBrand/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between min-h-16 flex-wrap py-2 gap-3">
            {/* Brand */}
            <button
              type="button"
              onClick={onBrandClick}
              className="flex items-center gap-3 text-start focus:outline-none group"
            >
              <div className="w-10 h-10 rounded-2xl bg-emeraldBrand/15 border border-emeraldBrand/40 text-emeraldBrand flex items-center justify-center shadow-glow group-hover:bg-emeraldBrand/25 transition-colors">
                <svg
                  className="w-5 h-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 22v-9" />
                  <path d="M15.17 2.21a1.67 1.67 0 0 1 1.63 0L21 4.57a1.93 1.93 0 0 1 0 3.36L8.82 14.79a1.655 1.655 0 0 1-1.64 0L3 12.43a1.93 1.93 0 0 1 0-3.36z" />
                  <path d="M20 13v3.87a2.06 2.06 0 0 1-1.11 1.83l-6 3.08a1.93 1.93 0 0 1-1.78 0l-6-3.08A2.06 2.06 0 0 1 4 16.87V13" />
                </svg>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-lg sm:text-xl font-extrabold tracking-tight text-inkLight">
                    أثر
                  </span>
                  <span className="text-xs font-extrabold tracking-widest uppercase text-emeraldBrand">
                    ATHAR
                  </span>
                </div>
                <p className={canAccessExecutor ? 'hidden 2xl:block text-[11px] text-inkMuted' : 'hidden sm:block text-[11px] text-inkMuted'}>
                  {t.tagline}
                </p>
              </div>
            </button>

            {/* Desktop Navigation (Role-Aware) */}
            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex items-center gap-1 bg-surface p-1.5 rounded-2xl border border-emeraldBrand/15 shrink-0"
            >
              {visibleNavItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSwitchView(item.id)}
                  aria-current={view === item.id ? 'page' : undefined}
                  className={
                    view === item.id
                      ? 'whitespace-nowrap px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold bg-emeraldBrand text-obsidian shadow-glow transition-all'
                      : 'whitespace-nowrap px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-inkMuted hover:text-inkLight hover:bg-surfaceLight transition-all'
                  }
                >
                  {item.label}
                </button>
              ))}
            </nav>

            {/* Controls: Team Portal + Test Mode + Preview as Learner + Language Toggle */}
            <div className="flex items-center gap-2 flex-wrap">
              {canAccessExecutor && (
                <button
                  type="button"
                  onClick={onToggleTestMode}
                  aria-pressed={testMode}
                  className={
                    testMode
                      ? 'whitespace-nowrap flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-all bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'whitespace-nowrap flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-all bg-surface border-emeraldBrand/20 text-inkMuted hover:text-inkLight'
                  }
                >
                  <span
                    className={
                      testMode
                        ? 'w-2 h-2 rounded-full bg-amber-400 animate-pulse'
                        : 'w-2 h-2 rounded-full bg-inkMuted/50'
                    }
                  />
                  <span className="hidden sm:inline">{t.testModeLabel}</span>
                </button>
              )}

              {canAccessExecutor && (
                <button
                  type="button"
                  onClick={onTogglePreviewAsLearner}
                  className="whitespace-nowrap flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emeraldBrand/25 bg-surface text-emeraldBrand hover:bg-surfaceLight text-xs font-bold transition-all"
                >
                  <span aria-hidden="true">👁️</span>
                  <span className="hidden xl:inline">{t.previewAsLearnerBtn}</span>
                </button>
              )}

              {!isExecutor && (
                <button
                  type="button"
                  onClick={onOpenTeamPortalModal}
                  className="whitespace-nowrap flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emeraldBrand/20 bg-surface text-inkMuted hover:text-inkLight hover:border-emeraldBrand/40 text-xs font-bold transition-all"
                >
                  <span aria-hidden="true">🔒</span>
                  <span className="hidden sm:inline">{t.teamPortalBtn}</span>
                </button>
              )}

              {canAccessExecutor && (
                <button
                  type="button"
                  onClick={onLockPortal}
                  className="whitespace-nowrap flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20 text-xs font-bold transition-all"
                >
                  <span aria-hidden="true">🔓</span>
                  <span className="hidden sm:inline">{t.lockPortalBtn}</span>
                </button>
              )}

              <div className="ath"><Access lang={lang}/></div>
              <button
                type="button"
                onClick={onToggleLanguage}
                className="whitespace-nowrap flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emeraldBrand text-obsidian hover:bg-emerald-400 text-xs sm:text-sm font-extrabold transition-all"
              >
                <span>{t.langSwitch}</span>
              </button>
            </div>
          </div>

          {/* Mobile Navigation (Role-Aware) */}
          <nav
            aria-label="Mobile navigation"
            className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-3 pt-1 thin-scroll"
          >
            {visibleNavItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSwitchView(item.id)}
                aria-current={view === item.id ? 'page' : undefined}
                className={
                  view === item.id
                    ? 'whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold bg-emeraldBrand text-obsidian shadow-glow transition-all'
                    : 'whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-semibold text-inkMuted hover:text-inkLight hover:bg-surfaceLight transition-all'
                }
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* VISUAL ARCHITECTURE FLOW BAR */}
      <div className="border-b border-emeraldBrand/10 bg-surface/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] sm:text-xs font-bold">
            <button
              type="button"
              onClick={onEngineFlowClick}
              className="px-3 py-1.5 rounded-xl bg-emeraldBrand/15 border border-emeraldBrand/30 text-emeraldBrand hover:bg-emeraldBrand/25 transition-all"
            >
              {t.flowEngine}
            </button>
            <span className="text-inkMuted" aria-hidden="true">
              {lang === 'ar' ? '←' : '→'}
            </span>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <span className="px-2.5 py-1 rounded-lg bg-surfaceLight border border-emeraldBrand/15 text-inkLight">
                {t.cat_smart_lessons}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-surfaceLight border border-emeraldBrand/15 text-inkLight">
                {t.cat_simulations}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-surfaceLight border border-emeraldBrand/15 text-inkLight">
                {t.cat_practical_drills}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-surfaceLight border border-emeraldBrand/15 text-inkLight">
                {t.cat_ai_mentorship}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-surfaceLight border border-emeraldBrand/15 text-inkLight">
                {t.cat_assessments}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-surfaceLight border border-emeraldBrand/15 text-inkLight">
                {t.cat_action_plans}
              </span>
            </div>
            <span className="text-inkMuted" aria-hidden="true">
              {lang === 'ar' ? '←' : '→'}
            </span>
            <button
              type="button"
              onClick={() => onSwitchView('learn')}
              className="px-3 py-1.5 rounded-xl bg-surfaceLight border border-emeraldBrand/25 text-emeraldBrand hover:bg-emeraldBrand/15 transition-all"
            >
              {t.flowLearn}
            </button>
            <span className="text-inkMuted" aria-hidden="true">
              {lang === 'ar' ? '←' : '→'}
            </span>
            <button
              type="button"
              onClick={() => onSwitchView('observatory')}
              className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 transition-all"
            >
              {t.flowPass}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
