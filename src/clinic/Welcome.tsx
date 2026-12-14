import { buildId } from '../services/endpoint';
import { useState } from 'react';
import {
  AudioLines,
  ArrowLeft,
  ArrowRight,
  Clock3,
  NotebookPen,
  Info,
  MessagesSquare,
  ScanText,
} from 'lucide-react';
import type { Lang } from '../types';
import { Dialog } from '../learn/Access';
import { demo, type Listing } from './core';
import { useStatus } from './client';
import { read } from '../learn/model';
export type Invitation = { start: (id: string) => void; share: () => void; list: Listing[]; test: boolean };
export function Welcome({ lang, invite }: { lang: Lang; invite: Invitation }) {
  const ar = lang === 'ar',
    t = (a: string, b: string) => (ar ? a : b);
  const [about, show] = useState(false);
  const state = useStatus();
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const first = invite.list.find((x) => x.lang === lang) || invite.list[0];
  const saved = read<string>('athar:recentClinic:' + invite.test, '');
  const resume = saved && (saved === demo || invite.list.some((l) => l.id === saved));
  return (
    <>
      <section className="clinic-hero">
        <div className="clinic-lead">
          <div className="clinic-tag">
            <AudioLines />
            {t('مقابلة تفاعلية', 'Interactive interview')} <i /> <Clock3 />
            {t('٥–٨ دقائق', '5–8 minutes')}
          </div>
          <h1>
            {t('شو بدك تقدر تعمل', 'What would you like to do')}{' '}
            <em>{t('بعد جلستك؟', 'after your session?')}</em>
          </h1>
          <p>
            {t(
              'احكِ عن موقف عشته. نحدّد مهارة تحتاجها، نتدرّب عليها، وبعدين تشوف الفرق بين إجابتين من كلامك.',
              'Tell us about a real situation. Practise one skill that matters to you, then see what changed in your own words.',
            )}
          </p>
          <div className="actions">
            <button className="solid" onClick={() => invite.start(resume ? saved : first?.id || demo)}>
              {resume ? t('أكمل مقابلتي', 'Resume my interview') : t('ابدأ مقابلتي', 'Start my interview')}{' '}
              <Arrow />
            </button>
            <button className="plain" onClick={invite.share}>
              <NotebookPen />
              {t('شارك خبرتك', 'Share your experience')}
            </button>
          </div>
        </div>
        <div aria-hidden="true" className="clinic-art">
          <div className="orbit" />
          <div className="orbit inner" />
          <img src="/learn.webp" alt="" width="1536" height="1024" />
          <span className="audio-ring">
            {[6, 13, 22, 12, 28, 18, 7, 14, 20, 9, 5].map((h, i) => (
              <i key={i} style={{ height: h }} />
            ))}
          </span>
        </div>
      </section>
      <div className="clinic-links line">
        <div className="actions">
          <ScanText />
          <span>
            {first ? first.title : t('جرّب مقابلة التدريب الأولى', 'Try your first internship interview')}
          </span>
        </div>
        <button className="plain" onClick={() => show(true)}>
          <Info />
          {t('حول أثر', 'About ATHAR')}
        </button>
      </div>
      {invite.list.length > 0 && (
        <section className="clinic-live stack">
          <h2>{t('مقابلات من خبرة المجتمع', 'Interviews from the community')}</h2>
          {[
            ...invite.list,
            { id: demo, title: t('مقابلة التدريب الأولى · تجريبية', 'First internship · Practice') },
          ].map((c) => (
            <button key={c.id} className="choice" onClick={() => invite.start(c.id)}>
              <MessagesSquare />
              <span dir="auto">{c.title}</span>
              <Arrow />
            </button>
          ))}
        </section>
      )}
      {about && (
        <Dialog title={t('حول أثر', 'About ATHAR')} close={() => show(false)}>
          <p>
            {t(
              'نقارن إجابتين مستقلتين بأربعة معايير ثابتة. النتيجة تقدير تعليمي قابل للمراجعة.',
              'We compare two independent answers on four fixed criteria. The result is a reviewable learning estimate.',
            )}
          </p>
          <b>
            {t('إصدار الواجهة', 'App build')} · <bdi>{buildId}</bdi>
            <br />
            {t('الخادم', 'Server')} · <bdi>{state?.failure || state?.revision || '…'}</bdi>
          </b>
          <p>
            {!state
              ? t('جارٍ التحقّق…', 'Checking…')
              : state.failure
                ? t(
                    'تعذّر الوصول إلى خادم المقابلات. التدريب الذاتي متاح.',
                    'Interview server unavailable. Self-practice is available.',
                  )
                : state.configured
                  ? t(
                      'تم ضبط مفتاح الخدمة. يُختبر الاتصال عند بدء التقييم.',
                      'Service key configured. Availability is checked during assessment.',
                    )
                  : t(
                      'التقييم الآلي غير متاح حاليًا. يمكنك التدريب بنفسك.',
                      'AI scoring unavailable. Self-practice is available.',
                    )}
          </p>
          {state?.renderLocal && (
            <small>
              {t(
                'النتائج محفوظة محليًا على Render. قد تضيع عند إعادة التشغيل إذا لم يكن التخزين دائمًا.',
                'Results are stored locally on Render. Without a persistent disk, a restart can erase them.',
              )}
            </small>
          )}
          {state?.storage === 'postgres' && (
            <small>{t('التخزين المضبوط للمقابلات · PostgreSQL', 'Interview storage configured · PostgreSQL')}</small>
          )}
          {state?.storage === 'practice' && (
            <small>
              {t(
                'وضع التدريب فقط. حفظ القياسات الميدانية غير مفعّل.',
                'Practice only. Field records are disabled.',
              )}
            </small>
          )}
        </Dialog>
      )}
    </>
  );
}
