import { useEffect, useState } from 'react';
import type { Initiative, Lang, LearnerSession } from '../types.ts';
import { atharApi } from '../services/api.ts';
import { validatePlan } from '../utils/adaptiveEngine.js';

import type { Plan } from '../learn/model';
import { Journey } from '../learn/Journey';
import { embedded } from '../learn/blueprint';
type Props = {
  initiative: Initiative;
  lang: Lang;
  token: string | null;
  testMode: boolean;
  refChainId: string | null;
  onSave: (s: LearnerSession) => Promise<void>;
  onBack: () => void;
  onPass: () => void;
};
const cached = new Map<string, Plan>();
const pending = new Map<string, Promise<Plan>>();
async function loadPlan(p: Props): Promise<Plan> {
  const i = p.initiative;
  const fixed = embedded(i, p.lang);
  if (fixed) return fixed;
  const signature = JSON.stringify([
    i.id,
    p.lang,
    p.testMode,
    i.status,
    i.title,
    i.targetAudience,
    i.communityNeedAddressed,
    i.experienceContext,
    i.components,
  ]);
  const storageKey = 'athar-adaptive-v4:' + i.id + ':' + p.lang;
  const publicPlan = !p.testMode && i.status === 'published';
  const remember = (raw: unknown) => {
    const plan = validatePlan(raw, i.components.length) as Plan;
    cached.set(signature, plan);
    if (cached.size > 32) {
      const key = cached.keys().next().value;
      if (key !== undefined) cached.delete(key);
    }
    if (publicPlan)
      try {
        localStorage.setItem(storageKey, JSON.stringify({ signature, plan }));
      } catch {}
    return plan;
  };
  if (cached.has(signature)) return cached.get(signature)!;
  if (publicPlan)
    try {
      const local = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (local?.signature === signature) return remember(local.plan);
    } catch {}
  let task = pending.get(signature);
  if (!task) {
    task = atharApi
      .adaptivePlan(i.id, p.lang, p.testMode, p.token)
      .then((r) => remember(r.plan))
      .finally(() => pending.delete(signature));
    pending.set(signature, task);
  }
  return task;
}

export function AdaptiveJourney(p: Props) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [failed, fail] = useState(false),
    [retry, again] = useState(0);
  const ar = p.lang === 'ar',
    i = p.initiative;
  useEffect(() => {
    let live = true;
    fail(false);
    loadPlan(p)
      .then((plan) => {
        if (live) setPlan(plan);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [retry, i.id, p.lang, p.testMode, p.token]);
  if (!plan)
    return (
      <div className="ath journey">
        <div className="paper stack">
          <h1 dir="auto">{i.title}</h1>
          <p role="status">
            {failed
              ? ar
                ? 'تعذّر تجهيز المسار الشخصي. أعد المحاولة، أو اقرأ ملخص الخبرة أدناه دون تسجيل نتيجة.'
                : 'The personal path is unavailable. Retry, or read the source summary below without recording a result.'
              : ar
                ? 'نجهّز أنشطة من الخبرة الميدانية…'
                : 'Preparing activities from field experience…'}
          </p>
          {failed && (
            <button className="solid" onClick={() => again(retry + 1)}>
              {ar ? 'إعادة المحاولة' : 'Retry'}
            </button>
          )}
          {failed && (
            <details className="example">
              <summary>{ar ? 'ملخص المبادرة' : 'Initiative summary'}</summary>
              <p dir="auto">{i.communityNeedAddressed}</p>
              {i.components.map((c, idx) => <div key={idx} className="stack">
                <h2 dir="auto">{c.title}</h2>
                <p dir="auto">{c.instruction}</p>
              </div>)}
            </details>
          )}
          <button className="plain" onClick={p.onBack}>
            {ar ? 'المبادرات' : 'Initiatives'}
          </button>
        </div>
      </div>
    );
  return (
    <Journey
      id={i.id}
      interview={{token:p.token}}
      plan={plan}
      lang={p.lang}
      testMode={p.testMode}
      onBack={p.onBack}
      field={{
        title: i.title,
        source: i.components.map((c) => c.title),
        onPass: p.onPass,
        refChainId: p.refChainId,
        onSave: i.status === 'published' && (!p.token || p.testMode) ? p.onSave : undefined,
        parallel: !!embedded(i, 'ar') && !!embedded(i, 'en'),
        reviewed: i.status === 'published' && !!embedded(i, p.lang),
      }}
    />
  );
}
