/// <reference types="node" />

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { MybuddyEngine } from "./engine.ts";
import type { EngineInput, MybuddyResponse } from "./contracts.ts";
import type {
  EngineProvider,
  ProviderRequest,
  ProviderResponse,
} from "./provider.ts";

const input: EngineInput = {
  conversationId: "conversation-1",
  message: "I may invest a month in this idea. What should I consider?",
};

function modelContent(
  overrides: Partial<Omit<MybuddyResponse, "metadata">> = {},
): string {
  return JSON.stringify({
    text: "Validate demand with a small, low-cost test before committing a month.",
    approach: "ADVISE",
    understoodIntent: "Decide how to validate a business idea before investing time.",
    observations: ["The founder is considering a one-month commitment."],
    assumptions: ["The idea has not yet been validated."],
    risks: ["A month of work could be spent before demand is known."],
    alternatives: ["Run a short customer-discovery test first."],
    tradeoffs: [],
    nextActions: ["Speak with five potential customers this week."],
    clarifyingQuestions: [],
    uncertainties: ["The target customer and current evidence are unknown."],
    memoryCandidates: [],
    ...overrides,
  });
}

function createProvider(
  content: string,
  onRequest?: (request: ProviderRequest) => void,
  model = "mock-reasoning-model",
): EngineProvider {
  return {
    async generate(request): Promise<ProviderResponse> {
      onRequest?.(request);
      return {
        content,
        provider: "mock",
        model,
      };
    },
  };
}

test("returns a useful structured response for a founder question", async () => {
  const output = await new MybuddyEngine(
    createProvider(
      modelContent(),
      undefined,
      "qwen2.5:3b",
    ),
  ).run(input);

  assert.equal(output.status, "completed");
  if (output.status !== "completed") return;
  assert.equal(output.response.approach, "ADVISE");
  assert.match(output.response.text, /Validate demand/);
  assert.equal(output.response.nextActions.length, 1);
  assert.deepEqual(output.response.metadata, {
    provider: "mock",
    model: "qwen2.5:3b",
  });
});

test("returns a focused clarification when context is ambiguous", async () => {
  const output = await new MybuddyEngine(
    createProvider(
      modelContent({
        text: "Are you deciding whether the idea is worth testing, or choosing which test to run?",
        approach: "ASK",
        clarifyingQuestions: [
          "Are you deciding whether the idea is worth testing, or choosing which test to run?",
        ],
        nextActions: [],
      }),
    ),
  ).run({ ...input, message: "I am not sure what to do about the idea." });

  assert.equal(output.status, "needs_input");
  if (output.status !== "needs_input") return;
  assert.equal(output.response.approach, "ASK");
  assert.equal(output.response.clarifyingQuestions.length, 1);
});

test("challenge mode explains a weak assumption", async () => {
  const output = await new MybuddyEngine(
    createProvider(
      modelContent({
        text: "The weak assumption is that positive feedback means customers will pay. Compliments do not establish willingness to purchase.",
        approach: "CHALLENGE",
        understoodIntent: "Pressure-test the assumption that positive feedback predicts sales.",
        assumptions: ["Positive feedback is being treated as evidence of buying intent."],
        risks: ["The founder may build before confirming willingness to pay."],
        nextActions: ["Ask target customers to make a concrete commitment."],
      }),
    ),
  ).run({ ...input, message: "Challenge my assumption that people saying they like it means they will buy." });

  assert.equal(output.status, "completed");
  if (output.status !== "completed") return;
  assert.equal(output.response.approach, "CHALLENGE");
  assert.match(output.response.text, /do not establish willingness to purchase/i);
  assert.equal(output.response.risks.length, 1);
});

test("analysis mode compares alternatives and trade-offs", async () => {
  const output = await new MybuddyEngine(
    createProvider(
      modelContent({
        text: "Customer interviews are faster and cheaper, but stated interest is weaker evidence. A paid pilot takes longer to arrange but tests willingness to pay.",
        approach: "ANALYSE",
        understoodIntent: "Compare customer interviews with a paid pilot.",
        alternatives: [
          "Run customer interviews for speed and qualitative learning.",
          "Offer a paid pilot for stronger evidence of willingness to pay.",
        ],
        tradeoffs: [
          "Interviews are faster but provide weaker evidence of payment intent.",
          "A paid pilot is stronger validation but takes longer to arrange.",
        ],
        nextActions: ["Start with interviews, then offer a pilot to qualified prospects."],
      }),
    ),
  ).run({ ...input, message: "Compare interviews with a paid pilot." });

  assert.equal(output.status, "completed");
  if (output.status !== "completed") return;
  assert.equal(output.response.approach, "ANALYSE");
  assert.equal(output.response.alternatives.length, 2);
  assert.match(output.response.text, /but/);
});

test("preserves supplied context order and includes the current message", async () => {
  let received: ProviderRequest | undefined;
  const context = [
    { role: "user" as const, content: "We sell to independent cafes." },
    { role: "assistant" as const, content: "The target buyer is a cafe owner." },
  ];
  const output = await new MybuddyEngine(
    createProvider(
      modelContent({
        text: "Since independent cafes are the target buyer, test the offer with cafe owners first.",
      }),
      (request) => {
        received = request;
      },
    ),
  ).run({ ...input, context });

  assert.equal(output.status, "completed");
  if (output.status === "completed") {
    assert.match(output.response.text, /independent cafes/);
  }
  assert.deepEqual(
    received?.messages.map(({ role, content }) => ({ role, content })),
    [
      ...context,
      { role: "user", content: input.message },
    ],
  );
  assert.match(received?.systemPrompt ?? "", /confirmed founder context/i);
});

test("routes through finance capability guidance without replacing AI reasoning", async () => {
  let received: ProviderRequest | undefined;
  const output = await new MybuddyEngine(
    createProvider(modelContent(), (request) => {
      received = request;
    }),
  ).run({ ...input, message: "How should I set pricing and check gross margin?" });

  assert.equal(output.status, "completed");
  if (output.status !== "completed") return;
  assert.ok(output.response.capabilities.includes("finance"));
  assert.match(received?.systemPrompt ?? "", /unit economics, costs, pricing/i);
});

test("passes confirmed founder memory to the provider as context", async () => {
  let received: ProviderRequest | undefined;
  const output = await new MybuddyEngine(
    createProvider(modelContent(), (request) => {
      received = request;
    }),
  ).run({
    ...input,
    founderContext: {
      memories: [
        {
          category: "constraints",
          content: "The founder has two hours a week to test this.",
        },
      ],
      projects: [],
      tasks: [],
      decisions: [],
    },
  });

  assert.equal(output.status, "completed");
  assert.match(
    received?.systemPrompt ?? "",
    /The founder has two hours a week to test this/,
  );
});

test("keeps memory suggestions only when backed by an exact founder quote", async () => {
  const output = await new MybuddyEngine(
    createProvider(
      modelContent({
        memoryCandidates: [
          {
            category: "constraints",
            content: "The founder has two hours a week to test the idea.",
            evidenceQuote: "I only have two hours a week.",
          },
          {
            category: "skills",
            content: "The founder is a software engineer.",
            evidenceQuote: "I have ten years of management experience.",
          },
        ],
      }),
    ),
  ).run({
    ...input,
    message: "I only have two hours a week.",
  });

  assert.equal(output.status, "completed");
  if (output.status !== "completed") return;
  assert.deepEqual(output.response.memoryCandidates, [
    {
      category: "constraints",
      content: "The founder has two hours a week to test the idea.",
      evidenceQuote: "I only have two hours a week.",
    },
  ]);
});

test("rejects malformed or incomplete model output without returning it", async () => {
  const malformed = await new MybuddyEngine(
    createProvider("not JSON; internal provider detail"),
  ).run(input);
  const incomplete = await new MybuddyEngine(
    createProvider(JSON.stringify({ text: "incomplete" })),
  ).run(input);
  const inconsistentAsk = await new MybuddyEngine(
    createProvider(
      modelContent({
        approach: "ASK",
        clarifyingQuestions: [],
      }),
    ),
  ).run(input);
  const inconsistentAnalysis = await new MybuddyEngine(
    createProvider(
      modelContent({
        approach: "ANALYSE",
        alternatives: ["Only one option."],
        tradeoffs: [],
      }),
    ),
  ).run(input);

  assert.equal(malformed.status, "failed");
  assert.equal(incomplete.status, "failed");
  assert.equal(inconsistentAsk.status, "failed");
  assert.equal(inconsistentAnalysis.status, "failed");
  if (malformed.status === "failed") {
    assert.equal(malformed.error.code, "invalid_model_response");
    assert.doesNotMatch(malformed.error.message, /internal provider detail/);
  }
});

test("blank input asks for clarification and invalid input is rejected", async () => {
  const engine = new MybuddyEngine(createProvider(modelContent()));
  const blank = await engine.run({ ...input, message: "  " });
  const invalid = await engine.run({ ...input, conversationId: " " });

  assert.equal(blank.status, "needs_input");
  assert.equal(invalid.status, "failed");
  if (invalid.status === "failed") {
    assert.equal(invalid.error.code, "invalid_input");
  }
});

test("requires configuration when no provider is injected", async () => {
  const output = await new MybuddyEngine().run(input);

  assert.equal(output.status, "failed");
  if (output.status === "failed") {
    assert.equal(output.error.code, "configuration_error");
    assert.match(output.error.message, /Ollama/);
  }
});

test("runs independently of React and Firebase", async () => {
  const engineSource = await readFile(new URL("./engine.ts", import.meta.url), "utf8");
  const providerSource = await readFile(
    new URL("./provider.ts", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(engineSource, /from ["'](?:react|firebase)/i);
  assert.doesNotMatch(providerSource, /from ["'](?:react|firebase)/i);
  const output = await new MybuddyEngine(
    createProvider(modelContent()),
  ).run(input);
  assert.equal(output.status, "completed");
});
