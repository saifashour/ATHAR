import type { Initiative } from '../src/types.ts';
import type { Plan } from '../src/learn/model.ts';
import { diagnose, initial } from '../src/learn/model.ts';
import {
  edition,
  scrub,
  type Activity,
  type InterviewRequest,
  type PersonalResponse,
} from '../src/learn/personal.ts';
import { generatePersonalStep } from './gemini.ts';

export class InterviewError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}
function valid(input: unknown): asserts input {
  if (!input) throw new InterviewError(400, 'invalid_interview');
}
const string = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const index = (n: number, count: number) => Number.isInteger(n) && n >= 0 && n < count;
export function checkRequest(input: unknown): asserts input is InterviewRequest {
  const r = input as InterviewRequest;
  valid(r && typeof r === 'object' && typeof r.id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(r.id));
  valid(['en', 'ar'].includes(r.lang) && typeof r.testMode === 'boolean' && typeof r.sample === 'boolean');
  valid(r.simple === undefined || typeof r.simple === 'boolean');
  valid(['short', 'full'].includes(r.pace) && string(r.edition, 16) && string(r.situation, 500));
  valid(Array.isArray(r.picks) && r.picks.length <= 4 && Array.isArray(r.answers) && r.answers.length <= 5);
  if (r.followUp !== undefined)
    valid(r.followUp && string(r.followUp.question, 300) && string(r.followUp.reply, 500));
}

function checkedText(v: unknown, max: number): string {
  if (typeof v !== 'string' || !string(v, max) || scrub(v) !== v.trim() || /[<>]/.test(v))
    throw new InterviewError(502, 'invalid_generation');
  return v.trim();
}
function list(value: unknown, count: number, max: number): string[] {
  if (!Array.isArray(value) || value.length !== count) throw new InterviewError(502, 'invalid_generation');
  return value.map((v) => checkedText(v, max));
}
function ensure(ok: unknown): asserts ok {
  if (!ok) throw new InterviewError(502, 'invalid_generation');
}
const normal = (s: string) =>
  s
    .normalize('NFKC')
    .replace(/[\s\p{P}\p{M}]/gu, '')
    .toLowerCase();
export function checkOutput(raw: any, request: InterviewRequest, route: Plan['units']): PersonalResponse {
  ensure(raw && typeof raw === 'object');
  if (!request.followUp && request.mode !== 'learning') {
    const question = checkedText(raw.question, 300);
    const suggestions = list(raw.suggestions, 3, 145);
    ensure(new Set(suggestions.map(normal)).size === 3);
    return { probe: { question, suggestions } };
  }
  ensure(Array.isArray(raw.activities) && raw.activities.length === route.length);
  const prior = new Set(route.flatMap((u) => [u.before, u.after, u.decision].map((q) => normal(q.prompt))));
  const uniqueTasks = new Set<string>();
  const uniqueExamples = new Set<string>();
  const activities: Activity[] = route.map((u) => {
    const a = raw.activities.find((x: any) => x?.id === u.id);
    ensure(a && a.decision && index(a.decision.correct, 3));
    const prompt = checkedText(a.decision.prompt, 450);
    const options = list(a.decision.options, 3, 240);
    ensure(!prior.has(normal(prompt)) && new Set(options.map(normal)).size === 3);
    prior.add(normal(prompt));
    const example = checkedText(a.example, 500);
    const action = checkedText(a.action, 350);
    const task = checkedText(a.task, 350);
    ensure(!uniqueTasks.has(normal(task)) && !uniqueExamples.has(normal(example)));
    uniqueTasks.add(normal(task));
    uniqueExamples.add(normal(example));
    ensure(!u.cards.some((c) => normal(c.text) === normal(example)) && normal(action) !== normal(u.action));
    return {
      id: u.id,
      example,
      action,
      reason: checkedText(a.reason, 260),
      task,
      decision: { prompt, options, correct: a.decision.correct },
      feedback: list(a.feedback, 3, 350),
      remedy: checkedText(a.remedy, 400),
    };
  });
  return {
    program: {
      lang: request.lang,
      title: checkedText(raw.title, 150),
      brief: checkedText(raw.brief, 400),
      output: checkedText(raw.output, 180),
      scaffold: checkedText(raw.scaffold, 600),
      activities,
    },
  };
}

export async function personalize(
  plan: Plan,
  r: InterviewRequest,
  generate = generatePersonalStep,
  source?: Initiative,
): Promise<PersonalResponse> {
  checkRequest(r);
  if (r.edition !== edition(plan)) throw new InterviewError(409, 'edition_changed');
  valid(
    r.picks.length === plan.profile.length &&
      plan.profile.every((q, i) => index(r.picks[i], q.options.length)),
  );
  valid(
    r.answers.length === plan.units.length &&
      plan.units.every((u, i) => index(r.answers[i], u.before.options.length + 1)),
  );
  const s = initial();
  s.pace = r.pace;
  s.picks = r.picks;
  s.before = Object.fromEntries(plan.units.map((u, i) => [u.id, r.answers[i]]));
  const route = diagnose(plan, s);
  // Only a projection of server-owned skills and choices goes to the provider.
  // No raw interview transcripts, identifiers, analytics, drafts or transfer item keys.
  const context = {
    topic: plan.title,
    pace: r.pace,
    format: r.simple ? 'short steps' : 'standard',
    preferences: plan.profile.map((q, i) => ({
      question: q.prompt,
      selection: q.options[r.picks[i]].label,
    })),
    situation: scrub(r.situation),
    ...(r.followUp
      ? { followUp: { question: scrub(r.followUp.question), reply: scrub(r.followUp.reply) } }
      : {}),
    skills: route.map((u) => ({
      id: u.id,
      title: u.title,
      criterion: u.goal,
      principles: u.cards,
      source: source
        ? {
            section: source.components[u.sourceIndex].title,
            excerpt: scrub(source.components[u.sourceIndex].contentBody.slice(0, 900)),
          }
        : undefined,
      check: u.before.prompt,
      // Only the baseline rationale is sent. The new transfer task and key stay independent.
      target: u.before.options[u.before.correct],
      answer: u.before.options[s.before[u.id]] ?? 'unsure',
      support:
        s.before[u.id] === u.before.correct
          ? 'stretch'
          : s.before[u.id] === u.before.options.length
            ? 'unsure'
            : 'guided',
      referenceAction: u.action,
    })),
  };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await generate(
        context,
        r.lang,
        route.length,
        r.mode === 'learning' || !!r.followUp,
        attempt === 1,
      );
      return checkOutput(raw, r, route);
    } catch (error) {
      if (!(error instanceof SyntaxError) && !(error instanceof InterviewError && error.status === 502))
        throw error;
    }
  }
  throw new InterviewError(502, 'invalid_generation');
}
