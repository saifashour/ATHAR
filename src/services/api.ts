import {apiPath} from './endpoint.ts';
import type { InterviewRequest,PersonalResponse } from '../learn/personal.ts';
import type { Experience, GapReport, InitiativeComponent, Lang, LearnerSession, MentorMessage, ResearchSource } from '../types.ts';

async function apiFetch<T>(
  url: string,
  options: {
    method?: 'GET' | 'POST';
    body?: unknown;
    token?: string | null;
    signal?:AbortSignal;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const response = await fetch(apiPath(url), {
    method: options.method || 'GET',
    signal:options.signal,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export const atharApi = {
  getAuthStatus(token: string | null) {
    return apiFetch<{ configured: boolean; setupDisabled?: boolean; envConfigured: boolean; authenticated: boolean }>(
      '/api/auth/status',
      { method: 'GET', token }
    );
  },

  setupTeamCode(code: string) {
    return apiFetch<{ token: string; configured: boolean }>('/api/auth/setup', {
      method: 'POST',
      body: { code },
    });
  },

  loginTeam(code: string) {
    return apiFetch<{ token: string }>('/api/auth/login', {
      method: 'POST',
      body: { code },
    });
  },

  logoutTeam(token: string | null) {
    return apiFetch<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
      token,
    });
  },

  detectGaps(
    token: string,
    payload: {
      lang: Lang;
      metadata: { name: string; field: string; location: string };
      textInput: string;
      followUpNotes: string;
      audioClips: Array<{ mimeType: string; data: string }>;
    }
  ) {
    return apiFetch<{ report: GapReport; audioTranscript: string }>('/api/gemini/detect-gaps', {
      method: 'POST',
      token,
      body: payload,
    });
  },

  extractInterview(
    token: string,
    payload: {
      lang: Lang;
      metadata: { name: string; field: string; location: string };
      textInput: string;
      followUpNotes: string;
      audioClips: Array<{ mimeType: string; data: string }>;
    }
  ) {
    return apiFetch<{
      extracted: Omit<Experience, 'id' | 'createdAt' | 'lang' | 'contributorName' | 'field' | 'location'>;
    }>('/api/gemini/extract-interview', {
      method: 'POST',
      token,
      body: payload,
    });
  },

  runCommunityResearch(
    token: string,
    payload: {
      lang: Lang;
      experience: Experience;
      otherExperiencesSummary: string;
    }
  ) {
    return apiFetch<{ summary: string; sources: ResearchSource[] }>(
      '/api/gemini/community-research',
      {
        method: 'POST',
        token,
        body: payload,
      }
    );
  },

  generateInitiative(
    token: string,
    payload: {
      lang: Lang;
      experience: Experience;
      researchSummary: string;
    }
  ) {
    return apiFetch<{
      initiative: {
        title: string;
        targetAudience: string;
        communityNeedAddressed: string;
        justification: string;
        components: InitiativeComponent[];
      };
    }>('/api/gemini/generate-initiative', {
      method: 'POST',
      token,
      body: payload,
    });
  },

  prepareBlueprints(token: string, payload: { id: string; testMode: boolean }) {
    return apiFetch<{
      plans: Partial<Record<Lang, unknown>>;
      persistent: boolean;
      storage: string;
    }>('/api/gemini/prepare-blueprints', {
      method: 'POST',
      token,
      body: payload,
    });
  },

  analyzeLearning(token: string, payload: { lang: Lang; sessions: LearnerSession[] }) {
    return apiFetch<{ text: string }>('/api/gemini/analyze-learning', {
      method: 'POST',
      token,
      body: payload,
    });
  },

  runGeminiDiagnostics(token: string) {
    return apiFetch<{
      jsonCheck: { ok: boolean; detail: string };
      searchCheck: { ok: boolean; sourcesCount: number; detail: string };
    }>('/api/gemini/diagnostics', {
      method: 'POST',
      token,
    });
  },

  personalize(body:InterviewRequest,token:string|null,signal:AbortSignal) {
    return apiFetch<PersonalResponse>('/api/gemini/personalize',{method:'POST',body,token,signal});
  },

  adaptivePlan(id: string, lang: Lang, testMode: boolean, token: string | null) {
    return apiFetch<{
      plan: any;
      origin?: 'embedded' | 'recovered' | 'prepared' | 'local_fallback';
      reason?: string;
    }>('/api/gemini/adaptive-plan', {method:'POST', token, body:{id,lang,testMode}});
  },

  translateInitiative(id: string, lang: Lang, testMode: boolean, token: string | null) {
    return apiFetch<{ fields: string[] }>('/api/gemini/translate-initiative', {
      method: 'POST', token, body: { id, lang, testMode },
    });
  },

  sendMentorMessage(payload: {
    lang: Lang;
    initiativeTitle: string;
    experienceContext: string;
    history: MentorMessage[];
  }) {
    return apiFetch<{ text: string }>('/api/gemini/mentor', {
      method: 'POST',
      body: payload,
    });
  },

  evaluateSubmission(payload: {
    lang: Lang;
    initiativeTitle: string;
    categoryLabel: string;
    componentTitle: string;
    promptText: string;
    submission: string;
  }) {
    return apiFetch<{
      evaluation: {
        feedbackText: string;
        scoreOutOf100: number;
        identifiedGap: string;
      };
    }>('/api/gemini/evaluate', {
      method: 'POST',
      body: payload,
    });
  },

  generatePassImpact(payload: {
    lang: Lang;
    initiativeTitle: string;
    experienceContext: string;
    sender: string;
    recipient: string;
    recipientContext: string;
  }) {
    return apiFetch<{ text: string }>('/api/gemini/pass-impact', {
      method: 'POST',
      body: payload,
    });
  },
};
