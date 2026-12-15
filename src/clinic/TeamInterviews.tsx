import { useState, type ReactNode } from 'react';
import { Mic, BookOpen, MessagesSquare } from 'lucide-react';
import { ClinicStudio } from './Studio';
import { Room } from './Room';
import { demo } from './core';
import { useCatalog } from './client';
import type { Lang, Initiative, Experience } from '../types';

type Props = {
  lang: Lang;
  token: string;
  test: boolean;
  initiatives: Initiative[];
  experiences: Experience[];
  children: (visible: boolean) => ReactNode;
};
export function TeamInterviews({ token, lang, test, initiatives, experiences, children }: Props) {
  const t = (a: string, b: string) => (lang === 'ar' ? a : b);
  const [tool, set] = useState<'field' | 'design' | 'try'>('field');
  const [id, select] = useState('');
  const list = useCatalog(test, token, tool === 'try' ? 1 : 0);
  const close = () => select('');
  return (
    <>
      <section className="ath team-tools" aria-label={t('أدوات الفريق', 'Team tools')}>
        {(
          [
            [
              'field',
              Mic,
              t('مقابلة ميدانية', 'Field interview'),
              t('سجّل الخبرة بالصوت أو النص', 'Capture audio or text'),
            ],
            [
              'design',
              BookOpen,
              t('تصميم مبادرة تطبيقية', 'Design a lesson'),
              t('حوّل موقفًا إلى درس قابل للقياس', 'Build a measurable activity'),
            ],
            [
              'try',
              MessagesSquare,
              t('محاكاة مقابلة', 'Interview simulation'),
              t('جرّب أسئلة المتابعة بشكل خاص', 'Try follow-ups privately'),
            ],
          ] as const
        ).map(([name, Icon, label, hint]) => (
          <button
            key={name}
            aria-pressed={tool === name}
            onClick={() => {
              set(name);
              close();
            }}
          >
            <Icon />
            <span>
              {label}
              <small>{hint}</small>
            </span>
          </button>
        ))}
      </section>
      <div hidden={tool !== 'field'}>{children(tool === 'field')}</div>
      {tool === 'design' && (
        <ClinicStudio
          key={lang + ':' + test}
          token={token}
          lang={lang}
          test={test}
          initiatives={initiatives}
          experiences={experiences}
        />
      )}
      {tool === 'try' &&
        (id ? (
          <Room
            key={id}
            id={id}
            lang={lang}
            token={token}
            test={test}
            title={list.find((x) => x.id === id)?.title}
            exit={close}
            alternative={close}
          />
        ) : (
          <section className="ath paper stack">
            <h1>{t('اختبر المقابلة مع الفريق', 'Test a team interview')}</h1>
            <p>
              {t(
                'تتغيّر أسئلة المتابعة حسب الإجابة. لا تدخل المحاكاة في قياس أثر المبادرات.',
                'Follow-ups adapt to the response. Simulations are excluded from initiative results.',
              )}
            </p>
            {[{ id: demo, title: t('مقابلة التدريب الأولى', 'First internship interview') }, ...list].map(
              (c) => (
                <button key={c.id} className="choice" onClick={() => select(c.id)}>
                  <MessagesSquare />
                  <span dir="auto">{c.title}</span>
                </button>
              ),
            )}
          </section>
        ))}
    </>
  );
}
