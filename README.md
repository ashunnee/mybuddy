# Mybuddy

Mybuddy is an AI co-founder workspace with a Vite frontend, a central reasoning engine, and a development-only server-side reasoning API.

The engine validates founder input, assembles bounded conversation and confirmed workspace context, routes requests through shared business-capability lenses, asks one local Ollama completion for a structured response, and validates that response before returning it. The model does not have external tools or perform actions.

## Workspace data and capabilities

- Conversations, founder memories, projects, tasks, and decisions persist in IndexedDB in the current browser profile. Records are partitioned by Firebase Auth user ID in the client store; they do not sync across devices and are not encrypted at rest.
- Model-suggested memories remain unconfirmed until the founder approves them. Only confirmed memories are sent back as founder context; memories can be corrected or deleted in My Business.
- Recommendations become tasks only after explicit approval. Action plans track dependencies and progress in order; a saved decision can include an approved plan, expected outcome, and review date.
- The capability registry selects relevant analytical lenses for business strategy, research, finance, marketing/sales, operations, product/project management, risk, business development, and problem-solving. These are coordinated by the existing engine, not separate bots. Research is limited to material supplied by the founder; external browsing is not connected.
- The engine exports a deterministic workflow runner that supports conditions, context-based branching, safe arithmetic operations, dependencies, explicit step approval, execution state, and retry after correcting input. Founder-approved task plans separately persist their progress and dependency state.
- Local browser partitioning is not server-enforced user isolation. Do not store highly sensitive information here. Production sync, encryption, server authorization, and data-retention controls are not provided.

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
