import test from 'node:test';
import assert from 'node:assert/strict';
import { generatePlan, translatePlan } from './plans';
import { catalog } from '../src/learn/catalog';
const plan = catalog('en')[1];
test('repair runs once and only validated output is used', async () => {
  let n = 0;
  const result = await generatePlan({ components: [1, 2, 3, 4] }, 'en', async (_i, _l, reason) => {
    if (!n++) return {};
    assert.ok(reason);
    return plan;
  });
  assert.deepEqual(result, plan);
  assert.equal(n, 2);
});
test('invalid output exhausted after two attempts', async () => {
  let n = 0;
  await assert.rejects(() =>
    generatePlan({ components: [1] }, 'ar', async () => {
      n++;
      throw new SyntaxError();
    }),
  );
  assert.equal(n, 2);
});
test('translation keeps the assessment and rejects missing fields', async () => {
  const result = await translatePlan(plan, 4, 'ar', async (fields) => fields.map((s) => 'AR ' + s));
  assert.equal(result.units[1].decision.correct, plan.units[1].decision.correct);
  assert.deepEqual(result.profile[1].options[1].units, plan.profile[1].options[1].units);
  assert.equal(result.title, 'AR ' + plan.title);
  await assert.rejects(() => translatePlan(plan, 4, 'ar', async () => []));
});
