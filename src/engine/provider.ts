import type { ConversationContextMessage } from "./contracts.ts";

export type ProviderRequest = {
  systemPrompt: string;
  messages: readonly ConversationContextMessage[];
};

export type ProviderResponse = {
  content: string;
  provider: string;
  model: string;
};

export type ProviderErrorCode =
  | "configuration_error"
  | "authentication_error"
  | "rate_limited"
  | "timeout"
  | "provider_unavailable"
  | "provider_error";

export class EngineProviderError extends Error {
  readonly code: ProviderErrorCode;
  readonly retryAfterSeconds?: number;

  constructor(
    code: ProviderErrorCode,
    message: string,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "EngineProviderError";
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface EngineProvider {
  generate(request: ProviderRequest): Promise<ProviderResponse>;
}
