import {
  EngineProviderError,
  type EngineProvider,
  type ProviderRequest,
  type ProviderResponse,
} from "../src/engine/provider.ts";

export const DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434/v1";
export const DEFAULT_OLLAMA_MODEL = "qwen2.5:3b";
export const OLLAMA_REQUEST_TIMEOUT_MS = 120_000;

const responseSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    text: { type: "string", minLength: 1, maxLength: 6000 },
    approach: {
      type: "string",
      enum: ["ASK", "ADVISE", "ANALYSE", "CHALLENGE", "EXPLORE"],
    },
    understoodIntent: { type: "string", minLength: 1, maxLength: 160 },
    observations: { type: "array", maxItems: 8, items: { type: "string", minLength: 1, maxLength: 500 } },
    assumptions: { type: "array", maxItems: 8, items: { type: "string", minLength: 1, maxLength: 500 } },
    risks: { type: "array", maxItems: 8, items: { type: "string", minLength: 1, maxLength: 500 } },
    alternatives: { type: "array", maxItems: 8, items: { type: "string", minLength: 1, maxLength: 500 } },
    tradeoffs: { type: "array", maxItems: 8, items: { type: "string", minLength: 1, maxLength: 500 } },
    nextActions: { type: "array", maxItems: 5, items: { type: "string", minLength: 1, maxLength: 500 } },
    clarifyingQuestions: { type: "array", maxItems: 3, items: { type: "string", minLength: 1, maxLength: 500 } },
    uncertainties: { type: "array", maxItems: 8, items: { type: "string", minLength: 1, maxLength: 500 } },
    memoryCandidates: {
      type: "array",
      maxItems: 3,
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          category: {
            type: "string",
            enum: [
              "background",
              "experience",
              "skills",
              "ambitions",
              "interests",
              "business",
              "strengths",
              "constraints",
              "preferences",
              "working_patterns",
              "goals",
            ],
          },
          content: { type: "string", minLength: 1, maxLength: 300 },
          evidenceQuote: { type: "string", minLength: 1, maxLength: 300 },
        },
        required: ["category", "content", "evidenceQuote"],
      },
    },
  },
  required: [
    "text",
    "approach",
    "understoodIntent",
    "observations",
    "assumptions",
    "risks",
    "alternatives",
    "tradeoffs",
    "nextActions",
    "clarifyingQuestions",
    "uncertainties",
    "memoryCandidates",
  ],
} as const;

export type OllamaProviderOptions = {
  baseUrl?: string;
  model?: string;
  timeoutMs?: number;
  fetcher?: typeof fetch;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return undefined;
  return Math.min(Math.ceil(seconds), 3600);
}

function errorName(error: unknown): string | undefined {
  return isRecord(error) && typeof error.name === "string"
    ? error.name
    : undefined;
}

function localEndpoint(baseUrl: string): string | null {
  try {
    const url = new URL(baseUrl);
    const loopbackHosts = ["127.0.0.1", "localhost", "::1", "[::1]"];
    const path = url.pathname.replace(/\/+$/, "");
    if (
      url.protocol !== "http:" ||
      !loopbackHosts.includes(url.hostname) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !path.endsWith("/v1")
    ) {
      return null;
    }
    return `${url.origin}${path}/chat/completions`;
  } catch {
    return null;
  }
}

function providerMessages(request: ProviderRequest) {
  const messages: { role: "system" | "user" | "assistant"; content: string }[] =
    [{ role: "system", content: request.systemPrompt }];
  for (const message of request.messages) {
    messages.push({ role: message.role, content: message.content });
  }
  return messages;
}

export class OllamaProvider implements EngineProvider {
  private readonly baseUrl: string;
  private readonly model: string;
  private readonly timeoutMs: number;
  private readonly fetcher: typeof fetch;

  constructor(options: OllamaProviderOptions = {}) {
    this.baseUrl = options.baseUrl?.trim() || DEFAULT_OLLAMA_BASE_URL;
    this.model = options.model?.trim() || DEFAULT_OLLAMA_MODEL;
    this.timeoutMs = options.timeoutMs ?? OLLAMA_REQUEST_TIMEOUT_MS;
    this.fetcher = options.fetcher ?? fetch;
  }

  async generate(request: ProviderRequest): Promise<ProviderResponse> {
    const endpoint = localEndpoint(this.baseUrl);
    if (!endpoint || !/^[a-zA-Z0-9._:/-]{1,120}$/.test(this.model)) {
      throw new EngineProviderError(
        "configuration_error",
        "OLLAMA_BASE_URL must target the local Ollama OpenAI API and OLLAMA_MODEL must be valid.",
      );
    }

    let response: Response;
    try {
      response = await this.fetcher(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(this.timeoutMs),
        body: JSON.stringify({
          model: this.model,
          messages: providerMessages(request),
          temperature: 0.3,
          max_tokens: 1800,
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "mybuddy_response",
              schema: responseSchema,
            },
          },
        }),
      });
    } catch (error) {
      if (errorName(error) === "TimeoutError" || errorName(error) === "AbortError") {
        throw new EngineProviderError(
          "timeout",
          "The local Ollama request timed out.",
        );
      }
      throw new EngineProviderError(
        "provider_unavailable",
        "The local Ollama service could not be reached.",
      );
    }

    if (response.status === 401 || response.status === 403) {
      throw new EngineProviderError(
        "authentication_error",
        "The local Ollama service rejected the request.",
      );
    }
    if (response.status === 429) {
      throw new EngineProviderError(
        "rate_limited",
        "The local Ollama service rate limited the request.",
        safeRetryAfter(response.headers.get("retry-after")),
      );
    }
    if (response.status === 408 || response.status === 504) {
      throw new EngineProviderError("timeout", "The local Ollama request timed out.");
    }
    if (response.status >= 500) {
      throw new EngineProviderError(
        "provider_unavailable",
        "The local Ollama service is temporarily unavailable.",
      );
    }
    if (!response.ok) {
      throw new EngineProviderError(
        "provider_error",
        "Ollama rejected the completion request. Verify the configured model is installed.",
      );
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new EngineProviderError(
        "provider_error",
        "Ollama returned an unreadable response.",
      );
    }

    if (!isRecord(payload) || !Array.isArray(payload.choices)) {
      throw new EngineProviderError(
        "provider_error",
        "Ollama returned an invalid completion response.",
      );
    }
    const choice = payload.choices[0];
    if (
      !isRecord(choice) ||
      !isRecord(choice.message) ||
      typeof choice.message.content !== "string"
    ) {
      throw new EngineProviderError(
        "provider_error",
        "Ollama returned an invalid completion message.",
      );
    }

    const model =
      typeof payload.model === "string" &&
      /^[a-zA-Z0-9._:/-]{1,120}$/.test(payload.model)
        ? payload.model
        : this.model;

    return {
      content: choice.message.content,
      provider: "ollama",
      model,
    };
  }
}
