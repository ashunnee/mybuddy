import assert from "node:assert/strict";
import { test } from "node:test";
import { MybuddyEngine } from "../src/engine/engine.ts";
import { EngineProviderError } from "../src/engine/provider.ts";
import {
  DEFAULT_OLLAMA_BASE_URL,
  DEFAULT_OLLAMA_MODEL,
  OllamaProvider,
} from "./ollamaProvider.ts";

const request = {
  systemPrompt: "You are Mybuddy.",
  messages: [
    { role: "user" as const, content: "Earlier detail." },
    { role: "assistant" as const, content: "Earlier response." },
    { role: "user" as const, content: "Current question." },
  ],
};

function completionResponse(
  content: string,
  model = DEFAULT_OLLAMA_MODEL,
) {
  return new Response(
    JSON.stringify({
      model,
      choices: [{ message: { content } }],
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

test("sends a structured schema locally without an API key", async () => {
  let callUrl = "";
  let body: Record<string, unknown> | undefined;
  let headers = new Headers();
  const provider = new OllamaProvider({
    fetcher: async (url, init) => {
      callUrl = String(url);
      body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      headers = new Headers(init?.headers);
      return completionResponse('{"text":"ok"}');
    },
  });

  const result = await provider.generate(request);
  const messages = body?.messages as Array<{ role: string; content: string }>;
  const format = body?.response_format as {
    type: string;
    json_schema: {
      name: string;
      schema: {
        additionalProperties: boolean;
        required: string[];
        properties: Record<string, { maxLength?: number; maxItems?: number }>;
      };
    };
  };

  assert.equal(
    callUrl,
    `${DEFAULT_OLLAMA_BASE_URL}/chat/completions`,
  );
  assert.equal(body?.model, DEFAULT_OLLAMA_MODEL);
  assert.deepEqual(
    messages.map(({ role, content }) => ({ role, content })),
    [{ role: "system", content: "You are Mybuddy." }, ...request.messages],
  );
  assert.equal(format.type, "json_schema");
  assert.equal(format.json_schema.name, "mybuddy_response");
  assert.equal(format.json_schema.schema.additionalProperties, false);
  assert.ok(format.json_schema.schema.required.includes("tradeoffs"));
  assert.ok(format.json_schema.schema.required.includes("memoryCandidates"));
  const properties = format.json_schema.schema.properties;
  assert.equal(properties.understoodIntent.maxLength, 160);
  assert.equal(properties.nextActions.maxItems, 5);
  assert.equal(headers.has("authorization"), false);
  assert.equal(result.provider, "ollama");
  assert.equal(result.model, DEFAULT_OLLAMA_MODEL);
});

test("uses configured local API URL and model", async () => {
  let selectedModel = "";
  let selectedUrl = "";
  const provider = new OllamaProvider({
    baseUrl: "http://127.0.0.1:11434/v1/",
    model: "configured-model:latest",
    fetcher: async (url, init) => {
      selectedUrl = String(url);
      const requestBody = JSON.parse(String(init?.body)) as { model: string };
      selectedModel = requestBody.model;
      return completionResponse('{"text":"ok"}', requestBody.model);
    },
  });

  const result = await provider.generate(request);

  assert.equal(selectedUrl, "http://127.0.0.1:11434/v1/chat/completions");
  assert.equal(selectedModel, "configured-model:latest");
  assert.equal(result.model, "configured-model:latest");
});

test("rejects non-loopback Ollama URLs without making a request", async () => {
  let called = false;
  const provider = new OllamaProvider({
    baseUrl: "https://example.com/v1",
    fetcher: async () => {
      called = true;
      return completionResponse("{}");
    },
  });

  await assert.rejects(
    provider.generate(request),
    (error: unknown) =>
      error instanceof EngineProviderError &&
      error.code === "configuration_error",
  );
  assert.equal(called, false);
});

test("maps authentication failures without exposing provider details", async () => {
  const provider = new OllamaProvider({
    fetcher: async () =>
      new Response("sensitive local response", { status: 401 }),
  });
  const output = await new MybuddyEngine(provider).run({
    conversationId: "test",
    message: "Help me assess this opportunity.",
  });

  assert.equal(output.status, "failed");
  if (output.status === "failed") {
    assert.equal(output.error.code, "authentication_error");
    assert.doesNotMatch(output.error.message, /sensitive local response/);
  }
});

test("maps local service timeouts", async () => {
  const provider = new OllamaProvider({
    fetcher: async () => {
      const error = new Error("private timeout detail");
      error.name = "TimeoutError";
      throw error;
    },
  });
  const output = await new MybuddyEngine(provider).run({
    conversationId: "test",
    message: "Help me assess this opportunity.",
  });

  assert.equal(output.status, "failed");
  if (output.status === "failed") {
    assert.equal(output.error.code, "timeout");
    assert.doesNotMatch(output.error.message, /private timeout detail/);
  }
});

test("maps a missing local service safely", async () => {
  const provider = new OllamaProvider({
    fetcher: async () => {
      throw new Error("ECONNREFUSED at 127.0.0.1");
    },
  });
  const output = await new MybuddyEngine(provider).run({
    conversationId: "test",
    message: "Help me assess this opportunity.",
  });

  assert.equal(output.status, "failed");
  if (output.status === "failed") {
    assert.equal(output.error.code, "provider_unavailable");
    assert.doesNotMatch(output.error.message, /ECONNREFUSED/);
  }
});

test("maps local rate limits and bounds the retry delay", async () => {
  const provider = new OllamaProvider({
    fetcher: async () =>
      new Response("local rate limit detail", {
        status: 429,
        headers: { "Retry-After": "9" },
      }),
  });
  const output = await new MybuddyEngine(provider).run({
    conversationId: "test",
    message: "Help me assess this opportunity.",
  });

  assert.equal(output.status, "failed");
  if (output.status === "failed") {
    assert.equal(output.error.code, "rate_limited");
    assert.equal(output.error.retryAfterSeconds, 9);
    assert.doesNotMatch(output.error.message, /local rate limit detail/);
  }
});
