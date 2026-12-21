export const MAX_ENGINE_MESSAGE_LENGTH = 4000;
export const MAX_CONTEXT_MESSAGES = 20;
export const MAX_CONTEXT_CHARACTERS = 12000;
export const MAX_CONTEXT_INPUT_CHARACTERS = 24000;
export const MAX_CONTEXT_SENT_MESSAGES = 10;

export type ResponseApproach =
  | "ASK"
  | "ADVISE"
  | "ANALYSE"
  | "CHALLENGE"
  | "EXPLORE";

export type ConversationContextMessage = {
  role: "user" | "assistant";
  content: string;
};

export type EngineInput = {
  conversationId: string;
  message: string;
  context?: readonly ConversationContextMessage[];
};

export type MybuddyResponse = {
  text: string;
  approach: ResponseApproach;
  understoodIntent: string;
  observations: string[];
  assumptions: string[];
  risks: string[];
  alternatives: string[];
  tradeoffs: string[];
  nextActions: string[];
  clarifyingQuestions: string[];
  uncertainties: string[];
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
