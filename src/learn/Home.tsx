import { Welcome, type Invitation } from '../clinic/Welcome';
import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Globe2,
  ChartNoAxesCombined,
  Users,
  LibraryBig,
  Sparkles,
  Clock3,
  Search,
  Compass,
  Layers,
  Trash2,
  Play,
  Check,
  Route,
  GraduationCap,
} from 'lucide-react';
import type { Lang } from '../types';
import { catalog, ids } from './catalog';
import { Access, Dialog } from './Access';
import { Art } from './Art';
import { clearSession, journeyKey, read, store, type Progress } from './model';

export type Tab = 'discover' | 'learning' | 'saved';
export type Card = {
  id: string;
  title: string;
  intro: string;
  local?: boolean;
  parallel?: boolean;
  lang: Lang;
};
export function Header({
  lang,
  tab,
  navigate,
  toggle,
  team,
  impact,
  view,
}: {
  lang: Lang;
  tab: Tab;
  navigate: (v: Tab) => void;
  toggle: () => void;
  team?: () => void;
  impact?: () => void;
  view?: string;
}) {
  const ar = lang === 'ar',
    t = (a: string, b: string) => (ar ? a : b);
  return (
    <header className="ath top">
      <a href="#main" className="skip">
        {t('تخطّ إلى المحتوى', 'Skip to content')}
      </a>
      <div className="bound head">
        <button
          className="brand"
          onClick={() => navigate('discover')}
          aria-label={t('أثر ATHAR الرئيسية', 'أثر ATHAR home')}
        >
          <img src="/athar.svg" alt="" width="49" height="49" />
          <span lang="ar">أثر</span>
          <b>ATHAR</b>
        </button>
        <nav aria-label={t('التنقّل الرئيسي', 'Primary')}>
          {(
            [
              ['discover', Compass, t('استكشف', 'Explore')],
              ['learning', BookOpen, t('تعلّمي', 'My learning')],
              ['saved', Bookmark, t('المحفوظات', 'Saved')],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              aria-current={view !== 'observatory' && tab === id ? 'page' : undefined}
              onClick={() => navigate(id)}
            >
              <Icon />
              {label}
            </button>
          ))}
          {impact && (
            <button onClick={impact} aria-current={view === 'observatory' ? 'page' : undefined}>
              <ChartNoAxesCombined />
              {t('مرصد الأثر', 'Impact')}
            </button>
          )}
        </nav>
        <div className="tools">
          <Access lang={lang} />
          <button className="locale" onClick={toggle} lang={ar ? 'en' : 'ar'}>
            <Globe2 />
            {ar ? 'English' : 'العربية'}
          </button>
          {team && (
            <button
              className="icon"
              title={t('بوابة الفريق', 'Team portal')}
              aria-label={t('بوابة الفريق', 'Team portal')}
              onClick={team}
            >
              <Users />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
export function Home({
  lang,
  tab,
  navigate,
  open,
  invite,
  remote = [],
  testMode = false,
}: {
  lang: Lang;
  tab: Tab;
  navigate: (t: Tab) => void;
  open: (id: string) => void;
  invite?: Invitation;
  remote?: Card[];
  testMode?: boolean;
}) {
  const ar = lang === 'ar',
    t = (a: string, b: string) => (ar ? a : b);
  const tracks = useMemo(
    () => catalog(lang).map((p, i) => ({ id: ids[i], title: p.title, intro: p.intro, lang, local: true })),
    [lang],
  );
  const all: Card[] = [...remote, ...tracks];
  const [query, search] = useState(''),
    [modal, show] = useState<'match' | 'reset' | null>(null);
  const key = 'athar:bookmarks:' + testMode;
  const [saved, set] = useState(() => read<string[]>(key, []));
  function bookmark(id: string) {
    const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
    store(key, next);
    set(next);
  }
  const progress = (c: Card) =>
    read<Progress | null>(journeyKey(c.id, c.parallel ? 'both' : lang, testMode, !!c.local), null);
  const matches = all.filter(
    (c) =>
      (tab === 'saved' ? saved.includes(c.id) : tab === 'learning' ? !!progress(c) : true) &&
      normalize(c.title + ' ' + c.intro).includes(normalize(query.trim())),
  );
  const clinicResume =
    invite && tab === 'learning' ? read<string>('athar:recentClinic:' + invite.test, '') : '';
  const discover = tab === 'discover';
  useEffect(() => {
    search('');
  }, [tab]);
  const title = discover
    ? t('استكشف المبادرات', 'Explore initiatives')
    : tab === 'saved'
      ? t('المبادرات المحفوظة', 'Saved initiatives')
      : t('تعلّمي', 'My learning');
  const resume = all.find((c) => progress(c) && progress(c)?.phase !== 'result');
  return (
    <div className="ath bound home">
      {discover && invite && <Welcome lang={lang} invite={invite} />}
      {discover && !invite && (
        <section className="hero">
          <div className="lead">
            <div className="kicker">
              <Sparkles />
              {t('تعلّم تكيّفي', 'Adaptive learning')}
            </div>
            <h1>
              {t('تجربة تعلّم ', 'Learning ')}
              <em>{t('تشبهك', 'that fits you')}</em>
            </h1>
            <p>
              {t(
                'اكتشف مهاراتك، وتدرّب على مواقف واقعية في مسار يتغيّر مع كل إجابة.',
                'Discover your strengths and practise real situations on a path that adapts to your answers.',
              )}
            </p>
            <div className="actions">
              <button className="solid" onClick={() => show('match')}>
                <Route />
                {t('خصّص مساري', 'Find my path')}
              </button>
              {resume && (
                <button className="plain" onClick={() => open(resume.id)}>
                  <Play />
                  {t('أكمل تعلّمي', 'Resume')}
                </button>
              )}
            </div>
          </div>
          <div className="heroArt">
            <img src="/learn.webp" alt="" width={1536} height={1024} />
          </div>
        </section>
      )}
      <section aria-labelledby="catalog">
        <div className="line catalog-head">
          {discover ? <h2 id="catalog">{title}</h2> : <h1 id="catalog">{title}</h1>}
          <label className="search">
            <Search />
            <input
              type="search"
              placeholder={t('ابحث عن مبادرة...', 'Search initiatives…')}
              aria-label={t('ابحث عن مبادرة', 'Search initiatives')}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
        </div>
        {!discover && (
          <p className="note">
            {t(
              'تُحفظ اختياراتك وتقدّمك في علامة التبويب هذه فقط.',
              'Your choices and progress stay in this tab only.',
            )}
          </p>
        )}
        <span className="sr-only" role="status">
          {matches.length} {t('مبادرات', 'initiatives')}
        </span>
        {clinicResume && invite && (
          <button className="choice mb-5" onClick={() => invite.start(clinicResume)}>
            <Play />
            {t('افتح آخر مقابلة', 'Open last interview')}
          </button>
        )}
        <div className="shelf">
          {matches.map((c) => {
            const p = progress(c),
              idx = c.local ? ids.indexOf(c.id) : all.indexOf(c) % 3;
            const marked = saved.includes(c.id);
            return (
              <article className={'ticket color' + idx} key={c.id}>
                <div className="paint">
                  <Art index={idx} />
                  <button
                    className="icon mark"
                    onClick={() => bookmark(c.id)}
                    aria-pressed={marked}
                    aria-label={t('حفظ ', 'Save ') + c.title}
                  >
                    <Bookmark fill={marked ? 'currentColor' : 'none'} />
                  </button>
                </div>
                <div className="copy">
                  <div className="meta">
                    <span>
                      {c.local ? <GraduationCap /> : <Users />}
                      {c.local ? t('تدريب عملي', 'Practice') : t('خبرة مجتمعية', 'Community')}
                    </span>
                    <span>
                      {c.local ? (
                        <>
                          <Clock3 />
                          {t('٥–٨ دقائق', '5–8 min')}
                        </>
                      ) : (
                        <>
                          <Layers />
                          {t('مسار تكيّفي', 'Adaptive path')}
                        </>
                      )}
                    </span>
                  </div>
                  <h3 lang={c.lang} dir="auto">
                    <button onClick={() => open(c.id)}>{c.title}</button>
                  </h3>
                  <p dir="auto" lang={c.lang}>
                    {c.intro}
                  </p>
                  {p && (
                    <strong className="resume">
                      {p.phase === 'result' ? (
                        <>
                          <Check />
                          {t('مكتمل · عرض النتيجة', 'Completed · View results')}
                        </>
                      ) : (
                        <>
                          <Play />
                          {t('متابعة المسار', 'Continue')}
                        </>
                      )}
                    </strong>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        {!matches.length && !clinicResume && (
          <div className="empty stack">
            <LibraryBig />
            <h3>
              {query
                ? t('لا توجد نتائج مطابقة', 'No matches')
                : tab === 'saved'
                  ? t('لم تحفظ أي مبادرة بعد', 'No saved initiatives yet')
                  : t('ابدأ مبادرة لتظهر هنا', 'Start an initiative to see it here')}
            </h3>
            <button className="solid" onClick={() => (query ? search('') : navigate('discover'))}>
              {query ? t('مسح البحث', 'Clear search') : t('استكشف المبادرات', 'Explore initiatives')}
            </button>
          </div>
        )}
      </section>
      <div className="line foot">
        <small>
          {t(
            'التدريبات العملية منفصلة عن إحصاءات المبادرات الميدانية.',
            'Practice activities are separate from field initiative statistics.',
          )}
        </small>
        <button className="plain" onClick={() => show('reset')}>
          <Trash2 />
          {t('إنهاء الجلسة', 'End session')}
        </button>
      </div>
      {modal === 'match' && (
        <Dialog close={() => show(null)} title={t('ما الذي تريد إنجازه؟', 'What do you want to do?')}>
          <p>
            {t(
              'اختر هدفًا لنحدّد المهارات التي تحتاجها بمواقف قصيرة.',
              'Choose a goal. A few short scenarios will help identify what to practise.',
            )}
          </p>
          {all.map((c) => (
            <button
              key={c.id}
              className="choice"
              onClick={() => {
                show(null);
                open(c.id);
              }}
            >
              <Route />
              <span dir="auto">
                {c.local
                  ? [
                      t('أستعد لمقابلة', 'Prepare for an interview'),
                      t('أطوّر سيرتي الذاتية', 'Improve my CV'),
                      t('أطلب فرصة تدريب', 'Ask for an internship'),
                    ][ids.indexOf(c.id)]
                  : c.title}
              </span>
            </button>
          ))}
        </Dialog>
      )}
      {modal === 'reset' && (
        <Dialog close={() => show(null)} title={t('إنهاء الجلسة؟', 'End session?')}>
          <p>
            {t(
              'ستُمسح المسودات والتقدّم والمحفوظات من هذا التبويب. نزّل خطتك أولًا إذا أردت الاحتفاظ بها.',
              'Drafts, progress and bookmarks in this tab will be cleared. Download any plans you want to keep first.',
            )}
          </p>
          <div className="line">
            <button className="plain" onClick={() => show(null)}>
              {t('إلغاء', 'Cancel')}
            </button>
            <button
              className="solid"
              onClick={() => {
                clearSession();
                set([]);
                search('');
                show(null);
                navigate('discover');
              }}
            >
              {t('مسح الجلسة', 'Clear session')}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
function normalize(s: string) {
  return s.toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا');
}
