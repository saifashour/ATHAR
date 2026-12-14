import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from '../learn/catalog';
import {
  diagnose,
  initial,
  modeFor,
  reviewOrder,
  outcome,
  evidence,
  encodeEvidence,
  journeyKey,
} from '../learn/model';
import { summary, windowMs, followId } from '../learn/impact';
import { checkedPlans, embedded } from '../learn/blueprint';
import { sanitizeInitiativeForFirestore } from './atharLogic';
import type { Initiative, LearnerSession } from '../types';
const ar = catalog('ar'),
  en = catalog('en');
for (const [index, plan] of ar.entries()) {
  test('Aligned question IDs and option order for ' + plan.title, () => {
    assert.deepEqual(checkedPlans({ ar: plan, en: en[index] }, 4), { ar: plan, en: en[index] });
    const invalid = structuredClone(plan);
    invalid.units[0].before.correct = (invalid.units[0].before.correct + 1) % 3;
    assert.throws(() => checkedPlans({ ar: invalid, en: en[index] }, 4));
  });
  test('All profiles and diagnostic patterns prioritize actual needs for ' + plan.title, () => {
    const seen = new Set<string>();
    for (const pace of ['short', 'full'] as const)
      for (const a of [0, 1])
        for (const b of [0, 1, 2, 3])
          for (let mask = 0; mask < 16; mask++) {
            const s = initial();
            s.pace = pace;
            s.picks = [a, b];
            plan.units.forEach((u, i) => (s.before[u.id] = (u.before.correct + ((mask >> i) & 1)) % 3));
            const route = diagnose(plan, s);
            const ids = new Set(route.map((u) => u.id));
            assert.equal(ids.size, pace === 'short' ? 2 : 3);
            const gaps = plan.units.filter((u) => u.before.correct !== s.before[u.id]);
            assert.equal(route.filter((u) => gaps.includes(u)).length, Math.min(gaps.length, route.length));
            if (gaps.length) assert.ok(gaps.includes(route[0]));
            if (mask === 0) seen.add(route.map((u) => u.id).join());
            assert.deepEqual(
              route.map((u) => u.id),
              diagnose(en[index], s).map((u) => u.id),
            );
          }
    assert.ok(seen.size >= 4);
  });
}
test('An error during fast track changes support and follow-up order', () => {
  const [a, b] = ar[0].units,
    s = initial();
  s.before[b.id] = b.before.correct;
  assert.equal(modeFor(b, s), 'fast');
  s.attempts[b.id] = [(b.decision.correct + 1) % 3, b.decision.correct];
  assert.equal(modeFor(b, s), 'coach');
  s.after = { [a.id]: a.after.correct, [b.id]: b.after.correct };
  assert.equal(reviewOrder([a, b], s)[0].id, b.id);
});
test('New misses stay visible even when an initial gap closes. No false claims from perfect baselines.', () => {
  const route = ar[0].units.slice(0, 2),
    [a, b] = route,
    s = initial();
  s.before = { [a.id]: (a.before.correct + 1) % 3, [b.id]: b.before.correct };
  s.after = { [a.id]: a.after.correct, [b.id]: (b.after.correct + 1) % 3 };
  s.draft = 'private note';
  s.done = [a.id];
  const data = encodeEvidence(route, s);
  assert.ok(!data.includes(s.draft));
  assert.deepEqual(evidence(data), { n: 2, gaps: 1, fixed: 1, left: [b.title], before: 50, after: 50 });
  s.before[a.id] = a.before.correct;
  assert.equal(outcome(route, s).closure, null);
  assert.equal(evidence('legacy plain text'), null);
  assert.equal(evidence('ATHAR4 invalid'), null);
});
test('Assessment data stays separate across test mode, production, and practice', () => {
  const keys = new Set(
    [true, false].flatMap((testMode) =>
      [true, false].map((local) => journeyKey('same', 'en', testMode, local)),
    ),
  );
  assert.equal(keys.size, 4);
});
test('Follow-up excludes early, missing, duplicate, and unrelated responses', () => {
  const route = ar[1].units.slice(0, 2),
    s = initial();
  route.forEach((u) => {
    s.before[u.id] = (u.before.correct + 1) % 3;
    s.after[u.id] = u.after.correct;
  });
  const first: LearnerSession = {
    id: s.sessionId,
    category: 'assessments',
    initiativeId: 'i',
    score: 100,
    initiativeTitle: 'A',
    createdAt: 200,
    identifiedGap: encodeEvidence(route, s),
  };
  const follow: LearnerSession = {
    ...first,
    id: followId(first.id),
    category: 'action_plans',
    createdAt: 200 + windowMs,
    identifiedGap: 'yes',
  };
  const now = windowMs + 500;
  assert.equal(summary([first, follow], 300).eligible, 0);
  assert.equal(summary([first, { ...follow, createdAt: 201 }], now).responded, 0);
  assert.equal(summary([first, { ...follow, initiativeId: 'x' }], now).responded, 0);
  const totals = summary([first, follow, follow, { ...first, id: 'sess_2' }], now);
  assert.equal(totals.eligible, 2);
  assert.equal(totals.responded, 1);
  assert.equal(totals.applied, 1);
  assert.equal(totals.closure, 100);
});
test('Reviewed bilingual plans survive a Firestore sanitization round trip', () => {
  const init: Initiative = {
    id: 'init_1',
    status: 'pending_review',
    createdAt: 1,
    lang: 'ar',
    title: 'Test',
    targetAudience: 'Students',
    communityNeedAddressed: 'Practice',
    experienceContext: 'test',
    contributorName: '',
    justification: '',
    sourceExperienceId: 'exp_1',
    sourceExperienceTitle: 'Source',
    researchSources: [],
    components: ar[0].units.map((u, i) => ({
      title: u.title,
      contentBody: u.goal,
      instruction: u.action,
      category: 'smart_lessons',
      ...(i === 0 ? { learningPlans: { ar: ar[0], en: en[0] } } : {}),
    })),
  };
  const cleaned = JSON.parse(JSON.stringify(sanitizeInitiativeForFirestore(init)));
  assert.deepEqual(embedded(cleaned, 'en'), en[0]);
  assert.deepEqual(embedded(cleaned, 'ar'), ar[0]);
});
