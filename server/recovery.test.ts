import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { once } from 'node:events';
import { JSDOM } from 'jsdom';
import { act, createElement } from 'react';
import { checkedPlans } from '../src/learn/blueprint.ts';
import {
  hasParallelBlueprint,
  recoveredBlueprint,
  resolveBlueprint,
  synthesizeSourcePlan,
} from '../src/learn/recovery.ts';
import { diagnose, initial } from '../src/learn/model.ts';
import { edition, localNotice } from '../src/learn/personal.ts';
import { personalize } from './personal.ts';
import { validatePlan } from '../src/utils/adaptiveEngine.js';
import { atharApi } from '../src/services/api.ts';
import type { Initiative } from '../src/types.ts';

const energyInit: Initiative = {
  id: 'init_1797167813557',
  status: 'published',
  lang: 'en',
  createdAt: 1797167813557,
  publishedAt: 1797167944511,
  sourceExperienceId: 'exp_1797162928544',
  sourceExperienceTitle: 'ترشيد استهلاك الكهرباء وصيانة أنظمة الطاقة البديلة: مقابلة مع المهندس عمر',
  contributorName: 'المهندس عمر',
  experienceContext:
    'الطاقة الشمسية والألواح الشمسية هي آخر خيار للتوفير؛ يجب أولاً خفض الاستهلاك وترشيد الأجهزة داخل المنزل. | جرب أولاً قبل أن تبدأ، واقرأ قبل أن تشرع في صيانة أي جهاز أو إنفيرتر. | الفيصل بين المهندس الشاطر وغير الشاطر هو قدرته على القراءة والتحليل لا حفظه لجميع الأجهزة في الدنيا. | الأجهزة الموفرة للطاقة تكون أغلى ثمناً عند الشراء لكنها توفر الكهرباء والمال على المدى الطويل.',
  researchSources: [],
  title: 'Home Electricity Conservation and Renewable Energy Management',
  targetAudience: 'Jordanian households and emerging alternative energy technicians',
  communityNeedAddressed:
    'Empowering families to identify hidden energy consumption drivers, read device energy ratings, and adopt energy efficiency measures prior to investing in solar panels.',
  justification: 'Grounded research and field interviews with Engineer Omar.',
  components: [
    {
      category: 'smart_lessons',
      title: 'The Hierarchy of Home Energy Saving',
      instruction: 'Examine the core principles of home energy management.',
      contentBody: 'Audit lighting first, replace high-draw appliances second, adjust daily habits third, solar last.',
      choices: [
        { label: 'Install solar panels immediately', outcome: 'Suboptimal', isOptimal: false },
        { label: 'Audit lighting and high-draw appliances first', outcome: 'Optimal', isOptimal: true },
        { label: 'Ignore baseline consumption', outcome: 'Suboptimal', isOptimal: false },
      ],
    },
    {
      category: 'simulations',
      title: 'Diagnosing the Inflated Monthly Bill',
      instruction: 'Choose your diagnostic approach for a high bill.',
      contentBody: 'Inspect nameplates, LED wattage, geyser, and winter electric heaters.',
      choices: [
        { label: 'Disconnect everything permanently', outcome: 'Impractical', isOptimal: false },
        { label: 'Analyze nameplates and heater patterns', outcome: 'Optimal', isOptimal: true },
        { label: 'Blame the meter', outcome: 'Suboptimal', isOptimal: false },
      ],
    },
    {
      category: 'practical_drills',
      title: 'Technical Data Sheet and Nameplate Inspection',
      instruction: 'Read appliance specifications before purchasing or conducting maintenance.',
      contentBody: 'Skilled engineers read and analyze data sheets and manuals rather than relying on memory.',
      scenarioPrompt: 'Detail safety and technical steps before servicing an inverter.',
    },
    {
      category: 'assessments',
      title: 'Energy Literacy and Solar Power Reality Check',
      instruction: 'Test your understanding of common energy misconceptions.',
      contentBody: 'Evaluate readiness to advise homeowners on efficiency and solar.',
      scenarioPrompt: 'Respond to a client buying the cheapest appliances and solar immediately.',
    },
    {
      category: 'action_plans',
      title: 'Personal Home Energy Action Blueprint',
      instruction: 'Construct a 4-step personal action plan.',
      contentBody: 'Synthesize into a practical household timeline.',
      scenarioPrompt: 'Draft a 4-step plan from lighting audit to solar last.',
    },
  ],
};

test('energy initiative resolves validated parallel Arabic and English blueprints without embedded learningPlans', () => {
  const en = resolveBlueprint(energyInit, 'en');
  const ar = resolveBlueprint(energyInit, 'ar');
  assert.equal(en?.origin, 'recovered');
  assert.equal(ar?.origin, 'recovered');
  assert.equal(hasParallelBlueprint(energyInit), true);
  assert.ok(en?.plan && ar?.plan);
  assert.equal(ar.plan.title, 'ترشيد استهلاك الكهرباء المنزلية وإدارة الطاقة المتجددة');
  assert.equal(en.plan.title, 'Home Electricity Conservation and Renewable Energy Management');
  // Both editions must satisfy structural parity checks
  const paired = checkedPlans({ en: en.plan, ar: ar.plan }, energyInit.components.length);
  assert.ok(paired.en && paired.ar);
  // Different initiative ID must never match the energy recovery blueprint
  assert.equal(recoveredBlueprint({ ...energyInit, id: 'init_other' }, 'en'), undefined);
  assert.equal(recoveredBlueprint({ ...energyInit, sourceExperienceId: 'exp_other' }, 'en'), undefined);
});

test('two distinct learner profiles on the energy initiative receive different skill routes and personalized activities', async () => {
  const plan = resolveBlueprint(energyInit, 'en')!.plan;
  const household = initial();
  household.pace = 'short';
  household.picks = [0, 0];
  plan.units.forEach((u) => (household.before[u.id] = u.before.options.length));

  const technician = initial();
  technician.pace = 'short';
  technician.picks = [1, 2];
  plan.units.forEach((u) => (technician.before[u.id] = u.before.options.length));

  const routeA = diagnose(plan, household);
  const routeB = diagnose(plan, technician);
  assert.notDeepEqual(
    routeA.map((u) => u.id),
    routeB.map((u) => u.id),
  );

  const mockGen = async (ctx: any) => ({
    title: 'Plan for ' + ctx.situation,
    brief: 'Tailored to ' + ctx.situation,
    output: 'Action sheet for ' + ctx.situation,
    scaffold: 'Step 1 for ' + ctx.situation + ': …',
    activities: ctx.skills.map((s: any) => ({
      id: s.id,
      reason: 'Focus on ' + s.title + ' for ' + ctx.situation,
      example: 'Worked example of ' + s.title + ' in ' + ctx.situation,
      task: 'Rehearse ' + s.title + ' for ' + ctx.situation,
      decision: {
        prompt: 'In ' + ctx.situation + ', what applies ' + s.title + '?',
        options: ['Skip checks', 'Follow ' + s.title + ' evidence', 'Guess blindly'],
        correct: 1,
      },
      feedback: ['Needs evidence.', 'Matches field rule.', 'Avoid guessing.'],
      remedy: 'Apply the criterion for ' + s.title + '.',
      action: 'Within 48 hours apply ' + s.title + ' to ' + ctx.situation,
    })),
  });

  const resA = await personalize(
    plan,
    {
      id: energyInit.id,
      lang: 'en',
      testMode: false,
      sample: false,
      mode: 'learning',
      pace: 'short',
      picks: [0, 0],
      answers: [3, 3, 3, 3],
      edition: edition(plan),
      situation: 'Amman apartment winter heating bill',
    },
    mockGen,
    energyInit,
  );
  const resB = await personalize(
    plan,
    {
      id: energyInit.id,
      lang: 'en',
      testMode: false,
      sample: false,
      mode: 'learning',
      pace: 'short',
      picks: [1, 2],
      answers: [3, 3, 3, 3],
      edition: edition(plan),
      situation: 'junior technician servicing home inverters',
    },
    mockGen,
    energyInit,
  );
  assert.ok('program' in resA && 'program' in resB);
  assert.notEqual(resA.program.title, resB.program.title);
  assert.notDeepEqual(
    resA.program.activities.map((a) => a.id),
    resB.program.activities.map((a) => a.id),
  );
});

test('synthesizeSourcePlan produces validated blueprints for arbitrary domains with 1 to 5 components in Arabic and English', () => {
  for (const count of [1, 2, 4]) {
    const custom: Initiative = {
      ...energyInit,
      id: 'init_agri_' + count,
      sourceExperienceId: 'exp_agri_' + count,
      title: 'Drip Irrigation Water Conservation',
      communityNeedAddressed: 'Helping small farms reduce irrigation water loss.',
      experienceContext: 'Check pressure regulators first | Inspect emitters weekly',
      components: energyInit.components.slice(0, count),
    };
    for (const lang of ['ar', 'en'] as const) {
      const plan = synthesizeSourcePlan(custom, lang);
      assert.doesNotThrow(() => validatePlan(plan, count));
      assert.ok(plan.units.length >= 3 && plan.units.length <= 4);
    }
  }
});

test('server adaptive-plan serves recovered energy blueprint and local fallback for unknown initiatives when Gemini key is absent', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  const prevDb = process.env.ATHAR_CLINIC_DB;
  const prevFetch = globalThis.fetch;
  delete process.env.GEMINI_API_KEY;
  process.env.ATHAR_CLINIC_DB = ':memory:';

  const toFs = (v: any): any => {
    if (v === null) return { nullValue: null };
    if (typeof v === 'string') return { stringValue: v };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(toFs) } };
    if (typeof v === 'object') {
      return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, val]) => [k, toFs(val)])) } };
    }
    return {};
  };

  const otherInit: Initiative = {
    ...energyInit,
    id: 'init_water_999',
    sourceExperienceId: 'exp_water_999',
    title: 'Household Greywater Reuse',
  };

  const { default: app } = await import('../server.ts');
  const srv = app.listen(0, '127.0.0.1');
  try {
    await once(srv, 'listening');
    const addr = srv.address();
    assert.ok(addr && typeof addr !== 'string');
    const base = `http://127.0.0.1:${addr.port}`;

    globalThis.fetch = (async (input: any, init?: any) => {
      const url = String(input);
      if (url.includes('firestore.googleapis.com')) {
        const doc = url.includes(energyInit.id) ? energyInit : otherInit;
        return new Response(JSON.stringify({ fields: toFs(doc).mapValue.fields }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return prevFetch(input, init);
    }) as typeof fetch;

    // 1. Health endpoint works without exposing secrets
    const health = await prevFetch(`${base}/api/health`);
    assert.equal(health.status, 200);
    const healthJson = (await health.json()) as { ok: boolean; revision: string };
    assert.equal(healthJson.ok, true);
    assert.ok(healthJson.revision.length > 0);

    // 2. Energy initiative resolves immediately via verified recovery blueprint (no Gemini required)
    const energyRes = await prevFetch(`${base}/api/gemini/adaptive-plan`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: energyInit.id, lang: 'ar', testMode: false }),
    });
    assert.equal(energyRes.status, 200);
    const energyBody = (await energyRes.json()) as { plan: any; origin: string };
    assert.equal(energyBody.origin, 'recovered');
    assert.equal(energyBody.plan.title, 'ترشيد استهلاك الكهرباء المنزلية وإدارة الطاقة المتجددة');

    // 3. Unknown initiative without embedded blueprint falls back cleanly when Gemini is unconfigured
    const fallbackRes = await prevFetch(`${base}/api/gemini/adaptive-plan`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: otherInit.id, lang: 'en', testMode: false }),
    });
    assert.equal(fallbackRes.status, 200);
    const fallbackBody = (await fallbackRes.json()) as { plan: any; origin: string; reason: string };
    assert.equal(fallbackBody.origin, 'local_fallback');
    assert.equal(fallbackBody.reason, 'provider_key');
    assert.doesNotThrow(() => validatePlan(fallbackBody.plan, otherInit.components.length));

    // 4. Team-only prepare-blueprints endpoint rejects public callers
    const unauth = await prevFetch(`${base}/api/gemini/prepare-blueprints`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: energyInit.id, testMode: false }),
    });
    assert.equal(unauth.status, 401);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    else delete process.env.GEMINI_API_KEY;
    if (prevDb !== undefined) process.env.ATHAR_CLINIC_DB = prevDb;
    else delete process.env.ATHAR_CLINIC_DB;
    srv.close();
  }
});

test('AdaptiveJourney opens energy initiative immediately without API call and falls back cleanly on unknown initiatives', async () => {
  const dom = new JSDOM('<!doctype html><html lang="en"><body><div id="root"></div></body></html>', {
    url: 'https://example.org',
  });
  const { window } = dom;
  Object.assign(globalThis, {
    window,
    document: window.document,
    sessionStorage: window.sessionStorage,
    localStorage: window.localStorage,
    location: window.location,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = () => {};

  const { createRoot } = await import('react-dom/client');
  const { AdaptiveJourney } = await import('../src/components/AdaptiveJourney.tsx');
  const el = window.document.getElementById('root')!;
  const root = createRoot(el);
  const origAdaptive = atharApi.adaptivePlan;
  let apiCalls = 0;

  try {
    atharApi.adaptivePlan = async () => {
      apiCalls++;
      throw new Error('provider_key');
    };

    await act(async () => {
      root.render(
        createElement(AdaptiveJourney, {
          initiative: energyInit,
          lang: 'en',
          token: null,
          testMode: false,
          refChainId: null,
          onSave: async () => {},
          onBack: () => {},
          onPass: () => {},
        }),
      );
    });
    assert.equal(apiCalls, 0);
    assert.match(el.textContent || '', /Home Electricity Conservation and Renewable Energy Management/);
    assert.doesNotMatch(el.textContent || '', /The personal path is unavailable/);

    // Now mount an unknown initiative without embedded blueprint and verify non-blocking fallback with diagnostic notice
    const unknownInit: Initiative = {
      ...energyInit,
      id: 'init_unprepared_777',
      sourceExperienceId: 'exp_unprepared_777',
      title: 'Community Composting Initiative',
    };
    await act(async () => {
      root.render(
        createElement(AdaptiveJourney, {
          initiative: unknownInit,
          lang: 'en',
          token: null,
          testMode: false,
          refChainId: null,
          onSave: async () => {},
          onBack: () => {},
          onPass: () => {},
        }),
      );
    });
    assert.equal(apiCalls, 1);
    assert.match(el.textContent || '', /Community Composting Initiative/);
    assert.match(el.textContent || '', /Local source-grounded mode/);
    assert.ok((el.textContent || '').includes(localNotice('provider_key', 'en')));
    assert.match(el.textContent || '', /Retry AI preparation/);
  } finally {
    atharApi.adaptivePlan = origAdaptive;
    await act(async () => root.unmount());
    dom.window.close();
  }
});
