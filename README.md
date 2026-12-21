# Mybuddy

Mybuddy is an AI co-founder workspace with a Vite frontend and a development-only server-side reasoning API.

The Stage 2 engine validates founder input, assembles a bounded recent conversation context, asks one local Ollama completion for a structured response, and validates that response before returning it. It does not provide persistent memory or perform external actions.

## Scripts

- `npm run dev` — start the local app
- `npm run build` — typecheck and production build
- `npm run test:engine` — run focused engine, provider, and API tests without requiring Ollama
- `npm run smoke:ollama` — run a real local inference and structured-response smoke test
- `npm run preview` — preview the production build

## Local Ollama setup

1. Install Ollama for Windows from [the official Ollama download page](https://ollama.com/download/windows).
2. Pull the recommended single local model: `ollama pull qwen2.5:3b` (about 1.9 GB, Q4_K_M).
3. If `.env.local` already exists, add the two values from `.env.example` without replacing its other settings; otherwise copy `.env.example` to `.env.local`.
4. `OLLAMA_BASE_URL` defaults to `http://127.0.0.1:11434/v1` and `OLLAMA_MODEL` defaults to `qwen2.5:3b`. No API key is used.
5. Run `npm run dev`, then in another terminal run `npm run smoke:ollama`.

The development API is `POST http://127.0.0.1:5173/api/engine`. The Vite server binds to loopback, and the provider accepts only a loopback Ollama URL; the endpoint has request-size and in-memory rate limits. It is not enabled by `vite build` or `vite preview`.

## Production requirement

There is no production API endpoint in this stage. Before deploying a server endpoint, add production-grade authentication and authorization, abuse protection, and deployment-specific controls. Do not expose this development API as a public unauthenticated service.
