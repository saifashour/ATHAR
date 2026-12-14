import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from '../src/learn/catalog.ts';
import { personalize, InterviewError } from './personal.ts';
import { edition, practiceUnit, type InterviewRequest } from '../src/learn/personal.ts';
import { diagnose, initial, encodeEvidence } from '../src/learn/model.ts';
import { atharApi } from '../src/services/api.ts';
import { JSDOM } from 'jsdom';
import { act, createElement } from 'react';
const plan = catalog('en')[0];
const intake: InterviewRequest = {
  id: 'interview',
  lang: 'en',
  testMode: false,
  sample: true,
  pace: 'short',
  picks: [0, 0],
  answers: [3, 3, 3, 3],
  edition: edition(plan),
  situation: 'design portfolio',
};
const followUp = { question: 'Which constraint matters?', reply: 'First internship' };
const answered = { ...intake, followUp };
const simulate = async (context: any, lang: string, count: number, build: boolean, _repair = false) => {
  if (!build)
    return {
      question: 'What have you tried with your ' + context.situation + '?',
      suggestions: ['Only coursework', 'A small volunteer project', 'Already working'],
    };
  const topic = context.situation + (context.followUp ? ' with ' + context.followUp.reply : '');
  return {
    title: 'Prepare for ' + topic,
    brief: 'Start with one concrete example.',
    output: 'Your opening for ' + topic,
    scaffold: 'I worked on … I contributed … I saw …',
    activities: context.skills.map((skill: any, i: number) => ({
      id: skill.id,
      reason: 'Your goal involves ' + skill.title,
      example: 'An example of ' + skill.title + ' using ' + topic,
      task: 'Rehearse ' + skill.title + ' for ' + topic,
      action: 'Write down ' + skill.title + ' for ' + topic,
      decision: {
        prompt: 'What can show ' + skill.title + ' for ' + topic + '?',
        options: ['General claims', 'One example', 'Silence'],
        correct: 1,
      },
      feedback: ['Give evidence.', 'Specific evidence helps.', 'Explain the work.'],
      remedy: 'Use one example of your work.',
    })),
  };
};

test('same source and scores but distinct contexts and follow-up replies reach the generator separately', async () => {
  const a = await personalize(plan, answered, simulate);
  const b = await personalize(plan, { ...answered, situation: 'sales placement' }, simulate);
  const c = await personalize(
    plan,
    { ...answered, followUp: { ...followUp, reply: 'Changing careers' } },
    simulate,
  );
  assert.ok('program' in a && 'program' in b && 'program' in c);
  assert.notEqual(a.program.activities[0].decision.prompt, b.program.activities[0].decision.prompt);
  assert.notEqual(a.program.activities[0].action, c.program.activities[0].action);
  assert.deepEqual(
    a.program.activities.map((x) => x.id),
    b.program.activities.map((x) => x.id),
  );
  assert.equal(a.program.activities.length, 2);
});
test('only server-selected skills, redacted context and no transfer answers are model inputs', async () => {
  const payload = {
    ...intake,
    situation: 'contact demo@example.org or 0791234567',
    draft: 'unshared',
    source: 'unshared',
  };
  await personalize(plan, payload, async (...args) => {
    const text = JSON.stringify(args[0]);
    assert.doesNotMatch(text, /demo@|0791234567|unshared|sessionId|authToken/);
    for (const u of plan.units) assert.ok(!text.includes(u.after.prompt));
    assert.ok(text.includes('unsure'));
    return simulate(...args);
  });
});
test('rejects drift, invalid diagnostics and oversized inputs before a model call', async () => {
  let calls = 0;
  for (const edit of [
    { picks: [] },
    { picks: [0, 80] },
    { answers: [1, 2, 1, 4] },
    { answers: [0] },
    { situation: 'x'.repeat(501) },
    { edition: 'a' },
    { followUp: { question: 'x', reply: '' } },
  ]) {
    await assert.rejects(
      () =>
        personalize(plan, { ...intake, ...edit }, async () => {
          calls++;
          return {};
        }),
      InterviewError,
    );
  }
  assert.equal(calls, 0);
});
test('invalid skill references, duplicate questions, bad keys or markup fail closed after one repair', async () => {
  for (const breakIt of [
    (a: any) => (a.id = 'unknown'),
    (a: any) => (a.decision.correct = 9),
    (a: any) => (a.example = '<div>'),
    (a: any) => (a.decision.prompt = plan.units[0].after.prompt),
  ]) {
    let calls = 0;
    await assert.rejects(
      () =>
        personalize(plan, answered, async (...args) => {
          calls++;
          const v = await simulate(...args);
          breakIt(v.activities[0]);
          return v;
        }),
      InterviewError,
    );
    assert.equal(calls, 2);
  }
});
test('skill references are canonical and personalized text stays out of measurement', async () => {
  const s = initial();
  s.pace = 'full';
  s.picks = [0, 0];
  plan.units.forEach((u) => (s.before[u.id] = 3));
  const route = diagnose(plan, s);
  const result = await personalize(plan, { ...answered, pace: 'full' }, async (...args) => {
    const data = await simulate(...args);
    data.activities.reverse();
    data.activities[0].after = { prompt: 'replace test' };
    return data;
  });
  assert.ok('program' in result);
  assert.equal(result.program.activities.length, 3);
  const applied = route.map((u) => practiceUnit(u, result.program));
  assert.deepEqual(
    applied.map((u) => u.after),
    route.map((u) => u.after),
  );
  assert.deepEqual(
    applied.map((u) => u.before),
    route.map((u) => u.before),
  );
  assert.deepEqual(
    applied.map((u) => u.sourceIndex),
    route.map((u) => u.sourceIndex),
  );
  assert.doesNotMatch(encodeEvidence(applied, s), /design portfolio|First internship/);
});
test('React journey: diagnosis, optional goal, one-step personalisation, alternate practice, transfer and private draft', async () => {
  const dom = new JSDOM('<!doctype html><html lang="en"><body><div id="root"></div></body></html>', {
    url: 'https://example.org',
  });
  const { window } = dom;
  Object.assign(globalThis, {
    window,
    document: window.document,
    sessionStorage: window.sessionStorage,
    location: window.location,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = () => {};
  const { createRoot } = await import('react-dom/client');
  const { Journey } = await import('../src/learn/Journey.tsx');
  const el = window.document.getElementById('root')!;
  const root = createRoot(el);
  const original = atharApi.personalize;
  const calls: InterviewRequest[] = [];
  atharApi.personalize = async (body) => {
    calls.push(body);
    return personalize(plan, body, simulate);
  };
  const button = async (label: string) => {
    const b = Array.from(el.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === label && !b.disabled,
    );
    assert.ok(b, label + ' missing from ' + el.textContent?.slice(-280));
    await act(async () => b.click());
  };
  const select = async (n: number) => {
    const input = el.querySelectorAll<HTMLInputElement>('input[type=radio]')[n];
    assert.ok(input && !input.disabled);
    await act(async () => input.click());
  };
  const enter = async (value: string) => {
    const area = el.querySelector('textarea')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')!.set!.call(
        area,
        value,
      );
      area.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
  };
  try {
    await act(async () =>
      root.render(
        createElement(Journey, {
          id: 'interview',
          lang: 'en',
          plan,
          interview: { token: null },
          onBack() {},
        }),
      ),
    );
    for (const n of [0, 0, 0, 3, 3, 3]) {
      await select(n);
      await button('Continue');
    }
    await select(3);
    await button('Tailor practice');
    assert.ok(el.querySelector('textarea'));
    assert.equal(calls.length, 0);
    await enter('design portfolio');
    await button('Personalise my practice');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].mode, 'learning');
    assert.equal(calls[0].followUp, undefined);
    assert.match(el.textContent!, /design portfolio/);
    await button('Start practice');
    assert.match(el.textContent!, /Rehearse/);
    await select(0);
    await button('Check my decision');
    await button('Try another scenario');
    assert.ok(el.textContent?.includes(plan.units[0].decision.prompt));
    await select(plan.units[0].decision.correct);
    await button('Check my decision');
    await button('Next skill');
    await select(1);
    await button('Check my decision');
    await button('Try new scenarios');
    for (const [i, u] of plan.units.slice(0, 2).entries()) {
      assert.ok(el.textContent?.includes(u.after.prompt));
      await select(u.after.correct);
      await button(i === 0 ? 'Continue' : 'View results');
    }
    assert.match(el.textContent!, /You corrected 2 of 2/);
    assert.match(el.textContent!, /Your opening for design portfolio/);
    assert.ok(el.querySelector('textarea'));
    assert.equal(calls.length, 1);
  } finally {
    await act(async () => root.unmount());
    atharApi.personalize = original;
    window.close();
  }
});

test('server rejects unapproved and test initiatives and routes samples through the Gemini SDK without live calls', async () => {
  const { adaptiveHandler } = await import('../server.ts');
  const prev = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'fake-client-test-only';
  const orig = globalThis.fetch;
  const learning = { ...intake, mode: 'learning' };
  const calls: string[] = [];
  const fakeDoc = (value: any): any => {
    if (Array.isArray(value)) return { arrayValue: { values: value.map(fakeDoc) } };
    if (typeof value === 'number') return { integerValue: String(value) };
    if (typeof value === 'string') return { stringValue: value };
    return {
      mapValue: { fields: Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fakeDoc(v)])) },
    };
  };
  let published = false;
  globalThis.fetch = async (url, options) => {
    const dest = String(url);
    if (dest.includes('firestore.googleapis.com')) {
      const doc = fakeDoc({
        id: 'init_1',
        lang: 'en',
        status: published ? 'published' : 'pending_review',
        contributorName: 'Do Not Forward',
        experienceContext: 'Hidden notes',
        components: plan.units.map((u, i) => ({
          title: 'section ' + i,
          contentBody: 'Published content ' + i,
          ...(i === 0 ? { learningPlans: { en: plan } } : {}),
        })),
      });
      return Response.json(doc.mapValue);
    }
    calls.push(String(options?.body));
    const context = JSON.parse(JSON.parse(String(options?.body)).contents[0].parts[0].text);
    const generated = await simulate(context, 'en', 2, true);
    return Response.json({
      candidates: [
        { content: { role: 'model', parts: [{ text: JSON.stringify(generated) }] }, finishReason: 'STOP' },
      ],
    });
  };
  const invoke = async (body: any) => {
    let code = 200,
      result: any;
    const response = {
      set(k: string, v: string) {
        assert.equal(k, 'Cache-Control');
        assert.equal(v, 'no-store');
      },
      status(n: number) {
        code = n;
        return this;
      },
      json(data: any) {
        result = data;
      },
    };
    await adaptiveHandler({ ip: 'test', body, headers: {} } as any, response as any, true);
    return { code, result };
  };
  try {
    assert.equal((await invoke({ ...intake, testMode: true })).code, 403);
    assert.equal((await invoke(intake)).code, 403);
    assert.equal((await invoke({ ...learning, followUp })).code, 403);
    const field = { ...learning, id: 'init_1', sample: false };
    assert.equal((await invoke(field)).code, 404);
    assert.equal(calls.length, 0);
    published = true;
    const publishedResult = await invoke(field);
    assert.equal(publishedResult.code, 200);
    assert.equal(publishedResult.result.program.activities.length, 2);
    assert.match(calls[0], /Published content/);
    assert.doesNotMatch(calls[0], /Do Not Forward|Hidden notes/);
    const local = await invoke(learning);
    assert.equal(local.code, 200);
    assert.equal(local.result.program.activities.length, 2);
    assert.equal(calls.length, 2);
  } finally {
    globalThis.fetch = orig;
    if (prev === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prev;
  }
});

test('digital lessons distinguish a wrong answer, uncertainty and mastery without an interview or access to transfer items', async () => {
  const run = async (answers: number[], situation: string) => {
    const requests: any[] = [];
    const result = await personalize(
      plan,
      { ...intake, mode: 'learning', answers, situation },
      async (...args) => {
        requests.push(args[0]);
        assert.equal(args[3], true);
        return simulate(...args);
      },
    );
    assert.equal(requests.length, 1);
    assert.ok('program' in result);
    const context = requests[0];
    assert.ok(!Object.hasOwn(context, 'followUp'));
    for (const u of plan.units) assert.ok(!JSON.stringify(context).includes(u.after.prompt));
    return { skills: context.skills, program: result.program };
  };
  const correct = plan.units.map((u) => u.before.correct);
  const wrong = await run(
    correct.map((v, i) => (i === 3 ? (v + 1) % 3 : v)),
    'design',
  );
  const unsure = await run(
    correct.map((v, i) => (i === 2 ? 3 : v)),
    'design',
  );
  const strong = await run(correct, 'design');
  const other = await run(correct, 'event planning');
  assert.equal(wrong.skills[0].support, 'guided');
  assert.equal(unsure.skills[0].support, 'unsure');
  assert.equal(unsure.skills[0].id, plan.units[2].id);
  assert.equal(wrong.skills[0].id, plan.units[3].id);
  assert.ok(strong.skills.every((x: any) => x.support === 'stretch'));
  assert.notEqual(wrong.program.activities[0].task, unsure.program.activities[0].task);
  assert.notEqual(strong.program.activities[0].task, other.program.activities[0].task);
});
test('a generic repeated task or example cannot pass validation as personalised practice', async () => {
  for (const key of ['task', 'example']) {
    let calls = 0;
    await assert.rejects(
      () =>
        personalize(plan, { ...intake, mode: 'learning' }, async (...args) => {
          const v = await simulate(...args);
          v.activities[1][key] = v.activities[0][key];
          ++calls;
          return v;
        }),
      InterviewError,
    );
    assert.equal(calls, 2);
  }
});

test('sanitised service failure categories never return a key or learner input', async () => {
  const { providerStatus } = await import('./providerStatus.ts');
  const { localNotice } = await import('../src/learn/personal.ts');
  for (const [status, expected] of [
    [429, 'quota'],
    [401, 'key'],
    [403, 'denied'],
    [404, 'model'],
    [400, 'request'],
    [503, 'busy'],
    [504, 'timeout'],
  ] as const) {
    const code = providerStatus({ status, message: 'secret-key and private learner input' });
    assert.equal(code, 'provider_' + expected);
    for (const lang of ['en', 'ar'] as const)
      assert.doesNotMatch(localNotice(code, lang), /secret-key|private learner/);
  }
  assert.equal(providerStatus({ status: 400, message: 'API_KEY_INVALID' }), 'provider_key');
});
