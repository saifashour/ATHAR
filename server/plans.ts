import { buildAdaptivePlan, translateInitiativeFields } from './gemini.ts';
import { mapText } from '../src/learn/blueprint.ts';
import { validatePlan } from '../src/utils/adaptiveEngine.js';
import type { Plan } from '../src/learn/model.ts';
import type { Lang } from '../src/types.ts';
export async function generatePlan(
  content: { components: unknown[] },
  lang: Lang,
  generate = buildAdaptivePlan,
): Promise<Plan> {
  let reason = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    let plan: unknown;
    try {
      plan = await generate(content, lang, reason || undefined);
    } catch (err) {
      if (!(err instanceof SyntaxError)) throw err;
      reason = 'Malformed JSON';
      continue;
    }
    try {
      return validatePlan(plan, content.components.length) as Plan;
    } catch (err) {
      reason = err instanceof Error ? err.message : 'Invalid blueprint';
    }
  }
  throw Object.assign(new Error('Could not prepare a validated learning journey. ' + reason), {
    statusCode: 502,
  });
}
export async function translatePlan(
  plan: Plan,
  count: number,
  lang: Lang,
  translate = translateInitiativeFields,
) {
  const fields: string[] = [];
  mapText(plan, (s) => {
    fields.push(s);
    return s;
  });
  const translated = await translate(fields, lang);
  if (translated.length !== fields.length) throw Error('Incomplete translation');
  let i = 0;
  return validatePlan(
    mapText(plan, () => translated[i++]),
    count,
  ) as Plan;
}
