import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  Accessibility,
  X,
  Volume2,
  Square,
  Sun,
  MoveVertical,
  Eye,
  Focus,
  RotateCcw,
  BookOpen,
  Mic,
} from 'lucide-react';
import { read, store } from './model';
import type { Lang } from '../types';
const defaults = { zoom: 100, contrast: false, space: false, motion: false, focus: false, simple: false };
const key = 'access-v2';
export function Dialog({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = dialog.current!;
    el.showModal();
    return () => {
      el.close();
      if (prev?.isConnected) prev.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      className="ath popup"
      ref={dialog}
      aria-labelledby="popup-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="stack">
        <div className="line">
          <h2 id="popup-title">{title}</h2>
          <button
            className="icon"
            aria-label={document.documentElement.lang === 'ar' ? 'إغلاق' : 'Close'}
            onClick={close}
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Access({ lang }: { lang: Lang }) {
  const ar = lang === 'ar',
    t = (a: string, b: string) => (ar ? a : b);
  const [open, show] = useState(false);
  const [pref, set] = useState(() => read(key, defaults));
  useEffect(() => {
    const d = document.documentElement;
    d.style.fontSize = pref.zoom + '%';
    for (const k of ['contrast', 'space', 'motion', 'focus', 'simple'] as const)
      d.classList.toggle('a-' + k, pref[k]);
    store(key, pref);
    window.dispatchEvent(new Event('atharAccess'));
  }, [pref]);
  const options = [
    ['contrast', Sun, t('تباين عالٍ', 'High contrast')],
    ['space', MoveVertical, t('تباعد أكبر بين السطور', 'Extra line spacing')],
    ['motion', Eye, t('تقليل الحركة', 'Reduce motion')],
    ['focus', Focus, t('إخفاء الرسومات للتركيز', 'Hide illustrations')],
    ['simple', BookOpen, t('عرض الشرح خطوة بخطوة', 'Step-by-step explanations')],
  ] as const;
  return (
    <>
      <button className="access" onClick={() => show(true)} aria-label={t('سهولة الوصول', 'Accessibility')}>
        <Accessibility />
        <span>{t('سهولة الوصول', 'Accessibility')}</span>
      </button>
      {open && (
        <Dialog close={() => show(false)} title={t('سهولة الوصول', 'Accessibility')}>
          <label>
            {t('حجم النص', 'Text size')} <bdi>{pref.zoom}%</bdi>
            <input
              className="w-full"
              type="range"
              min={100}
              max={200}
              step={10}
              value={pref.zoom}
              onChange={(e) => set({ ...pref, zoom: +e.target.value })}
            />
          </label>
          {options.map(([k, Icon, label]) => (
            <label key={k} className="switch">
              <Icon />
              {label}
              <input type="checkbox" checked={pref[k]} onChange={() => set({ ...pref, [k]: !pref[k] })} />
            </label>
          ))}
          <p>
            {t(
              'استخدم Tab للتنقل، وEnter للاختيار، وEsc لإغلاق النافذة. تتوفر القراءة الصوتية حسب دعم الجهاز.',
              'Use Tab to navigate, Enter to select and Esc to close. Audio depends on device support.',
            )}
          </p>
          <div className="line">
            <button className="plain" onClick={() => set(defaults)}>
              <RotateCcw />
              {t('إعادة الضبط', 'Reset')}
            </button>
            <button className="solid" onClick={() => show(false)}>
              {t('تم', 'Done')}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
export function Listen({ lang, text }: { lang: Lang; text: string }) {
  const [busy, set] = useState(false),
    [fail, error] = useState(false);
  const ar = lang === 'ar';
  useEffect(
    () => () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    },
    [text, lang],
  );
  if (!('speechSynthesis' in window)) return null;
  const run = () => {
    const synth = window.speechSynthesis;
    if (busy) {
      synth.cancel();
      set(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = ar ? 'ar-JO' : 'en-US';
    u.rate = 0.93;
    const voice = synth.getVoices().find((v) => v.lang.startsWith(lang));
    if (voice) u.voice = voice;
    u.onend = () => set(false);
    u.onerror = (e) => {
      set(false);
      if (!['interrupted', 'canceled'].includes(e.error)) error(true);
    };
    set(true);
    error(false);
    synth.speak(u);
  };
  return (
    <>
      <button className="plain" onClick={run}>
        {busy ? <Square /> : <Volume2 />}
        {busy ? (ar ? 'إيقاف' : 'Stop') : ar ? 'استمع' : 'Listen'}
      </button>
      {fail && (
        <span role="status">
          {ar ? 'تعذّرت القراءة الصوتية على هذا الجهاز.' : 'Speech unavailable on this device.'}
        </span>
      )}
    </>
  );
}
export function Dictate({ lang, add }: { lang: Lang; add: (value: string) => void }) {
  const Rec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const live = useRef<any>(null),
    [active, set] = useState(false),
    [err, error] = useState(false);
  useEffect(
    () => () => {
      live.current?.abort();
    },
    [],
  );
  if (!Rec) return null;
  const ar = lang === 'ar';
  function start() {
    if (active) {
      live.current?.stop();
      return;
    }
    try {
      const r = (live.current = new Rec());
      r.lang = ar ? 'ar-JO' : 'en-US';
      r.onresult = (e: any) => add(e.results[0][0].transcript);
      r.onerror = () => error(true);
      r.onend = () => set(false);
      error(false);
      r.start();
      set(true);
    } catch {
      error(true);
      set(false);
    }
  }
  return (
    <>
      <button className="plain" onClick={start}>
        <Mic />
        {active ? (ar ? 'إيقاف الإملاء' : 'Stop dictation') : ar ? 'إملاء صوتي' : 'Dictate'}
      </button>
      <small>{ar ? 'قد يعالج المتصفح الصوت عبر الإنترنت.' : 'Your browser may process speech online.'}</small>
      {err && (
        <p role="status">
          {ar ? 'تعذر الإملاء. يمكنك الكتابة.' : 'Dictation unavailable. You can type instead.'}
        </p>
      )}
    </>
  );
}
