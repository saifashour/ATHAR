import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildLineageGraph,
  buildTrackedInitiativeUrl,
  deduplicateSources,
  formatTimer,
  getCategoryLabel,
  getCollectionName,
  isSafeHttpUrl,
  isValidCategory,
  parseDeepLink,
  sanitizeExperienceForFirestore,
  sanitizeInitiativeForFirestore,
  sanitizeSessionForFirestore,
  VALID_CATEGORIES,
} from './atharLogic';

test('supports all 6 unified ATHAR initiative categories in Arabic and English', () => {
  assert.equal(VALID_CATEGORIES.length, 6);
  assert.equal(getCategoryLabel('smart_lessons', 'ar'), '📖 دروس ذكية');
  assert.equal(getCategoryLabel('simulations', 'ar'), '🎮 محاكاة');
  assert.equal(getCategoryLabel('practical_drills', 'ar'), '🧠 تدريبات');
  assert.equal(getCategoryLabel('ai_mentorship', 'ar'), '💬 إرشاد');
  assert.equal(getCategoryLabel('assessments', 'ar'), '📋 اختبارات');
  assert.equal(getCategoryLabel('action_plans', 'ar'), '👣 خطط عملية');
  assert.equal(getCategoryLabel('smart_lessons', 'en'), '📖 Smart Lessons');
  assert.equal(isValidCategory('unknown_cat'), false);
});

test('strictly isolates production and test Firestore collection names', () => {
  assert.equal(getCollectionName('experiences', false), 'athar_prod_experiences');
  assert.equal(getCollectionName('experiences', true), 'athar_test_experiences');
  assert.equal(getCollectionName('initiatives', false), 'athar_prod_initiatives');
  assert.equal(getCollectionName('initiatives', true), 'athar_test_initiatives');
  assert.equal(getCollectionName('diagnostics', true), 'athar_test_diagnostics');
});

test('parses and builds deep-link URLs safely (?initiative=ID&ref=NODE_ID)', () => {
  const url = buildTrackedInitiativeUrl('https://athar.app', '/', 'init_123', 'chain_456');
  assert.equal(url, 'https://athar.app/?initiative=init_123&ref=chain_456');

  const parsed = parseDeepLink('?initiative=init_123&ref=chain_456', '');
  assert.deepEqual(parsed, { initiativeId: 'init_123', refChainId: 'chain_456' });

  const hashParsed = parseDeepLink('', '#initiative=init_99&ref=chain_88');
  assert.deepEqual(hashParsed, { initiativeId: 'init_99', refChainId: 'chain_88' });

  // Rejects path traversal / XSS-like IDs
  const rejected = parseDeepLink('?initiative=../evil<script>&ref=bad/id', '');
  assert.deepEqual(rejected, { initiativeId: null, refChainId: null });
});

test('blocks unsafe URL schemes and deduplicates research sources', () => {
  assert.equal(isSafeHttpUrl('https://un.org/sdgs'), true);
  assert.equal(isSafeHttpUrl('http://example.org/report'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<h1>x</h1>'), false);

  const deduped = deduplicateSources([
    { uri: 'https://un.org/sdgs', title: 'UN SDGs' },
    { uri: 'https://un.org/sdgs', title: 'Duplicate' },
    { uri: 'javascript:alert(1)', title: 'Bad' },
    { uri: 'https://who.int/health', title: 'WHO' },
  ]);
  assert.equal(deduped.length, 2);
  assert.equal(deduped[0].title, 'UN SDGs');
  assert.equal(deduped[1].title, 'WHO');
});

test('sanitizes Firestore payloads within strict blueprint limits', () => {
  const sess = sanitizeSessionForFirestore({
    id: 'sess_1',
    createdAt: 1000,
    initiativeId: 'init_1',
    initiativeTitle: 'Test Init',
    category: 'assessments',
    score: 145,
    identifiedGap: 'Gap',
    refChainId: 'bad/id',
  });
  assert.equal(sess.score, 100);
  assert.equal(sess.refChainId, null);

  const exp = sanitizeExperienceForFirestore({
    id: 'exp_1',
    createdAt: 1000,
    lang: 'ar',
    contributorName: 'Ali',
    field: 'Agriculture',
    location: 'Amman',
    title: 'Drip Irrigation Wisdom',
    domain: 'Agriculture',
    transcript: 'x'.repeat(25000),
    facts: { context: 'c', turningPoint: 't', decisionsMade: [], mistakesOrFriction: [] },
    tacitKnowledge: { goldenRules: [], earlyWarningSigns: [], practicalSkills: [], humanLessons: [] },
    qualityCheck: { completenessScore: -10, isReady: true, missingGaps: [] },
  });
  assert.equal(exp.transcript.length, 20000);
  assert.equal(exp.qualityCheck.completenessScore, 0);

  const init = sanitizeInitiativeForFirestore({
    id: 'init_1',
    status: 'pending_review',
    lang: 'en',
    createdAt: 1000,
    sourceExperienceId: 'exp_1',
    sourceExperienceTitle: 'Exp',
    contributorName: 'Ali',
    experienceContext: 'Ctx',
    researchSources: [],
    title: 'Water Saving Lab',
    targetAudience: 'Farmers',
    communityNeedAddressed: 'Water scarcity',
    justification: 'High impact',
    components: Array.from({ length: 8 }, (_, idx) => ({
      category: 'smart_lessons' as const,
      title: `Mod ${idx}`,
      instruction: 'Read',
      contentBody: 'Body',
    })),
  });
  assert.equal(init.components.length, 5);
});

test('formats recording timers and computes SVG lineage graph positions', () => {
  assert.equal(formatTimer(0), '00:00');
  assert.equal(formatTimer(65), '01:05');

  const graph = buildLineageGraph(
    [
      {
        id: 'exp_1',
        createdAt: 1,
        lang: 'en',
        contributorName: 'A',
        field: 'F',
        location: 'L',
        title: 'Exp 1',
        domain: 'D',
        transcript: 'T',
        facts: { context: '', turningPoint: '', decisionsMade: [], mistakesOrFriction: [] },
        tacitKnowledge: { goldenRules: [], earlyWarningSigns: [], practicalSkills: [], humanLessons: [] },
        qualityCheck: { completenessScore: 90, isReady: true, missingGaps: [] },
      },
    ],
    [
      {
        id: 'init_1',
        status: 'published',
        lang: 'en',
        createdAt: 2,
        sourceExperienceId: 'exp_1',
        sourceExperienceTitle: 'Exp 1',
        contributorName: 'A',
        experienceContext: '',
        researchSources: [],
        title: 'Init 1',
        targetAudience: '',
        communityNeedAddressed: '',
        justification: '',
        components: [],
      },
    ],
    [
      {
        id: 'chain_1',
        createdAt: 3,
        initiativeId: 'init_1',
        initiativeTitle: 'Init 1',
        fromLearner: 'Sara',
        toRecipient: 'Omar',
        recipientContext: 'Student',
        brief: 'Hello',
        opened: false,
      },
    ]
  );

  assert.equal(graph.expNodes.length, 1);
  assert.equal(graph.initNodes[0].fromExpY, graph.expNodes[0].y);
  assert.equal(graph.chainNodes[0].fromInitY, graph.initNodes[0].y);
});
