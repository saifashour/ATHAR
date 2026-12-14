import {checkedPlans} from '../learn/blueprint.ts';
import type {
  Experience,
  ImpactChain,
  Initiative,
  InitiativeCategory,
  Lang,
  LearnerSession,
  ResearchSource,
} from '../types.ts';

export const UNIFIED_CATEGORIES: Record<
  InitiativeCategory,
  { icon: string; ar: string; en: string }
> = {
  smart_lessons: { icon: '📖', ar: 'دروس ذكية', en: 'Smart Lessons' },
  simulations: { icon: '🎮', ar: 'محاكاة', en: 'Simulations' },
  practical_drills: { icon: '🧠', ar: 'تدريبات', en: 'Practical Drills' },
  ai_mentorship: { icon: '💬', ar: 'إرشاد', en: 'AI Mentorship' },
  assessments: { icon: '📋', ar: 'اختبارات', en: 'Assessments' },
  action_plans: { icon: '👣', ar: 'خطط عملية', en: 'Action Plans' },
};

export const VALID_CATEGORIES: InitiativeCategory[] = [
  'smart_lessons',
  'simulations',
  'practical_drills',
  'ai_mentorship',
  'assessments',
  'action_plans',
];

export function isValidCategory(value: string): value is InitiativeCategory {
  return (VALID_CATEGORIES as string[]).includes(value);
}

export function getCategoryLabel(category: string, lang: Lang): string {
  if (!isValidCategory(category)) return category || '';
  const entry = UNIFIED_CATEGORIES[category];
  return `${entry.icon} ${entry[lang]}`;
}

export function getCollectionName(
  base: 'experiences' | 'initiatives' | 'sessions' | 'impactChains' | 'diagnostics',
  testMode: boolean
): string {
  return testMode ? `athar_test_${base}` : `athar_prod_${base}`;
}

export function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function deduplicateSources(sources: ResearchSource[]): ResearchSource[] {
  const seen = new Set<string>();
  const result: ResearchSource[] = [];
  for (const s of sources) {
    if (!s || typeof s.uri !== 'string' || typeof s.title !== 'string') continue;
    const uri = s.uri.trim();
    const title = s.title.trim();
    if (!uri || !title || !isSafeHttpUrl(uri) || seen.has(uri)) continue;
    seen.add(uri);
    result.push({ uri: uri.slice(0, 1000), title: title.slice(0, 240) });
    if (result.length >= 20) break;
  }
  return result;
}

export function parseDeepLink(search: string, hash: string): {
  initiativeId: string | null;
  refChainId: string | null;
} {
  const searchParams = new URLSearchParams(search);
  const hashParams = new URLSearchParams(hash.replace(/^#/, ''));
  const rawInit = searchParams.get('initiative') || hashParams.get('initiative');
  const rawRef = searchParams.get('ref') || hashParams.get('ref');
  const idPattern = /^[a-zA-Z0-9_-]{1,128}$/;

  return {
    initiativeId: rawInit && idPattern.test(rawInit) ? rawInit : null,
    refChainId: rawRef && idPattern.test(rawRef) ? rawRef : null,
  };
}

export function buildTrackedInitiativeUrl(
  origin: string,
  pathname: string,
  initiativeId: string,
  refChainId?: string
): string {
  const base = `${origin}${pathname}`;
  const params = new URLSearchParams();
  params.set('initiative', initiativeId);
  if (refChainId) params.set('ref', refChainId);
  return `${base}?${params.toString()}`;
}

export function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function clampScore(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(100, Math.max(0, Math.round(num)));
}

export function sanitizeExperienceForFirestore(exp: Experience): Experience {
  return {
    id: clampString(exp.id, 128),
    createdAt: Number(exp.createdAt) > 0 ? Number(exp.createdAt) : Date.now(),
    lang: exp.lang === 'en' ? 'en' : 'ar',
    contributorName: clampString(exp.contributorName, 160) || 'Field Contributor',
    field: clampString(exp.field, 160),
    location: clampString(exp.location, 160),
    title: clampString(exp.title, 240) || 'Untitled Experience',
    domain: clampString(exp.domain, 160),
    transcript: clampString(exp.transcript, 20000),
    facts: {
      context: clampString(exp.facts?.context, 4000),
      turningPoint: clampString(exp.facts?.turningPoint, 2000),
      decisionsMade: (exp.facts?.decisionsMade || []).slice(0, 20).map((s) => clampString(s, 500)),
      mistakesOrFriction: (exp.facts?.mistakesOrFriction || []).slice(0, 20).map((s) => clampString(s, 500)),
    },
    tacitKnowledge: {
      goldenRules: (exp.tacitKnowledge?.goldenRules || []).slice(0, 20).map((s) => clampString(s, 500)),
      earlyWarningSigns: (exp.tacitKnowledge?.earlyWarningSigns || []).slice(0, 20).map((s) => clampString(s, 500)),
      practicalSkills: (exp.tacitKnowledge?.practicalSkills || []).slice(0, 20).map((s) => clampString(s, 300)),
      humanLessons: (exp.tacitKnowledge?.humanLessons || []).slice(0, 20).map((s) => clampString(s, 500)),
    },
    qualityCheck: {
      completenessScore: clampScore(exp.qualityCheck?.completenessScore),
      isReady: Boolean(exp.qualityCheck?.isReady),
      missingGaps: (exp.qualityCheck?.missingGaps || []).slice(0, 20).map((s) => clampString(s, 400)),
    },
  };
}

export function sanitizeInitiativeForFirestore(init: Initiative): Initiative {
  const sanitized: Initiative = {
    id: clampString(init.id, 128),
    status: init.status === 'published' ? 'published' : 'pending_review',
    lang: init.lang === 'en' ? 'en' : 'ar',
    createdAt: Number(init.createdAt) > 0 ? Number(init.createdAt) : Date.now(),
    sourceExperienceId: clampString(init.sourceExperienceId, 128),
    sourceExperienceTitle: clampString(init.sourceExperienceTitle, 240),
    contributorName: clampString(init.contributorName, 160),
    experienceContext: clampString(init.experienceContext, 4000),
    researchSources: deduplicateSources(init.researchSources || []),
    title: clampString(init.title, 240) || 'Untitled Initiative',
    targetAudience: clampString(init.targetAudience, 300),
    communityNeedAddressed: clampString(init.communityNeedAddressed, 2000),
    justification: clampString(init.justification, 3000),
    components: (init.components || [])
      .filter((c) => c && isValidCategory(c.category))
      .slice(0, 5)
      .map((c,index) => ({
        ...(index===0 && c.learningPlans ? {learningPlans:checkedPlans(c.learningPlans,Math.min(5,init.components.length))}:{}),
        category: c.category,
        title: clampString(c.title, 240),
        instruction: clampString(c.instruction, 1000),
        contentBody: clampString(c.contentBody, 6000),
        ...(c.scenarioPrompt ? { scenarioPrompt: clampString(c.scenarioPrompt, 2000) } : {}),
        ...(Array.isArray(c.choices) && c.choices.length > 0
          ? {
              choices: c.choices.slice(0, 6).map((ch) => ({
                label: clampString(ch.label, 400),
                outcome: clampString(ch.outcome, 1200),
                isOptimal: Boolean(ch.isOptimal),
              })),
            }
          : {}),
      })),
  };

  if (init.publishedAt && Number(init.publishedAt) > 0) {
    sanitized.publishedAt = Number(init.publishedAt);
  }
  return sanitized;
}

export function sanitizeSessionForFirestore(sess: LearnerSession): LearnerSession {
  const out: LearnerSession = {
    id: clampString(sess.id, 128),
    createdAt: Number(sess.createdAt) > 0 ? Number(sess.createdAt) : Date.now(),
    initiativeId: clampString(sess.initiativeId, 128),
    initiativeTitle: clampString(sess.initiativeTitle, 240),
    category: isValidCategory(sess.category) ? sess.category : 'practical_drills',
    score: clampScore(sess.score),
    identifiedGap: clampString(sess.identifiedGap, 1500),
  };
  if (sess.refChainId && /^[a-zA-Z0-9_-]{1,128}$/.test(sess.refChainId)) {
    out.refChainId = sess.refChainId;
  } else {
    out.refChainId = null;
  }
  return out;
}

export function sanitizeImpactChainForFirestore(chain: ImpactChain): ImpactChain {
  return {
    id: clampString(chain.id, 128),
    createdAt: Number(chain.createdAt) > 0 ? Number(chain.createdAt) : Date.now(),
    initiativeId: clampString(chain.initiativeId, 128),
    initiativeTitle: clampString(chain.initiativeTitle, 240),
    fromLearner: clampString(chain.fromLearner, 160) || 'Learner',
    toRecipient: clampString(chain.toRecipient, 160) || 'Recipient',
    recipientContext: clampString(chain.recipientContext, 1000) || 'General',
    brief: clampString(chain.brief, 4000) || 'Shared learning initiative',
    opened: Boolean(chain.opened),
  };
}

export interface LineageGraph {
  height: number;
  expNodes: Array<{ id: string; label: string; y: number }>;
  initNodes: Array<{ id: string; label: string; y: number; fromExpY: number | null }>;
  chainNodes: Array<{ id: string; label: string; y: number; fromInitY: number | null }>;
}

export function buildLineageGraph(
  experiences: Experience[],
  initiatives: Initiative[],
  impactChains: ImpactChain[]
): LineageGraph {
  const rowHeight = 64;
  const rows = Math.max(experiences.length, initiatives.length, impactChains.length, 1);
  const height = Math.max(200, rows * rowHeight + 40);

  const expNodes = experiences.map((e, idx) => ({
    id: e.id,
    label: (e.title || '').slice(0, 22),
    y: 40 + idx * rowHeight,
  }));

  const initNodes = initiatives.map((init, idx) => {
    const expIdx = experiences.findIndex((e) => e.id === init.sourceExperienceId);
    return {
      id: init.id,
      label: (init.title || '').slice(0, 22),
      y: 40 + idx * rowHeight,
      fromExpY: expIdx >= 0 ? 40 + expIdx * rowHeight : null,
    };
  });

  const chainNodes = impactChains.map((ch, idx) => {
    const initIdx = initiatives.findIndex((i) => i.id === ch.initiativeId);
    return {
      id: ch.id,
      label: `${ch.fromLearner} → ${ch.toRecipient}`.slice(0, 24),
      y: 40 + idx * rowHeight,
      fromInitY: initIdx >= 0 ? 40 + initIdx * rowHeight : null,
    };
  });

  return { height, expNodes, initNodes, chainNodes };
}
