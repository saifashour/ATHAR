import 'dotenv/config';
import express from 'express';
import path from 'node:path';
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
} from './server/gemini.ts';
import type { AudioClipInput } from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '25mb' }));

// Simple in-memory rate limiter for public AI endpoints
const publicRateMap = new Map<string, { count: number; resetAt: number }>();
function checkPublicRateLimit(req: express.Request, res: express.Response): boolean {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const entry = publicRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    publicRateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 30) {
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
    authenticated: verifySessionToken(token),
  });
});

app.post('/api/auth/setup', (req, res) => {
  const code = typeof req.body?.code === 'string' ? req.body.code : '';
  const result = claimInitialPasscode(code);
  if (!result.ok) {
    res.status(result.status).json({ error: result.reason });
    return;
  }
  const token = issueSessionToken();
  res.json({ token, configured: true });
});

app.post('/api/auth/login', (req, res) => {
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
    res.json({ initiative: built });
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

startServer();
