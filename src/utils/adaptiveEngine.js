export function validatePlan(plan, count) {
  const str = (v, n = 2000) => typeof v === 'string' && v.trim().length > 0 && v.length <= n;
  const check = (q) =>
    q &&
    str(q.prompt, 800) &&
    Array.isArray(q.options) &&
    q.options.length === 3 &&
    q.options.every((x) => str(x, 400)) &&
    new Set(q.options.map((x) => x.trim().toLowerCase())).size === 3 &&
    Number.isInteger(q.correct) &&
    q.correct >= 0 &&
    q.correct < 3;
  if (!plan || typeof plan !== 'object') throw Error('Plan must be an object.');
  if (!str(plan.title, 240) || !str(plan.intro, 800)) throw Error('Missing or overlong title/intro.');
  if (!Array.isArray(plan.units) || plan.units.length < 3 || plan.units.length > 5)
    throw Error('Plan must have 3–5 units.');
  if (!Array.isArray(plan.profile) || plan.profile.length < 2 || plan.profile.length > 4)
    throw Error('Plan must have 2–4 profiling questions.');
  const ids = new Set();
  for (const u of plan.units) {
    if (
      !u ||
      !str(u.id, 40) ||
      !/^[a-zA-Z0-9_-]+$/.test(u.id) ||
      ['__proto__', 'constructor', 'prototype'].includes(u.id) ||
      ids.has(u.id) ||
      !Number.isInteger(u.sourceIndex) ||
      u.sourceIndex < 0 ||
      u.sourceIndex >= count ||
      !str(u.title, 160) ||
      !str(u.goal, 300) ||
      !Array.isArray(u.cards) ||
      u.cards.length < 1 ||
      u.cards.length > 3 ||
      !u.cards.every((c) => c && str(c.title, 160) && str(c.text, 600)) ||
      !check(u.before) ||
      !check(u.decision) ||
      !check(u.after) ||
      new Set([u.before, u.decision, u.after].map((q) => q.prompt.trim().toLowerCase())).size !== 3 ||
      !str(u.remedy, 700) ||
      !str(u.action, 500) ||
      !Array.isArray(u.feedback) ||
      u.feedback.length !== 3 ||
      !u.feedback.every((x) => str(x, 500))
    )
      throw Error('Invalid adaptive learning unit.');
    ids.add(u.id);
    if (u.lab) {
      const l = u.lab;
      if (
        !str(l.label, 160) ||
        !str(l.resultLabel, 160) ||
        !str(l.note, 500) ||
        ![l.min, l.max, l.step, l.initial, l.factor].every(Number.isFinite) ||
        l.min < 0 ||
        l.max <= l.min ||
        l.max > 1000000 ||
        l.initial < l.min ||
        l.initial > l.max ||
        l.step <= 0 ||
        l.step > l.max - l.min ||
        l.factor <= 0 ||
        l.factor > 1000000 ||
        l.max * l.factor > 1e12
      )
        throw Error('Invalid numerical activity.');
    }
  }
  for (const q of plan.profile) {
    if (
      !q ||
      !str(q.prompt, 400) ||
      !Array.isArray(q.options) ||
      q.options.length < 2 ||
      q.options.length > 5 ||
      !q.options.every(
        (o) =>
          o &&
          str(o.label, 240) &&
          Array.isArray(o.units) &&
          o.units.length > 0 &&
          o.units.every((id) => ids.has(id)),
      )
    )
      throw Error('Invalid profiling question.');
  }
  const combinations = plan.profile.reduce(
    (acc, q) => acc.flatMap((p) => q.options.map((_, i) => [...p, i])),
    [[]],
  );
  const routes = new Set(combinations.map((p) => selectUnits(plan, p).slice().sort().join(',')));
  if (routes.size < 2) throw Error('Profiling does not produce distinct learning routes.');
  return plan;
}

export function selectUnits(plan, picks, pace = 'full') {
  const weights = new Map(plan.units.map((u) => [u.id, 0]));
  // A focused goal carries more weight than an option listing many skills.
  plan.profile.forEach((q, i) => {
    const selected = q.options[picks[i]];
    if (!selected) return;
    const ids = [...new Set(selected.units)];
    ids.forEach((id, index) =>
      weights.set(id, weights.get(id) + (i === 0 ? 1.25 : 1) / (ids.length + index * 0.25)),
    );
  });
  const limit =
    pace === 'rank' ? plan.units.length : pace === 'short' ? 2 : Math.min(3, plan.units.length - 1);
  return [...plan.units]
    .sort((a, b) => weights.get(b.id) - weights.get(a.id))
    .slice(0, limit)
    .map((u) => u.id);
}

export function prioritize(units, before) {
  return [...units].sort(
    (a, b) => Number(before[a.id] === a.before.correct) - Number(before[b.id] === b.before.correct),
  );
}

export function scoreUnits(units, answers, stage) {
  if (
    !units.length ||
    units.some((u) => !Number.isInteger(answers[u.id]) || answers[u.id] < 0 || answers[u.id] > 2)
  )
    return null;
  return Math.round((100 * units.filter((u) => answers[u.id] === u[stage].correct).length) / units.length);
}
