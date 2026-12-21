import type { IncomingMessage, ServerResponse } from "node:http";
import {
  MAX_ENGINE_REQUEST_BYTES,
  type EngineErrorCode,
  type EngineInput,
} from "../src/engine/contracts.ts";
import { MybuddyEngine } from "../src/engine/engine.ts";

export const ENGINE_API_PATH = "/api/engine";
export { MAX_ENGINE_REQUEST_BYTES } from "../src/engine/contracts.ts";
export const ENGINE_REQUESTS_PER_MINUTE = 12;

const RATE_LIMIT_WINDOW_MS = 60_000;

type Next = (error?: Error) => void;
type Middleware = (
  request: IncomingMessage,
  response: ServerResponse,
  next?: Next,
) => void;

type RateBucket = {
  startedAt: number;
  count: number;
};

class RequestTooLargeError extends Error {}

function sendJson(
  response: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): void {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  for (const [name, value] of Object.entries(headers)) {
    response.setHeader(name, value);
  }
  response.end(JSON.stringify(body));
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let settled = false;

    request.on("data", (chunk: Buffer | string) => {
      if (settled) return;
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.byteLength;
      if (size > MAX_ENGINE_REQUEST_BYTES) {
        settled = true;
        reject(new RequestTooLargeError());
        request.resume();
        return;
      }
      chunks.push(buffer);
    });

    request.on("end", () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString("utf8"));
    });

    request.on("aborted", () => {
      if (settled) return;
      settled = true;
      reject(new Error("Request aborted."));
    });

    request.on("error", (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
  });
}

function statusForError(code: EngineErrorCode): number {
  switch (code) {
    case "invalid_input":
      return 400;
    case "configuration_error":
      return 503;
    case "rate_limited":
      return 429;
    case "timeout":
      return 504;
    case "authentication_error":
    case "provider_unavailable":
    case "provider_error":
    case "invalid_model_response":
      return 502;
  }
}

export function createEngineApiMiddleware(
  engine: MybuddyEngine,
  now: () => number = Date.now,
): Middleware {
  const rateBuckets = new Map<string, RateBucket>();

  return (request, response, next = () => undefined) => {
    const pathname = new URL(request.url ?? "/", "http://127.0.0.1").pathname;
    if (pathname !== ENGINE_API_PATH) {
      next();
      return;
    }

    if (request.method !== "POST") {
      sendJson(
        response,
        405,
        { error: { code: "method_not_allowed", message: "Use POST." } },
        { Allow: "POST" },
      );
      return;
    }

    const address = request.socket.remoteAddress ?? "unknown";
    const currentTime = now();
    for (const [key, bucket] of rateBuckets) {
      if (currentTime - bucket.startedAt >= RATE_LIMIT_WINDOW_MS) {
        rateBuckets.delete(key);
      }
    }

    let bucket = rateBuckets.get(address);
    if (!bucket || currentTime - bucket.startedAt >= RATE_LIMIT_WINDOW_MS) {
      bucket = { startedAt: currentTime, count: 0 };
      rateBuckets.set(address, bucket);
    }
    if (bucket.count >= ENGINE_REQUESTS_PER_MINUTE) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((bucket.startedAt + RATE_LIMIT_WINDOW_MS - currentTime) / 1000),
      );
      sendJson(
        response,
        429,
        {
          error: {
            code: "request_rate_limited",
            message: "Too many engine requests. Try again shortly.",
          },
        },
        { "Retry-After": String(retryAfterSeconds) },
      );
      return;
    }
    bucket.count += 1;

    const contentType = request.headers["content-type"]
      ?.split(";")[0]
      ?.trim()
      .toLowerCase();
    if (contentType !== "application/json") {
      sendJson(
        response,
        415,
        {
          error: {
            code: "unsupported_media_type",
            message: "Send the engine request as application/json.",
          },
        },
      );
      return;
    }

    const declaredLength = Number(request.headers["content-length"] ?? 0);
    if (
      Number.isFinite(declaredLength) &&
      declaredLength > MAX_ENGINE_REQUEST_BYTES
    ) {
      request.resume();
      sendJson(response, 413, {
        error: {
          code: "payload_too_large",
          message: "The engine request exceeds the 32 KB limit.",
        },
      });
      return;
    }

    void (async () => {
      let rawBody: string;
      try {
        rawBody = await readBody(request);
      } catch (error) {
        if (error instanceof RequestTooLargeError) {
          sendJson(response, 413, {
            error: {
              code: "payload_too_large",
              message: "The engine request exceeds the 32 KB limit.",
            },
          });
        } else {
          sendJson(response, 400, {
            error: {
              code: "invalid_request",
              message: "The engine request could not be read.",
            },
          });
        }
        return;
      }

      let input: unknown;
      try {
        input = JSON.parse(rawBody);
      } catch {
        sendJson(response, 400, {
          error: {
            code: "invalid_json",
            message: "The request body must be valid JSON.",
          },
        });
        return;
      }

      try {
        // The engine validates this untrusted JSON before using it.
        const output = await engine.run(input as EngineInput);
        if (output.status === "failed") {
          const headers: Record<string, string> = {};
          if (output.error.retryAfterSeconds !== undefined) {
            headers["Retry-After"] = String(output.error.retryAfterSeconds);
          }
          sendJson(response, statusForError(output.error.code), output, headers);
          return;
        }
        sendJson(response, 200, output);
      } catch {
        sendJson(response, 500, {
          error: {
            code: "internal_error",
            message: "The engine could not complete the request.",
          },
        });
      }
    })();
  };
}
