import { useState } from 'react';
import type { Lang, LearnerSession } from '../types';
import { evidence } from './model';
import { followId, windowMs } from './impact';

export function Follow({
  sessions,
  lang,
  initiativeId,
  back,
  save,
}: {
  sessions: LearnerSession[];
  lang: Lang;
  initiativeId: string;
  back: () => void;
  save: (s: LearnerSession) => Promise<void>;
}) {
  const [state, set] = useState('idle');
  const id = new URLSearchParams(location.hash.slice(1)).get('follow');
  const session = sessions.find(
    (s) =>
      s.id === id &&
      s.initiativeId === initiativeId &&
      s.category === 'assessments' &&
      evidence(s.identifiedGap),
  );
  const t = (a: string, b: string) => (lang === 'ar' ? a : b);
  async function send(yes: boolean) {
    if (!session || state === 'saving' || Date.now() < session.createdAt + windowMs) return;
    set('saving');
    try {
      await save({
        id: followId(session.id),
        initiativeId,
        initiativeTitle: session.initiativeTitle,
        category: 'action_plans',
        score: yes ? 100 : 0,
        identifiedGap: yes ? 'yes' : 'no',
        createdAt: Date.now(),
      });
      set('done');
    } catch {
      set('failed');
    }
  }
  return (
    <section className="ath journey">
      <div className="paper stack">
        <h1>{t('متابعة بعد ٤٨ ساعة', '48-hour follow-up')}</h1>
        {!session ? (
          <p role="status">
            {t(
              'نبحث عن تقييمك. إن لم يظهر فتحقّق من الرابط واتصالك.',
              'Looking up your assessment. If it does not load, check your link and connection.',
            )}
          </p>
        ) : state === 'done' || sessions.some((s) => s.id === followId(session.id)) ? (
          <p role="status">
            {t('شكرًا لك. سُجّلت الإجابة لهذه الجلسة.', 'Thank you. This session already has a response.')}
          </p>
        ) : Date.now() < session.createdAt + windowMs ? (
          <p>
            {t('افتح هذا الرابط مرة أخرى بعد', 'Reopen this link after')}{' '}
            {new Date(session.createdAt + windowMs).toLocaleString(lang)}
          </p>
        ) : (
          <>
            <p dir="auto">{session.initiativeTitle}</p>
            <h2>
              {t(
                'هل نفّذت خطوة واحدة على الأقل من خطتك خلال أول ٤٨ ساعة؟',
                'Did you complete at least one planned action in the first 48 hours?',
              )}
            </h2>
            <p>
              {t(
                'المشاركة اختيارية. تُسجّل الإجابة مرة واحدة وترتبط بجلسة التقييم دون إرسال مسوّدتك.',
                'Optional. Your answer is recorded once against this assessment, without your draft.',
              )}
            </p>
            <button className="choice" disabled={state === 'saving'} onClick={() => send(true)}>
              {t('نعم، نفّذت خطوة', 'Yes, I completed a step')}
            </button>
            <button className="choice" disabled={state === 'saving'} onClick={() => send(false)}>
              {t('لا، لم أنفّذها خلال المهلة', 'No, I did not complete it within the window')}
            </button>
            {state === 'failed' && (
              <p role="alert">{t('تعذر حفظ المتابعة. حاول ثانية.', 'Could not save. Try again.')}</p>
            )}
          </>
        )}
        <button className="plain" onClick={back}>
          {t('العودة للمبادرات', 'Back to initiatives')}
        </button>
      </div>
    </section>
  );
}
