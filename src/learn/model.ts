import { selectUnits, prioritize } from '../utils/adaptiveEngine.js';
export type Question = { prompt: string; options: string[]; correct: number };
export type Unit = {
  id: string;
  sourceIndex: number;
  title: string;
  goal: string;
  cards: { title: string; text: string }[];
  before: Question;
  decision: Question;
  after: Question;
  feedback: string[];
  remedy: string;
  action: string;
  lab?: {
    label: string;
    resultLabel: string;
    note: string;
    min: number;
    max: number;
    step: number;
    initial: number;
    factor: number;
  };
};
export type Plan = {
  title: string;
  intro: string;
  profile: { prompt: string; options: { label: string; units: string[] }[] }[];
  units: Unit[];
};
export type Pace = 'short' | 'full';
export type Phase = 'pace' | 'profile' | 'before' | 'interview' | 'path' | 'learn' | 'after' | 'result';
export type Progress = {
  phase: Phase;
  index: number;
  pace: Pace;
  personal?: import('./personal').PersonalPlan;
  localReason?: string;
  goal?: string;
  picks: number[];
  ids: string[];
  before: Record<string, number>;
  after: Record<string, number>;
  attempts: Record<string, number[]>;
  done: string[];
  draft?: string;
  finished?: number;
  sessionId: string;
  saved: boolean;
};
export const initial = (): Progress => ({
  phase: 'pace',
  index: 0,
  pace: 'full',
  picks: [],
  ids: [],
  before: {},
  after: {},
  attempts: {},
  done: [],
  sessionId: 'sess_' + crypto.randomUUID().replaceAll('-', ''),
  saved: false,
});
export const memory = new Map<string, string>();
export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(memory.get(key) ?? sessionStorage.getItem(key) ?? 'null') ?? fallback;
  } catch {
    return fallback;
  }
}
export function store(key: string, value: unknown) {
  const data = JSON.stringify(value);
  memory.set(key, data);
  try {
    sessionStorage.setItem(key, data);
  } catch {
    /* Memory-only if storage is blocked. */
  }
}
export function clearSession() {
  for (const key of memory.keys()) if (key.startsWith('athar:')) memory.delete(key);
  try {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith('athar:'))
      .forEach((k) => sessionStorage.removeItem(k));
  } catch {}
}
export const lessonKey = (test: boolean, id: string) => 'athar:lesson:' + test + ':' + id;
export function journeyKey(id: string, lang: string, testMode: boolean, local: boolean) {
  return [
    'athar',
    'v4',
    testMode ? 'test' : 'public',
    local ? 'sample' : 'field',
    id,
    local ? 'both' : lang,
  ].join(':');
}
export function modeFor(unit: Unit, s: Progress) {
  const attempts = s.attempts[unit.id] || [];
  if (attempts.length > 1 || (attempts.length === 1 && attempts[0] !== unit.decision.correct))
    return 'coach';
  return s.before[unit.id] === unit.before.correct ? 'fast' : 'guide';
}
export function reviewOrder(units: Unit[], s: Progress) {
  const rank = (u: Unit) => (s.after[u.id] !== u.after.correct ? 0 : modeFor(u, s) === 'coach' ? 1 : 2);
  return [...units].sort((a, b) => rank(a) - rank(b));
}

export function diagnose(plan: Plan, s: Progress) {
  const priority = selectUnits(plan, s.picks, 'rank');
  const ranked = priority.map((id: string) => plan.units.find((u) => u.id === id)!);
  return (prioritize(ranked, s.before) as Unit[]).slice(
    0,
    s.pace === 'short' ? 2 : Math.min(3, plan.units.length),
  );
}
export function outcome(route: Unit[], s: Progress) {
  const gaps = route.filter((u) => u.before.correct !== s.before[u.id]);
  const remaining = route.filter((u) => u.after.correct !== s.after[u.id]);
  const closed = gaps.filter((u) => !remaining.includes(u)).length;
  return {
    gaps,
    remaining,
    closed,
    closure: gaps.length ? Math.round((100 * closed) / gaps.length) : null,
    baseline: Math.round((100 * (route.length - gaps.length)) / route.length),
    final: Math.round((100 * (route.length - remaining.length)) / route.length),
  };
}
export function encodeEvidence(route: Unit[], s: Progress) {
  const a = outcome(route, s);
  return (
    'ATHAR4 ' +
    JSON.stringify({
      n: route.length,
      gaps: a.gaps.length,
      fixed: a.closed,
      left: a.remaining.map((u) => u.title),
      before: a.baseline,
      after: a.final,
    })
  );
}
export function evidence(value: string) {
  if (!value?.startsWith('ATHAR4 ')) return null;
  try {
    const { n, gaps, fixed, left, before, after } = JSON.parse(value.slice(7));
    if (
      ![n, gaps, fixed, before, after].every(Number.isInteger) ||
      n < 2 ||
      n > 5 ||
      fixed < 0 ||
      fixed > gaps ||
      gaps > n ||
      !Array.isArray(left) ||
      !left.every((v) => typeof v === 'string') ||
      left.length > n - fixed ||
      left.length < gaps - fixed ||
      before !== Math.round((100 * (n - gaps)) / n) ||
      after !== Math.round((100 * (n - left.length)) / n)
    )
      return null;
    return {
      n: n as number,
      gaps: gaps as number,
      fixed: fixed as number,
      left: left as string[],
      before: before as number,
      after: after as number,
    };
  } catch {
    return null;
  }
}
