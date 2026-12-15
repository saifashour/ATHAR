import { lessonKey } from './model';
import { Welcome, type Invitation } from '../clinic/Welcome';
import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Globe2,
  Users,
  LibraryBig,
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
  lesson?: boolean;
  parallel?: boolean;
  lang: Lang;
};
export function Header({
  lang,
  tab,
  navigate,
  toggle,
  team,
  view,
}: {
  lang: Lang;
  tab: Tab;
  navigate: (v: Tab) => void;
  toggle: () => void;
  team?: () => void;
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
              ['learning', BookOpen, t('مبادراتي', 'My initiatives')],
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
        </nav>
        <div className="tools">
          <Access lang={lang} />
          <button className="locale" onClick={toggle} lang={ar ? 'en' : 'ar'}>
            <Globe2 />
            {ar ? 'English' : 'العربية'}
          </button>
          {team && (
            <button
              className="locale team-entry"
              title={t('بوابة الفريق', 'Team portal')}
              aria-label={t('بوابة الفريق', 'Team portal')}
              onClick={team}
            >
              <Users />
              <span>{t('بوابة الفريق', 'Team portal')}</span>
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
  open: openBase,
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
  const lessons: Card[] = (invite?.list ?? [])
    .filter((l) => l.learning)
    .map((l) => ({
      id: l.id,
      lang: l.lang,
      title: l.title,
      lesson: true,
      intro: t(
        'جرّب موقفًا، وتدرّب على نقطة محدّدة، ثم طبّقها في موقف جديد.',
        'Try a task, practise a skill, then apply it in a new situation.',
      ),
    }));
  const all: Card[] = [...lessons, ...remote, ...tracks];
  function open(id: string) {
    if (invite && lessons.some((l) => l.id === id)) invite.start(id);
    else openBase(id);
  }
  const [query, search] = useState(''),
    [modal, show] = useState<'match' | 'reset' | null>(null);
  const key = 'athar:bookmarks:' + testMode;
  const [saved, set] = useState(() => read<string[]>(key, []));
  function bookmark(id: string) {
    const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
    store(key, next);
    set(next);
  }
  const progress = (c: Card) => {
    if (c.lesson) {
      const data = read<{ screen?: { stage: string } } | null>(lessonKey(testMode, c.id), null);
      return data?.screen ? { phase: data.screen.stage } : null;
    }
    return read<Progress | null>(journeyKey(c.id, c.parallel ? 'both' : lang, testMode, !!c.local), null);
  };
  const matches = all.filter(
    (c) =>
      (tab === 'saved' ? saved.includes(c.id) : tab === 'learning' ? !!progress(c) : true) &&
      normalize(c.title + ' ' + c.intro).includes(normalize(query.trim())),
  );
  const discover = tab === 'discover';
  useEffect(() => {
    search('');
  }, [tab]);
  const title = discover
    ? t('المبادرات الإلكترونية', 'Online initiatives')
    : tab === 'saved'
      ? t('المبادرات المحفوظة', 'Saved initiatives')
      : t('مبادراتي', 'My initiatives');
  const resume = all.find((c) => progress(c) && progress(c)?.phase !== 'result');
  return (
    <div className="ath bound home">
      {discover && (
        <Welcome
          lang={lang}
          pick={() => show('match')}
          resume={resume ? () => open(resume.id) : undefined}
        />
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
        <div className="shelf">
          {matches.map((c) => {
            const p = progress(c),
              idx = c.id === 'capstone' ? 4 : c.local ? ids.indexOf(c.id) : 3;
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
                      {c.local
                        ? t('تدريب مستوحى من الخبرات', 'Experience-inspired practice')
                        : t('مبادرة مجتمعية', 'Community initiative')}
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
                  <p dir="auto" lang={c.lesson ? lang : c.lang}>
                    {c.intro}
                  </p>
                  {!p && (
                    <strong className="resume">
                      <Play />
                      {t('ابدأ المبادرة', 'Start initiative')}
                    </strong>
                  )}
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
        {!matches.length && (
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
              {query ? t('مسح البحث', 'Clear search') : t('المبادرات الإلكترونية', 'Online initiatives')}
            </button>
          </div>
        )}
      </section>
      <div className="line foot">
        <small>
          {t(
            'التدريبات المستوحاة من الخبرات أمثلة تعليمية، وليست مقابلات ميدانية موثّقة؛ نتائجها منفصلة عن إحصاءات الأثر.',
            'Experience-inspired exercises are authored practice, not documented field interviews; their results are separate from field impact statistics.',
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
                      t('أختبر فكرة مشروع تخرّجي', 'Test my graduation project idea'),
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
