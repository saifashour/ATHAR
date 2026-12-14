import { useEffect, useState, useRef } from 'react';
import { Header, Home, type Tab } from './Home';
import { catalog, ids } from './catalog';
import { Journey } from './Journey';
import { read, store } from './model';
import type { Lang } from '../types';
import { ErrorBoundary } from '../components/ErrorBoundary';
export default function PracticeApp() {
  const [lang, set] = useState<Lang>(() => read('athar:lang', 'ar'));
  const [tab, change] = useState<Tab>('discover'),
    [id, select] = useState(() => read<string>('athar:active', ''));
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    store('athar:lang', lang);
  }, [lang]);
  useEffect(() => {
    store('athar:active', id);
    main.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [tab, id]);
  function navigate(v: Tab) {
    change(v);
    select('');
  }
  const n = ids.indexOf(id);
  return (
    <ErrorBoundary>
      <Header lang={lang} tab={tab} navigate={navigate} toggle={() => set(lang === 'ar' ? 'en' : 'ar')} />
      <main id="main" className="learner" tabIndex={-1} ref={main}>
        {n >= 0 ? (
          <Journey key={id} lang={lang} id={id} plan={catalog(lang)[n]} onBack={() => select('')} />
        ) : (
          <Home lang={lang} tab={tab} navigate={navigate} open={select} />
        )}
      </main>
    </ErrorBoundary>
  );
}
