export const MAX_ENGINE_MESSAGE_LENGTH = 4000;
export const MAX_CONTEXT_MESSAGES = 20;
export const MAX_CONTEXT_CHARACTERS = 12000;
export const MAX_CONTEXT_INPUT_CHARACTERS = 12000;
export const MAX_CONTEXT_SENT_MESSAGES = 10;
export const MAX_FOUNDER_CONTEXT_CHARACTERS = 8000;
export const MAX_ENGINE_REQUEST_BYTES = 32 * 1024;

export type ResponseApproach =
  | "ASK"
  | "ADVISE"
  | "ANALYSE"
  | "CHALLENGE"
  | "EXPLORE";

export type CapabilityId =
  | "business_strategy"
  | "market_research"
  | "finance"
  | "marketing_sales"
  | "operations"
  | "product_management"
  | "risk_analysis"
  | "business_development"
  | "problem_solving";

export type ConversationContextMessage = {
  role: "user" | "assistant";
  content: string;
};

export type MemoryCategory =
  | "background"
  | "experience"
  | "skills"
  | "ambitions"
  | "interests"
  | "business"
  | "strengths"
  | "constraints"
  | "preferences"
  | "working_patterns"
  | "goals";

export type FounderMemoryContext = {
  category: MemoryCategory;
  content: string;
};

export type FounderContext = {
  memories: readonly FounderMemoryContext[];
  projects: readonly {
    name: string;
    summary: string;
    status: "active" | "paused" | "completed";
  }[];
  tasks: readonly {
    title: string;
    status: "ready" | "in_progress" | "blocked";
    dueAt?: string;
  }[];
  decisions: readonly {
    problem: string;
    chosenOption: string;
    rationale: string;
    status: "active" | "reconsider" | "completed";
    expectedOutcome: string;
    actualOutcome?: string;
  }[];
};

export type MemoryCandidate = {
  category: MemoryCategory;
  content: string;
  evidenceQuote: string;
};

export type EngineInput = {
  conversationId: string;
  message: string;
  context?: readonly ConversationContextMessage[];
  founderContext?: FounderContext;
};

export type MybuddyResponse = {
  text: string;
  approach: ResponseApproach;
  capabilities: CapabilityId[];
  understoodIntent: string;
  observations: string[];
  assumptions: string[];
  risks: string[];
  alternatives: string[];
  tradeoffs: string[];
  nextActions: string[];
  clarifyingQuestions: string[];
  uncertainties: string[];
  memoryCandidates: MemoryCandidate[];
  metadata: {
    provider: string;
    model: string;
  };
};

export type EngineErrorCode =
  | "invalid_input"
  | "configuration_error"
  | "authentication_error"
  | "rate_limited"
  | "timeout"
  | "provider_unavailable"
  | "provider_error"
  | "invalid_model_response";

export type EngineError = {
  code: EngineErrorCode;
  message: string;
  retryAfterSeconds?: number;
};

export type EngineOutput =
  | {
      status: "completed" | "needs_input";
      response: MybuddyResponse;
      error?: never;
    }
  | {
      status: "failed";
      response: null;
      error: EngineError;
    };
