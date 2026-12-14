import 'dotenv/config';
import express from 'express';
import {providerStatus} from './server/providerStatus.ts';
import { clinicRouter, configured as geminiConfigured } from './server/clinic.ts';
import { privateDatabase } from './server/clinic-storage.ts';
import { releaseId } from './server/revision.ts';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { initiativeTextFields } from './src/utils/initiativeTranslation.ts';
import { validatePlan } from './src/utils/adaptiveEngine.js';
import { generatePlan,translatePlan } from './server/plans.ts';
import {embedded} from './src/learn/blueprint.ts';
import {resolveBlueprint, synthesizeSourcePlan} from './src/learn/recovery.ts';
import {edition} from './src/learn/personal.ts';
import {checkRequest,personalize,InterviewError} from './server/personal.ts';
import {catalog,ids as sampleIds} from './src/learn/catalog.ts';
import type {Plan} from './src/learn/model.ts';
import type { Initiative } from './src/types.ts';
import { fileURLToPath } from 'node:url';
import {
  claimInitialPasscode,
  extractBearerToken,
  isEnvPasscodeConfigured,
  isPasscodeConfigured,
  issueSessionToken,
  requireVolunteerAuth,
  revokeSessionToken,
  verifySessionToken,
  verifyTeamPasscode,
} from './server/auth.ts';
import {
  analyzeCommunityLearning,
  detectInterviewGaps,
  evaluateLearnerResponse,
  extractFieldInterview,
  generateDynamicInitiative,
  generatePassImpactBrief,
  runCommunityResearch,
  runGeminiDiagnostics,
  runMentorChat,
  translateInitiativeFields,
} from './server/gemini.ts';
import type { AudioClipInput } from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '25mb' }));

const blueprintStore = privateDatabase(Date.now);

async function readStoredBlueprint(key: string, componentCount: number): Promise<Plan | undefined> {
  if (!blueprintStore.enabled) return undefined;
  try {
    const [row] = await blueprintStore.query('SELECT body FROM blueprints WHERE key=?', [key]);
    if (!row?.body) return undefined;
    return validatePlan(JSON.parse(String(row.body)), componentCount) as Plan;
  } catch {
    return undefined;
  }
}

async function writeStoredBlueprint(key: string, plan: Plan): Promise<void> {
  if (!blueprintStore.enabled) return;
  try {
    await blueprintStore.query(
      'INSERT INTO blueprints(key,body,created) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET body=excluded.body, created=excluded.created',
      [key, JSON.stringify(plan), Date.now()],
    );
  } catch {
    // Best-effort persistence; never block learners if local storage is unavailable
  }
}

app.get('/api/health', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({
    ok: true,
    revision: releaseId(process.env, 'clinic-v1'),
    configured: geminiConfigured(),
    storage: blueprintStore.kind,
  });
});

// Simple in-memory rate limiter for public AI endpoints
const publicRateMap = new Map<string, { count: number; resetAt: number }>();
function checkPublicRateLimit(req: express.Request, res: express.Response, bucket = 'generation', max=30): boolean {
  const ip = bucket+':'+(req.ip || 'unknown');
  const now = Date.now();
  const entry = publicRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    publicRateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= max) {
    res.status(429).json({ error: 'Too many requests. Please try again in a moment.' });
    return false;
  }
  entry.count += 1;
  return true;
}

function sendApiError(res: express.Response, err: unknown, fallbackMessage: string) {
  const status =
    typeof err === 'object' && err !== null && 'statusCode' in err
      ? Number((err as { statusCode?: unknown }).statusCode)
      : typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status?: unknown }).status)
        : 500;
  const safeStatus = status >= 400 && status < 600 ? status : 500;
  let message = err instanceof Error && err.message ? err.message : fallbackMessage;
  try {
    const parsed = JSON.parse(message) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      message = parsed.error.message;
    }
  } catch {
    // not raw JSON
  }
  console.error('[ATHAR API Error]', safeStatus, message);
  res.status(safeStatus).json({ error: message });
}

function parseAudioClips(raw: unknown): AudioClipInput[] {
  if (!Array.isArray(raw)) return [];
  const clips: AudioClipInput[] = [];
  for (const item of raw.slice(0, 5)) {
    if (
      item &&
      typeof item === 'object' &&
      typeof (item as { mimeType?: unknown }).mimeType === 'string' &&
      typeof (item as { data?: unknown }).data === 'string' &&
      (item as { data: string }).data.length > 0
    ) {
      clips.push({
        mimeType: (item as { mimeType: string }).mimeType,
        data: (item as { data: string }).data,
      });
    }
  }
  return clips;
}

// =========================================================================
// AUTH ROUTES (Volunteer / Team Portal)
// =========================================================================
app.get('/api/auth/status', (req, res) => {
  const token = extractBearerToken(req);
  res.json({
    configured: isPasscodeConfigured(),
    envConfigured: isEnvPasscodeConfigured(),
    setupDisabled: process.env.NODE_ENV === 'production',
    authenticated: verifySessionToken(token),
  });
});

app.post('/api/auth/setup', (req, res) => {
  if (process.env.NODE_ENV==='production') {res.status(403).json({error:'Configure TEAM_ACCESS_CODE on the server.'});return;}
  const code = typeof req.body?.code === 'string' ? req.body.code : '';
  const result = claimInitialPasscode(code);
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }
  const token = issueSessionToken();
  res.json({ token, configured: true });
});

app.use('/api/clinic',(req,res,next)=>{
  const generation=['/draft','/brief','/step','/learn/step'].includes(req.path);
  if (generation ? checkPublicRateLimit(req,res,'clinic-model',60) :
    checkPublicRateLimit(req,res,'clinic-data',300)) next();
},clinicRouter());
app.post('/api/auth/login', (req, res) => {
  if(!checkPublicRateLimit(req,res,'sign-in',12))return;
  if (!isPasscodeConfigured()) {
    res.status(412).json({ error: 'Team access code has not been initialized yet.' });
    return;
  }
  const code = typeof req.body?.code === 'string' ? req.body.code : '';
  if (!verifyTeamPasscode(code)) {
    res.status(401).json({ error: 'Invalid access code.' });
    return;
  }
  const token = issueSessionToken();
  res.json({ token });
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractBearerToken(req);
  revokeSessionToken(token);
  res.json({ ok: true });
});

// =========================================================================
// VOLUNTEER-ONLY GEMINI ROUTES
// =========================================================================
app.post('/api/gemini/detect-gaps', requireVolunteerAuth, async (req, res) => {
  try {
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';
    const textInput = typeof req.body?.textInput === 'string' ? req.body.textInput.trim() : '';
    const followUpNotes =
      typeof req.body?.followUpNotes === 'string' ? req.body.followUpNotes.trim() : '';
    const audioClips = parseAudioClips(req.body?.audioClips);

    if (!textInput && !followUpNotes && audioClips.length === 0) {
      res.status(400).json({ error: 'Please provide audio or text before running gap detection.' });
      return;
    }

    const metadata = {
      name: typeof req.body?.metadata?.name === 'string' ? req.body.metadata.name.slice(0, 160) : '',
      field: typeof req.body?.metadata?.field === 'string' ? req.body.metadata.field.slice(0, 160) : '',
      location:
        typeof req.body?.metadata?.location === 'string' ? req.body.metadata.location.slice(0, 160) : '',
    };

    const data = await detectInterviewGaps({
      lang,
      metadata,
      textInput,
      followUpNotes,
      audioClips,
    });
    res.json(data);
  } catch (err) {
    sendApiError(res, err, 'Gap detection failed.');
  }
});

app.post('/api/gemini/extract-interview', requireVolunteerAuth, async (req, res) => {
  try {
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';
    const textInput = typeof req.body?.textInput === 'string' ? req.body.textInput.trim() : '';
    const followUpNotes =
      typeof req.body?.followUpNotes === 'string' ? req.body.followUpNotes.trim() : '';
    const audioClips = parseAudioClips(req.body?.audioClips);

    if (!textInput && !followUpNotes && audioClips.length === 0) {
      res.status(400).json({ error: 'Please provide audio or text before extracting tacit knowledge.' });
      return;
    }

    const metadata = {
      name: typeof req.body?.metadata?.name === 'string' ? req.body.metadata.name.slice(0, 160) : '',
      field: typeof req.body?.metadata?.field === 'string' ? req.body.metadata.field.slice(0, 160) : '',
      location:
        typeof req.body?.metadata?.location === 'string' ? req.body.metadata.location.slice(0, 160) : '',
    };

    const extracted = await extractFieldInterview({
      lang,
      metadata,
      textInput,
      followUpNotes,
      audioClips,
    });
    res.json({ extracted });
  } catch (err) {
    sendApiError(res, err, 'Interview transcription and extraction failed.');
  }
});

app.post('/api/gemini/community-research', requireVolunteerAuth, async (req, res) => {
  try {
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';
    if (!req.body?.experience || typeof req.body.experience !== 'object') {
      res.status(400).json({ error: 'Approved experience data is required.' });
      return;
    }
    const otherExperiencesSummary =
      typeof req.body?.otherExperiencesSummary === 'string'
        ? req.body.otherExperiencesSummary.slice(0, 8000)
        : '';

    const research = await runCommunityResearch({
      lang,
      experience: req.body.experience,
      otherExperiencesSummary,
    });
    res.json(research);
  } catch (err) {
    sendApiError(res, err, 'Grounded community research failed.');
  }
});

app.post('/api/gemini/generate-initiative', requireVolunteerAuth, async (req, res) => {
  try {
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';
    if (!req.body?.experience || typeof req.body.experience !== 'object') {
      res.status(400).json({ error: 'Experience data is required.' });
      return;
    }
    const researchSummary =
      typeof req.body?.researchSummary === 'string' ? req.body.researchSummary.trim() : '';
    if (!researchSummary) {
      res.status(400).json({ error: 'Community research summary is required.' });
      return;
    }

    const built = await generateDynamicInitiative({
      lang,
      experience: req.body.experience,
      researchSummary,
    });
    if(!Array.isArray(built.components)||!built.components.length)throw Error('Empty initiative');
    built.components=built.components.slice(0,5);
    // Generate once for review, never once per participant. Preserve original content on provider failures.
    const plans: Record<string, Plan> = {};
    let blueprintReason: string | undefined;
    try {
      const plan = await generatePlan(
        { ...built, expertRules: req.body.experience.tacitKnowledge?.goldenRules || [] },
        lang,
      );
      plans[lang] = plan;
      built.components[0].learningPlans = plans;
      const other = lang === 'ar' ? 'en' : 'ar';
      try {
        plans[other] = await translatePlan(plan, built.components.length, other);
      } catch (translateErr) {
        blueprintReason = providerStatus(translateErr);
        console.warn('[adaptive] Secondary language blueprint deferred:', blueprintReason);
      }
    } catch (planErr) {
      blueprintReason = providerStatus(planErr);
      console.warn('[adaptive] Base blueprint needs preparation:', blueprintReason);
    }
    res.json({
      initiative: built,
      blueprintStatus: {
        ar: Boolean(plans.ar),
        en: Boolean(plans.en),
        ...(blueprintReason ? { reason: blueprintReason } : {}),
      },
    });
  } catch (err) {
    sendApiError(res, err, 'Dynamic initiative generation failed.');
  }
});

app.post('/api/gemini/analyze-learning', requireVolunteerAuth, async (req, res) => {
  try {
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';
    const sessions = Array.isArray(req.body?.sessions) ? req.body.sessions.slice(0, 100) : [];
    if (sessions.length === 0) {
      res.status(400).json({ error: 'At least one learner session is required for analysis.' });
      return;
    }
    const result = await analyzeCommunityLearning({ lang, sessions });
    res.json(result);
  } catch (err) {
    sendApiError(res, err, 'Community learning analysis failed.');
  }
});

app.post('/api/gemini/diagnostics', requireVolunteerAuth, async (_req, res) => {
  try {
    const result = await runGeminiDiagnostics();
    res.json(result);
  } catch (err) {
    sendApiError(res, err, 'Diagnostics check failed.');
  }
});

// =========================================================================
// PUBLIC LEARNER GEMINI ROUTES
// =========================================================================
// Fetch the actual initiative rather than offering an unrestricted public translation proxy.
const translationCache = new Map<string, Promise<string[]>>();
let translationWindow = 0;
let translationRequests = 0;
function decodeFirestoreValue(value: any): any {
  if (!value || typeof value !== 'object') return undefined;
  if ('stringValue' in value) return value.stringValue;
  if ('booleanValue' in value) return value.booleanValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('nullValue' in value) return null;
  if (value.arrayValue) return (value.arrayValue.values || []).map(decodeFirestoreValue);
  if (value.mapValue) return Object.fromEntries(Object.entries(value.mapValue.fields || {}).map(([k,v]) => [k, decodeFirestoreValue(v)]));
  return undefined;
}
async function loadInitiativeDoc(id: string, testMode: boolean): Promise<Initiative | null> {
  const cfg = JSON.parse(readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8'));
  const collection = testMode ? 'athar_test_initiatives' : 'athar_prod_initiatives';
  const url =
    'https://firestore.googleapis.com/v1/projects/' +
    encodeURIComponent(cfg.projectId) +
    '/databases/' +
    encodeURIComponent(cfg.firestoreDatabaseId) +
    '/documents/' +
    collection +
    '/' +
    encodeURIComponent(id) +
    '?key=' +
    encodeURIComponent(cfg.apiKey);
  const remote = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!remote.ok) return null;
  const doc = (await remote.json()) as { fields?: Record<string, unknown> };
  return decodeFirestoreValue({ mapValue: { fields: doc.fields || {} } }) as Initiative;
}

function blueprintContent(init: Initiative) {
  return {
    title: init.title,
    targetAudience: init.targetAudience,
    communityNeedAddressed: init.communityNeedAddressed,
    expertRules: init.experienceContext,
    components: init.components.map(({ learningPlans, ...rest }) => rest),
  };
}

function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_k, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

function blueprintKey(testMode: boolean, id: string, lang: 'ar' | 'en', content: unknown) {
  return createHash('sha256')
    .update(canonicalJson([testMode, id, lang, content]))
    .digest('hex');
}

// Reusable, quota-bounded blueprint. No learner answers or identity sent to Gemini.
const adaptiveCache = new Map<string, Promise<Plan>>();
let adaptiveWindow = 0;
let adaptiveRequests = 0;
let personalWindow = 0;
let personalCount = 0;
let personalRunning = 0;

app.post('/api/gemini/prepare-blueprints', requireVolunteerAuth, async (req, res) => {
  try {
    const id = req.body?.id;
    const testMode = req.body?.testMode === true;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ error: 'Invalid initiative ID.' });
      return;
    }
    const init = await loadInitiativeDoc(id, testMode);
    if (!init || init.id !== id || !Array.isArray(init.components) || !init.components.length) {
      res.status(404).json({ error: 'Initiative unavailable.' });
      return;
    }
    const content = blueprintContent(init);
    const primaryLang: 'ar' | 'en' = init.lang === 'en' ? 'en' : 'ar';
    const secondaryLang: 'ar' | 'en' = primaryLang === 'ar' ? 'en' : 'ar';
    const out: Partial<Record<'ar' | 'en', Plan>> = {};
    const primaryResolved =
      resolveBlueprint(init, primaryLang)?.plan ||
      (await readStoredBlueprint(blueprintKey(testMode, id, primaryLang, content), init.components.length));
    const primaryPlan = primaryResolved || (await generatePlan(content, primaryLang));
    out[primaryLang] = primaryPlan;
    await writeStoredBlueprint(blueprintKey(testMode, id, primaryLang, content), primaryPlan);

    const secondaryResolved =
      resolveBlueprint(init, secondaryLang)?.plan ||
      (await readStoredBlueprint(blueprintKey(testMode, id, secondaryLang, content), init.components.length));
    const secondaryPlan =
      secondaryResolved || (await translatePlan(primaryPlan, init.components.length, secondaryLang));
    out[secondaryLang] = secondaryPlan;
    await writeStoredBlueprint(blueprintKey(testMode, id, secondaryLang, content), secondaryPlan);

    res.json({ plans: out, persistent: blueprintStore.enabled, storage: blueprintStore.kind });
  } catch (err) {
    sendApiError(res, err, 'Could not prepare bilingual blueprints.');
  }
});

export async function adaptiveHandler(req: express.Request, res: express.Response, individual: boolean) {
  if (individual) res.set('Cache-Control', 'no-store');
  if (!checkPublicRateLimit(req, res)) return;
  try {
    const { id, lang } = req.body || {};
    if (individual) {
      checkRequest(req.body);
      if (req.body.mode !== 'learning' || req.body.followUp !== undefined) {
        res.status(403).json({error:'Use the learning path.'});return;
      }
    }
    const testMode = req.body?.testMode === true;
    const volunteer = verifySessionToken(extractBearerToken(req));
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id) || (lang !== 'ar' && lang !== 'en')) {
      res.status(400).json({ error: 'Invalid initiative or language.' });
      return;
    }
    if (testMode && !volunteer) {
      res.status(403).json({ error: 'Team authentication required.' });
      return;
    }
    async function respond(
      plan: Plan,
      source?: Initiative,
      origin: 'embedded' | 'recovered' | 'prepared' | 'local_fallback' = 'prepared',
      reason?: string,
    ) {
      if (!individual) {
        res.json({ plan, origin, ...(reason ? { reason } : {}) });
        return;
      }
      const now = Date.now();
      if (now - personalWindow >= 60000) {
        personalWindow = now;
        personalCount = 0;
      }
      if (personalRunning >= 6 || personalCount >= 30) throw new InterviewError(429, 'busy');
      personalCount++;
      personalRunning++;
      try {
        res.json(await personalize(plan, req.body, undefined, source));
      } finally {
        personalRunning--;
      }
    }
    if (individual && req.body.sample) {
      const n = sampleIds.indexOf(id);
      if (n < 0) throw new InterviewError(400, 'invalid_interview');
      await respond(catalog(lang)[n]);
      return;
    }
    const init = await loadInitiativeDoc(id, testMode);
    if (!init) {
      res.status(503).json({ error: 'provider_network' });
      return;
    }
    if (
      init.id !== id ||
      (init.status !== 'published' && !volunteer) ||
      !Array.isArray(init.components) ||
      !init.components.length
    ) {
      res.status(404).json({ error: 'Initiative unavailable.' });
      return;
    }
    const resolved = resolveBlueprint(init, lang);
    if (resolved) {
      await respond(resolved.plan, init, resolved.origin);
      return;
    }
    const content = blueprintContent(init);
    const serialized = JSON.stringify(content);
    if (serialized.length > 65000) {
      res.status(400).json({ error: 'Initiative exceeds size limit.' });
      return;
    }
    const key = blueprintKey(testMode, id, lang, content);
    const persisted = await readStoredBlueprint(key, init.components.length);
    if (persisted) {
      await respond(persisted, init, 'prepared');
      return;
    }
    // If a learner is already on a source-grounded fallback plan, allow Gemini
    // personalization directly against that base plan without blocking on blueprint regeneration.
    if (individual) {
      const fallbackPlan = synthesizeSourcePlan(init, lang);
      if (req.body.edition === edition(fallbackPlan)) {
        await respond(fallbackPlan, init, 'local_fallback');
        return;
      }
    }
    const otherLang: 'ar' | 'en' = lang === 'ar' ? 'en' : 'ar';
    const sourcePlan =
      embedded(init, init.lang) ||
      resolveBlueprint(init, otherLang)?.plan ||
      (await readStoredBlueprint(blueprintKey(testMode, id, otherLang, content), init.components.length));
    let pending = adaptiveCache.get(key);
    if (!pending) {
      const now = Date.now();
      if (now - adaptiveWindow > 60000) {
        adaptiveWindow = now;
        adaptiveRequests = 0;
      }
      if (adaptiveRequests >= 3) {
        if (!individual) {
          await respond(synthesizeSourcePlan(init, lang), init, 'local_fallback', 'busy');
          return;
        }
        res.status(429).json({ error: 'busy' });
        return;
      }
      adaptiveRequests++;
      pending = (
        sourcePlan
          ? translatePlan(sourcePlan, init.components.length, lang)
          : generatePlan(content, lang)
      ).then(async (builtPlan) => {
        await writeStoredBlueprint(key, builtPlan);
        return builtPlan;
      });
      adaptiveCache.set(key, pending);
      const current = pending;
      void current.catch(() => {
        if (adaptiveCache.get(key) === current) adaptiveCache.delete(key);
      });
      if (adaptiveCache.size > 32) {
        const oldest = adaptiveCache.keys().next().value;
        if (oldest !== undefined) adaptiveCache.delete(oldest);
      }
    }
    try {
      await respond(await pending, init, 'prepared');
    } catch (planErr) {
      if (!individual) {
        await respond(synthesizeSourcePlan(init, lang), init, 'local_fallback', providerStatus(planErr));
        return;
      }
      throw planErr;
    }
  } catch (err) {
    if (individual) {
      // Do not log model errors that could include the learner's text.
      if (err instanceof InterviewError) res.status(err.status).json({ error: err.code });
      else {const code=providerStatus(err);res.status(code==='provider_quota'?429:503).json({error:code});}
      return;
    }
    const code = providerStatus(err);
    res.status(code === 'provider_quota' ? 429 : 503).json({ error: code });
  }
}
app.post('/api/gemini/adaptive-plan', (req, res) => adaptiveHandler(req, res, false));
app.post('/api/gemini/personalize', (req, res) => adaptiveHandler(req, res, true));

app.post('/api/gemini/translate-initiative', async (req, res) => {
  if (!checkPublicRateLimit(req, res)) return;
  try {
    const id = req.body?.id;
    const lang = req.body?.lang;
    const testMode = req.body?.testMode === true;
    const volunteer = verifySessionToken(extractBearerToken(req));
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id) || (lang !== 'ar' && lang !== 'en')) {
      res.status(400).json({ error: 'Valid initiative ID and language required.' });
      return;
    }
    if (testMode && !volunteer) { res.status(403).json({ error: 'Team authentication required.' }); return; }
    const cfg = JSON.parse(readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8'));
    const collection = testMode ? 'athar_test_initiatives' : 'athar_prod_initiatives';
    const url = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(cfg.projectId) +
      '/databases/' + encodeURIComponent(cfg.firestoreDatabaseId) + '/documents/' + collection + '/' +
      encodeURIComponent(id) + '?key=' + encodeURIComponent(cfg.apiKey);
    const remote = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!remote.ok) { res.status(503).json({error: 'Unable to load initiative for translation.'}); return; }
    const doc = await remote.json() as { fields?: Record<string, unknown> };
    const init = decodeFirestoreValue({mapValue: {fields: doc.fields || {}}}) as Initiative;
    if (!init || init.id !== id || (init.status !== 'published' && !volunteer)) {
      res.status(404).json({error: 'Initiative is not available.'}); return;
    }
    const fields = initiativeTextFields(init);
    if (!fields.length || fields.length > 100 || fields.some(s => typeof s !== 'string') || fields.join('').length > 65000) {
      res.status(400).json({error: 'Initiative is too large or invalid for translation.'}); return;
    }
    if (init.lang === lang) { res.json({fields}); return; }
    const key = createHash('sha256').update(JSON.stringify([lang, fields])).digest('hex');
    let pending = translationCache.get(key);
    if (!pending) {
      const now = Date.now();
      if (now - translationWindow > 60000) { translationWindow = now; translationRequests = 0; }
      if (translationRequests >= 4) { res.status(429).json({error: 'Translation temporarily busy. Try again shortly.'}); return; }
      translationRequests += 1;
      pending = translateInitiativeFields(fields, lang);
      translationCache.set(key, pending);
      const current = pending;
      void current.catch(() => { if (translationCache.get(key) === current) translationCache.delete(key); });
      if (translationCache.size > 64) { const oldest = translationCache.keys().next().value; if (oldest !== undefined) translationCache.delete(oldest); }
    }
    res.json({fields: await pending});
  } catch (err) {
    sendApiError(res, err, 'Initiative translation failed.');
  }
});

app.post('/api/gemini/mentor', async (req, res) => {
  if (!checkPublicRateLimit(req, res)) return;
  try {
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';
    const initiativeTitle =
      typeof req.body?.initiativeTitle === 'string' ? req.body.initiativeTitle.slice(0, 240) : '';
    const experienceContext =
      typeof req.body?.experienceContext === 'string'
        ? req.body.experienceContext.slice(0, 4000)
        : '';
    const history = Array.isArray(req.body?.history)
      ? req.body.history
          .filter(
            (m: unknown): m is { role: 'user' | 'ai'; text: string } =>
              Boolean(m) &&
              typeof m === 'object' &&
              ((m as { role?: unknown }).role === 'user' || (m as { role?: unknown }).role === 'ai') &&
              typeof (m as { text?: unknown }).text === 'string'
          )
          .slice(-12)
      : [];

    if (!initiativeTitle || history.length === 0) {
      res.status(400).json({ error: 'Initiative title and message history are required.' });
      return;
    }

    const reply = await runMentorChat({
      lang,
      initiativeTitle,
      experienceContext,
      history,
    });
    res.json(reply);
  } catch (err) {
    sendApiError(res, err, 'AI Mentor request failed.');
  }
});

app.post('/api/gemini/evaluate', async (req, res) => {
  if (!checkPublicRateLimit(req, res)) return;
  try {
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';
    const initiativeTitle =
      typeof req.body?.initiativeTitle === 'string' ? req.body.initiativeTitle.slice(0, 240) : '';
    const categoryLabel =
      typeof req.body?.categoryLabel === 'string' ? req.body.categoryLabel.slice(0, 120) : '';
    const componentTitle =
      typeof req.body?.componentTitle === 'string' ? req.body.componentTitle.slice(0, 240) : '';
    const promptText =
      typeof req.body?.promptText === 'string' ? req.body.promptText.slice(0, 2000) : '';
    const submission =
      typeof req.body?.submission === 'string' ? req.body.submission.trim().slice(0, 4000) : '';

    if (!initiativeTitle || !submission) {
      res.status(400).json({ error: 'Initiative title and learner submission are required.' });
      return;
    }

    const evaluation = await evaluateLearnerResponse({
      lang,
      initiativeTitle,
      categoryLabel,
      componentTitle,
      promptText,
      submission,
    });
    res.json({ evaluation });
  } catch (err) {
    sendApiError(res, err, 'Learner evaluation failed.');
  }
});

app.post('/api/gemini/pass-impact', async (req, res) => {
  if (!checkPublicRateLimit(req, res)) return;
  try {
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';
    const initiativeTitle =
      typeof req.body?.initiativeTitle === 'string' ? req.body.initiativeTitle.slice(0, 240) : '';
    const experienceContext =
      typeof req.body?.experienceContext === 'string'
        ? req.body.experienceContext.slice(0, 4000)
        : '';
    const sender =
      typeof req.body?.sender === 'string' ? req.body.sender.trim().slice(0, 160) : '';
    const recipient =
      typeof req.body?.recipient === 'string' ? req.body.recipient.trim().slice(0, 160) : '';
    const recipientContext =
      typeof req.body?.recipientContext === 'string'
        ? req.body.recipientContext.trim().slice(0, 1000)
        : '';

    if (!initiativeTitle || !sender || !recipient || !recipientContext) {
      res.status(400).json({ error: 'All Pass-the-Impact fields are required.' });
      return;
    }

    const result = await generatePassImpactBrief({
      lang,
      initiativeTitle,
      experienceContext,
      sender,
      recipient,
      recipientContext,
    });
    res.json(result);
  } catch (err) {
    sendApiError(res, err, 'Pass-the-Impact generation failed.');
  }
});

// =========================================================================
// VITE MIDDLEWARE (DEV) OR STATIC DIST SERVING (PROD)
// =========================================================================
async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`ATHAR server listening on http://0.0.0.0:${port}`);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) void startServer();

export default app;
