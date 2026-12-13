import type { Initiative } from '../types.ts';

// Map only learner-facing strings. The initiative ID, category order,
// answer correctness, links and impact metadata are never translated.
export function mapInitiativeText(init: Initiative, translate: (s: string) => string): Initiative {
  const map = (s: string) => s ? translate(s) : s;
  return {
    ...init,
    title: map(init.title),
    targetAudience: map(init.targetAudience),
    communityNeedAddressed: map(init.communityNeedAddressed),
    components: (init.components || []).map(c => ({
      ...c,
      title: map(c.title),
      instruction: map(c.instruction),
      contentBody: map(c.contentBody),
      ...(c.scenarioPrompt ? { scenarioPrompt: map(c.scenarioPrompt) } : {}),
      ...(c.choices ? { choices: c.choices.map(ch => ({
        ...ch, label: map(ch.label), outcome: map(ch.outcome),
      })) } : {}),
    })),
  };
}

export function initiativeTextFields(init: Initiative): string[] {
  const fields: string[] = [];
  mapInitiativeText(init, s => { fields.push(s); return s; });
  return fields;
}

export function applyInitiativeTranslation(init: Initiative, translated: string[]): Initiative {
  const original = initiativeTextFields(init);
  if (translated.length !== original.length || translated.some(s => typeof s !== 'string' || !s.trim())) {
    throw new Error('Incomplete initiative translation.');
  }
  let i = 0;
  return mapInitiativeText(init, () => translated[i++]);
}
