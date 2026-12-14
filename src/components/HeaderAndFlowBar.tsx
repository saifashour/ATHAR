import { Access } from '../learn/Access';
import type { Lang, ViewId } from '../types.ts';

interface HeaderAndFlowBarProps {
  lang: Lang;
  view: ViewId;
  testMode: boolean;
  pendingCount: number;
  onBrandClick: () => void;
  onSwitchView: (v: ViewId) => void;
  onToggleTestMode: () => void;
  onRunDiagnostics: () => void;
  onOpenWipeModal: () => void;
  onTogglePreviewAsLearner: () => void;
  onLockPortal: () => void;
  onToggleLanguage: () => void;
}

import { Globe2, LogOut, Mic, NotebookPen, ChartNoAxesCombined, Eye, FlaskConical } from 'lucide-react';

export function HeaderAndFlowBar(p: HeaderAndFlowBarProps) {
  const ar = p.lang === 'ar',
    t = (a: string, b: string) => (ar ? a : b);
  return (
    <header className="ath top team-header">
      <a className="skip" href="#main">
        {t('تخطّ إلى المحتوى', 'Skip to content')}
      </a>
      <div className="bound head">
        <button
          className="brand"
          onClick={p.onBrandClick}
          aria-label={t('أثر · بوابة الفريق', 'ATHAR team portal')}
        >
          <img src="/athar.svg" alt="" width="49" height="49" />
          <span lang="ar">أثر</span>
          <b>ATHAR</b>
        </button>
        <nav aria-label={t('بوابة الفريق', 'Team portal')}>
          {(
            [
              ['interview', Mic, t('المقابلات', 'Interviews')],
              ['lab', NotebookPen, t('معمل المبادرات', 'Initiative lab')],
              ['observatory', ChartNoAxesCombined, t('مرصد الأثر', 'Impact')],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              aria-current={p.view === id ? 'page' : undefined}
              onClick={() => p.onSwitchView(id)}
            >
              <Icon />
              {label} {id === 'lab' && p.pendingCount > 0 && <b>{p.pendingCount}</b>}
            </button>
          ))}
        </nav>
        <div className="tools">
          <Access lang={p.lang} />
          <button className="locale" onClick={p.onToggleLanguage} lang={ar ? 'en' : 'ar'}>
            <Globe2 />
            {ar ? 'English' : 'العربية'}
          </button>
          <button className="locale" onClick={p.onLockPortal}>
            <LogOut />
            {t('خروج', 'Sign out')}
          </button>
        </div>
      </div>
      <div className="bound team-bar">
        <strong>
          {p.testMode ? t('اختبار معزول', 'Isolated test') : t('بوابة الفريق', 'Team portal')}
        </strong>
        <div className="actions">
          <button className="plain" onClick={p.onTogglePreviewAsLearner}>
            <Eye />
            {t('معاينة التعلّم', 'Preview learning')}
          </button>
          <button className="plain" aria-pressed={p.testMode} onClick={p.onToggleTestMode}>
            <FlaskConical />
            {p.testMode ? t('إنهاء الاختبار', 'Exit test') : t('وضع الاختبار', 'Test mode')}
          </button>
          {p.testMode && (
            <>
              <button className="plain" onClick={p.onRunDiagnostics}>
                {t('فحص النظام', 'Diagnostics')}
              </button>
              <button className="plain" onClick={p.onOpenWipeModal}>
                {t('مسح بيانات الاختبار', 'Clear test data')}
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
