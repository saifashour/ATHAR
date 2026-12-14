import { validatePlan } from '../utils/adaptiveEngine.js';
import type { Plan } from './model';
import type { Initiative, Lang } from '../types';

// Store both editions on the first component of a new immutable initiative.
// Never translate structural IDs, scores, routing or the lab's numeric inputs.
export type Editions = Partial<Record<Lang, Plan>>;
export function checkedPlans(value: Editions | undefined, count: number): Editions {
  const out: Editions = {};
  for (const l of ['ar', 'en'] as const) {
    if (value?.[l]) out[l] = validatePlan(value[l], count) as Plan;
  }
  if (out.ar && out.en) {
    const shape = (p: Plan) =>
      JSON.stringify(
        mapText(p, () => '*'),
        (_, v) =>
          v && typeof v === 'object' && !Array.isArray(v)
            ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
            : v,
      );
    if (shape(out.ar) !== shape(out.en)) throw Error('Incompatible plan editions');
  }
  return out;
}
const validated = new WeakMap<Initiative, Editions>();
export function embedded(init: Initiative, lang: Lang): Plan | undefined {
  try {
    if (!validated.has(init))
      validated.set(init, checkedPlans(init.components[0]?.learningPlans, init.components.length));
    return validated.get(init)?.[lang];
  } catch {
    return undefined;
  }
}
export function mapText(plan: Plan, apply: (s: string) => string): Plan {
  const copy = structuredClone(plan);
  copy.title = apply(copy.title);
  copy.intro = apply(copy.intro);
  for (const q of copy.profile) {
    q.prompt = apply(q.prompt);
    for (const option of q.options) option.label = apply(option.label);
  }
  for (const u of copy.units) {
    u.title = apply(u.title);
    u.goal = apply(u.goal);
    for (const c of u.cards) {
      c.title = apply(c.title);
      c.text = apply(c.text);
    }
    for (const q of [u.before, u.decision, u.after]) {
      q.prompt = apply(q.prompt);
      q.options = q.options.map(apply);
    }
    u.feedback = u.feedback.map(apply);
    u.remedy = apply(u.remedy);
    u.action = apply(u.action);
    if (u.lab) {
      u.lab.label = apply(u.lab.label);
      u.lab.note = apply(u.lab.note);
      u.lab.resultLabel = apply(u.lab.resultLabel);
    }
  }
  return copy;
}
