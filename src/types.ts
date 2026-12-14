export type Lang = 'ar' | 'en';

export type ViewId = 'interview' | 'lab' | 'learn' | 'observatory';

export type InitiativeCategory =
  | 'smart_lessons'
  | 'simulations'
  | 'practical_drills'
  | 'ai_mentorship'
  | 'assessments'
  | 'action_plans';

export interface ResearchSource {
  uri: string;
  title: string;
}

export interface ExperienceFacts {
  context: string;
  turningPoint: string;
  decisionsMade: string[];
  mistakesOrFriction: string[];
}

export interface ExperienceTacitKnowledge {
  goldenRules: string[];
  earlyWarningSigns: string[];
  practicalSkills: string[];
  humanLessons: string[];
}

export interface ExperienceQualityCheck {
  completenessScore: number;
  isReady: boolean;
  missingGaps: string[];
}

export interface Experience {
  id: string;
  createdAt: number;
  lang: Lang;
  contributorName: string;
  field: string;
  location: string;
  title: string;
  domain: string;
  transcript: string;
  facts: ExperienceFacts;
  tacitKnowledge: ExperienceTacitKnowledge;
  qualityCheck: ExperienceQualityCheck;
}

export interface InitiativeChoice {
  label: string;
  outcome: string;
  isOptimal: boolean;
}

export interface InitiativeComponent {
  learningPlans?: import("./learn/blueprint").Editions;
  category: InitiativeCategory;
  title: string;
  instruction: string;
  contentBody: string;
  scenarioPrompt?: string;
  choices?: InitiativeChoice[];
}

export interface Initiative {
  id: string;
  status: 'pending_review' | 'published';
  lang: Lang;
  createdAt: number;
  publishedAt?: number;
  sourceExperienceId: string;
  sourceExperienceTitle: string;
  contributorName: string;
  experienceContext: string;
  researchSources: ResearchSource[];
  title: string;
  targetAudience: string;
  communityNeedAddressed: string;
  justification: string;
  components: InitiativeComponent[];
}

export interface LearnerSession {
  id: string;
  createdAt: number;
  initiativeId: string;
  initiativeTitle: string;
  category: InitiativeCategory;
  score: number;
  identifiedGap: string;
  refChainId?: string | null;
}

export interface ImpactChain {
  id: string;
  createdAt: number;
  initiativeId: string;
  initiativeTitle: string;
  fromLearner: string;
  toRecipient: string;
  recipientContext: string;
  brief: string;
  opened: boolean;
}

export interface GapReport {
  completenessScore: number;
  dimensions: {
    context: boolean;
    turningPoint: boolean;
    decisions: boolean;
    tacitRules: boolean;
  };
  missingSummary: string;
  followUpQuestions: string[];
}

export interface RecordedClip {
  id: string;
  url: string;
  mimeType: string;
  base64: string;
  durationLabel: string;
}

export interface UploadedAudio {
  name: string;
  url: string;
  mimeType: string;
  base64: string;
}

export interface MentorMessage {
  role: 'user' | 'ai';
  text: string;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

export interface DiagnosticCheckItem {
  id: string;
  name: string;
  status: 'pending' | 'ok' | 'warn' | 'fail';
  detail: string;
}
