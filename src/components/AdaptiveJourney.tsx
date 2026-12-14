import { useEffect, useState } from 'react';
import type { Initiative, Lang, LearnerSession } from '../types.ts';
import { atharApi } from '../services/api.ts';
import { validatePlan } from '../utils/adaptiveEngine.js';
import type { Plan } from '../learn/model';
import { Journey } from '../learn/Journey';
import { hasParallelBlueprint, resolveBlueprint, synthesizeSourcePlan } from '../learn/recovery';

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

type LoadedPlan = {
  plan: Plan;
  origin: 'embedded' | 'recovered' | 'prepared' | 'local_fallback';
  reason?: string;
};

const cached = new Map<string, LoadedPlan>();
const pending = new Map<string, Promise<LoadedPlan>>();

function normalizeReason(code: string | undefined): string {
  if (
    code &&
    /^(?:provider_(?:key|quota|denied|model|request|busy|timeout|network)|edition_changed|invalid_generation|busy)$/.test(
      code,
    )
  ) {
    return code;
  }
  return 'unavailable';
}

async function loadPlan(p: Props, bypassCache = false): Promise<LoadedPlan> {
  const i = p.initiative;
  const fixed = resolveBlueprint(i, p.lang);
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
  const remember = (
    raw: unknown,
    origin: LoadedPlan['origin'] = 'prepared',
    reason?: string,
  ): LoadedPlan => {
    const plan = validatePlan(raw, i.components.length) as Plan;
    const entry: LoadedPlan = { plan, origin, ...(reason ? { reason } : {}) };
    if (origin !== 'local_fallback') {
      cached.set(signature, entry);
      if (cached.size > 32) {
        const key = cached.keys().next().value;
        if (key !== undefined) cached.delete(key);
      }
      if (publicPlan) {
        try {
          localStorage.setItem(storageKey, JSON.stringify({ signature, plan }));
        } catch {
          // ignore storage quota errors
        }
      }
    }
    return entry;
  };

  if (!bypassCache && cached.has(signature)) return cached.get(signature)!;
  if (!bypassCache && publicPlan) {
    try {
      const local = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (local?.signature === signature) return remember(local.plan, 'prepared');
    } catch {
      // ignore corrupted cache
    }
  }

  let task = bypassCache ? undefined : pending.get(signature);
  if (!task) {
    task = atharApi
      .adaptivePlan(i.id, p.lang, p.testMode, p.token)
      .then((r) => remember(r.plan, r.origin || 'prepared', r.reason ? normalizeReason(r.reason) : undefined))
      .catch((err) => {
        const reason = normalizeReason(err instanceof Error ? err.message : undefined);
        return {
          plan: synthesizeSourcePlan(i, p.lang),
          origin: 'local_fallback' as const,
          reason,
        };
      })
      .finally(() => pending.delete(signature));
    pending.set(signature, task);
  }
  return task;
}

export function AdaptiveJourney(p: Props) {
  const i = p.initiative;
  const ar = p.lang === 'ar';
  const immediate = resolveBlueprint(i, p.lang);
  const [loaded, setLoaded] = useState<LoadedPlan | null>(() => immediate || null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const direct = resolveBlueprint(i, p.lang);
    if (direct) {
      setLoaded(direct);
      return;
    }
    let live = true;
    loadPlan(p, retry > 0).then((entry) => {
      if (live) setLoaded(entry);
    });
    return () => {
      live = false;
    };
  }, [retry, i.id, p.lang, p.testMode, p.token]);

  if (!loaded) {
    return (
      <div className="ath journey">
        <div className="paper stack">
          <h1 dir="auto">{i.title}</h1>
          <p role="status">
            {ar
              ? 'نجهّز المبادرة التفاعلية من الخبرة الميدانية…'
              : 'Preparing the interactive initiative from field experience…'}
          </p>
          <button className="plain" onClick={p.onBack}>
            {ar ? 'المبادرات' : 'Initiatives'}
          </button>
        </div>
      </div>
    );
  }

  const isFallback = loaded.origin === 'local_fallback';
  const isReviewed = i.status === 'published' && (loaded.origin === 'embedded' || loaded.origin === 'recovered');

  return (
    <Journey
      id={i.id}
      interview={{ token: p.token }}
      plan={loaded.plan}
      lang={p.lang}
      testMode={p.testMode}
      onBack={p.onBack}
      fallback={
        isFallback
          ? {
              reason: loaded.reason || 'unavailable',
              onRetry: () => {
                setLoaded(null);
                setRetry((n) => n + 1);
              },
            }
          : undefined
      }
      field={{
        title: loaded.plan.title || i.title,
        source: i.components.map((c) => c.title),
        onPass: p.onPass,
        refChainId: p.refChainId,
        onSave: !isFallback && i.status === 'published' && (!p.token || p.testMode) ? p.onSave : undefined,
        parallel: hasParallelBlueprint(i),
        reviewed: isReviewed,
      }}
    />
  );
}
