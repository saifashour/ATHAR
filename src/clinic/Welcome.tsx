import { buildId } from '../services/endpoint';
import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Info,
  BookOpen,
  Route,
  GraduationCap,
  ChartNoAxesCombined,
} from 'lucide-react';
import type { Lang } from '../types';
import { Dialog } from '../learn/Access';
import type { Listing } from './core';
import { useStatus } from './client';
export type Invitation = { start: (id: string) => void; list: Listing[]; test: boolean };
export function Welcome({ lang, pick, resume }: { lang: Lang; pick: () => void; resume?: () => void }) {
  const ar = lang === 'ar',
    t = (a: string, b: string) => (ar ? a : b);
  const [about, show] = useState(false);
  const state = useStatus();
  const Arrow = ar ? ArrowLeft : ArrowRight;
  return (
    <>
      <section className="clinic-hero">
        <div className="clinic-lead">
          <div className="clinic-tag">
            <BookOpen />
            {t('مبادرات إلكترونية', 'Online initiatives')} <i /> <Route />
            {t('مبادرات مخصّصة', 'Personalized initiatives')}
          </div>
          <h1>
            {t('من خبرة حقيقية', 'Real experience,')} <em>{t('لمهارة بتطبّقها', 'skills you can use')}</em>
          </h1>
          <p>
            {t(
              'اختر مبادرة وجرّب مواقف قصيرة. نختار لك تدريبًا حسب إجاباتك، وبعده بتشوف شو تغيّر لما تطبّق المهارة بموقف جديد.',
              'Choose an initiative and try a few scenarios. Your answers shape the practice. Apply the skill to a new task to see what changed.',
            )}
          </p>
          <div className="actions">
            <button className="solid" onClick={pick}>
              {t('اختر مبادرتك', 'Choose an initiative')}
              <Arrow />
            </button>
            {resume && (
              <button className="plain" onClick={resume}>
                <BookOpen />
                {t('أكمل مبادرتي', 'Resume initiative')}
              </button>
            )}
          </div>
        </div>
        <div aria-hidden="true" className="clinic-art">
          <div className="orbit" />
          <div className="orbit inner" />
          <img src="/learn.webp" alt="" width="1536" height="1024" />
          <span className="audio-ring">
            <GraduationCap size={34} />
          </span>
        </div>
      </section>
      <div className="clinic-links line">
        <div className="actions">
          <ChartNoAxesCombined />
          <span>
            {t(
              'تشخيص قصير · تدريب مخصّص · تطبيق مستقل',
              'Quick baseline · Personal practice · Independent task',
            )}
          </span>
        </div>
        <button className="plain" onClick={() => show(true)}>
          <Info />
          {t('حول أثر', 'About ATHAR')}
        </button>
      </div>
      {about && (
        <Dialog title={t('حول أثر', 'About ATHAR')} close={() => show(false)}>
          <p>
            {t(
              'نقارن الأداء قبل التدريب وبعده بمواقف مختلفة تقيس نفس المهارات. في المبادرات ذات الإجابات المفتوحة، يراجع الذكاء الاصطناعي الأدلة وفق أربعة معايير. هذا تقدير تعليمي قابل للمراجعة.',
              'Different tasks check the same skills before and after training. For open responses, AI reviews evidence against four criteria. Results are learning estimates open to review.',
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
                    'تعذّر الوصول إلى خادم التعلّم. التدريب الذاتي متاح.',
                    'Learning server unavailable. Self-practice is available.',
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
            <small>
              {t('التخزين المضبوط للنتائج · PostgreSQL', 'Results storage configured · PostgreSQL')}
            </small>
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
