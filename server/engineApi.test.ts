import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import type { MybuddyResponse } from "../src/engine/contracts.ts";
import { MybuddyEngine } from "../src/engine/engine.ts";
import type { EngineProvider } from "../src/engine/provider.ts";
import {
  ENGINE_API_PATH,
  ENGINE_REQUESTS_PER_MINUTE,
  MAX_ENGINE_REQUEST_BYTES,
  createEngineApiMiddleware,
} from "./engineApi.ts";

const response: MybuddyResponse = {
  text: "Start with a small customer interview test.",
  approach: "ADVISE",
  capabilities: ["market_research"],
  understoodIntent: "Choose an initial validation step.",
  observations: [],
  assumptions: [],
  risks: [],
  alternatives: [],
  tradeoffs: [],
  nextActions: ["Interview five potential customers."],
  clarifyingQuestions: [],
  uncertainties: [],
  memoryCandidates: [],
  metadata: { provider: "mock", model: "test-model" },
};

const provider: EngineProvider = {
  async generate() {
    return {
      content: JSON.stringify(response),
      provider: "mock",
      model: "test-model",
    };
  },
};

async function withApiServer(
  callback: (endpoint: string) => Promise<void>,
  now: () => number = Date.now,
): Promise<void> {
  const middleware = createEngineApiMiddleware(
    new MybuddyEngine(provider),
    now,
  );
  const server = createServer((request, result) => {
    middleware(request, result, () => undefined);
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    throw new Error("Could not start the local API test server.");
  }

  try {
    await callback(`http://127.0.0.1:${address.port}${ENGINE_API_PATH}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("serves a structured engine response on the local API route", async () => {
  await withApiServer(async (endpoint) => {
    const result = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversationId: "test",
        message: "How do I validate this?",
      }),
    });
    const body = await result.json();

    assert.equal(result.status, 200);
    assert.equal(result.headers.get("cache-control"), "no-store");
    assert.ok(
      typeof body === "object" &&
        body !== null &&
        "response" in body &&
        typeof body.response === "object" &&
        body.response !== null &&
        "approach" in body.response,
    );
    if (
      typeof body === "object" &&
      body !== null &&
      "response" in body &&
      typeof body.response === "object" &&
      body.response !== null &&
      "approach" in body.response
    ) {
      assert.equal(body.response.approach, "ADVISE");
    }
  });
});

test("rejects malformed JSON and requests beyond the body limit", async () => {
  await withApiServer(async (endpoint) => {
    const malformed = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{invalid",
    });
    const oversized = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "x".repeat(MAX_ENGINE_REQUEST_BYTES + 1),
    });

    assert.equal(malformed.status, 400);
    assert.equal(oversized.status, 413);
  });
});

test("throttles repeated requests from the same local address", async () => {
  await withApiServer(
    async (endpoint) => {
      const statuses: number[] = [];
      for (let index = 0; index <= ENGINE_REQUESTS_PER_MINUTE; index += 1) {
        const result = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: "test",
            message: "How do I validate this?",
          }),
        });
        statuses.push(result.status);
        await result.arrayBuffer();
      }

      assert.equal(statuses.filter((status) => status === 200).length, ENGINE_REQUESTS_PER_MINUTE);
      assert.equal(statuses.at(-1), 429);
    },
    () => 1,
  );
});
