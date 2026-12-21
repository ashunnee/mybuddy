const endpoint =
  process.env.MYBUDDY_API_URL ?? "http://127.0.0.1:5173/api/engine";
const approaches = new Set([
  "ASK",
  "ADVISE",
  "ANALYSE",
  "CHALLENGE",
  "EXPLORE",
]);
const capabilities = new Set([
  "business_strategy",
  "market_research",
  "finance",
  "marketing_sales",
  "operations",
  "product_management",
  "risk_analysis",
  "business_development",
  "problem_solving",
]);
const arrayFields = [
  "observations",
  "assumptions",
  "risks",
  "alternatives",
  "tradeoffs",
  "nextActions",
  "clarifyingQuestions",
  "uncertainties",
];

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value) {
  return Array.isArray(value) &&
    value.every((item) => typeof item === "string" && item.trim().length > 0);
}

function isStructuredResponse(value) {
  if (!isRecord(value) || !isRecord(value.response)) return false;
  const response = value.response;
  return (
    (value.status === "completed" || value.status === "needs_input") &&
    typeof response.text === "string" &&
    response.text.trim().length > 0 &&
    typeof response.approach === "string" &&
    approaches.has(response.approach) &&
    Array.isArray(response.capabilities) &&
    response.capabilities.length > 0 &&
    response.capabilities.length <= 3 &&
    response.capabilities.every((item) => capabilities.has(item)) &&
    typeof response.understoodIntent === "string" &&
    response.understoodIntent.trim().length > 0 &&
    arrayFields.every((field) => isStringArray(response[field])) &&
    isRecord(response.metadata) &&
    response.metadata.provider === "ollama" &&
    typeof response.metadata.model === "string" &&
    response.metadata.model.length > 0 &&
    (response.approach === "ASK") === (value.status === "needs_input")
  );
}

let result;
try {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(180_000),
    body: JSON.stringify({
      conversationId: `ollama-smoke-${Date.now()}`,
      message:
        "I am considering spending a month on a small business idea. What should I validate first?",
    }),
  });

  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error(`Mybuddy returned invalid JSON (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    const code = isRecord(body) && isRecord(body.error) &&
        typeof body.error.code === "string"
      ? body.error.code
      : "unknown_error";
    const message = isRecord(body) && isRecord(body.error) &&
        typeof body.error.message === "string"
      ? body.error.message
      : "The local engine request failed.";
    throw new Error(`Mybuddy returned HTTP ${response.status} (${code}): ${message}`);
  }
  result = body;
} catch (error) {
  console.error(
    error instanceof Error
      ? error.message
      : "Could not reach the local Mybuddy API.",
  );
  process.exitCode = 1;
}

if (result !== undefined) {
  if (!isStructuredResponse(result)) {
    console.error("Ollama inference did not return a valid Mybuddy structured response.");
    process.exitCode = 1;
  } else {
    console.log("Local Ollama inference succeeded with valid structured output.");
    console.log(`Model: ${result.response.metadata.model}`);
    console.log(JSON.stringify(result, null, 2));
  }
}
