# GERVIZ Web (JRVEIS) — Vercel

Arabic RTL web interface replacing the Android UI direction (Android code is kept
in `../android/`, untouched). Orange-gold orb identity, chat, the 50 innovation
agents (Teams A–E), tasks, and API keys added from the UI.

## What runs where — honestly

- **This UI** is static + one serverless proxy (`api/proxy.js`): ideal for Vercel.
- **The JRVEIS backend** (Fastify + Postgres + Redis + BullMQ worker + Python
  gerviz-engine) needs a persistent server. It does **not** run on Vercel.
  Today it runs on the ephemeral Instabox VPS (`jrveis`, auto-stops when idle)
  with **no public HTTPS URL**, so the deployed UI cannot reach it yet.

## Linking the UI to the backend (once the backend has a public HTTPS URL)

Option A — Vercel env (recommended, no CORS issues):
set `JRVEIS_BACKEND_URL=https://<backend-host>` in the Vercel project env and
redeploy. The UI calls same-origin `/api/proxy/*`, which forwards server-side.

Option B — direct from the browser: paste the backend URL in
Settings → رابط الخلفية. Then the backend's `.env` must include the web origin:
`CORS_ORIGINS=https://<this-vercel-domain>` (comma-separated; see
`src/config/env.ts`), and the backend must restart to pick it up.

Health check: Settings → اختبار الاتصال calls `GET /health` and
`GET /health/ready` (database, redis, gervizEngine). Login posts to
`/api/v1/auth/login`; chat to `/api/v1/jarvis/chat`; tasks to `/api/v1/tasks`.

## Exactly what is needed for a live link

1. A persistent backend host (Render/Railway/a real VPS — owner's choice;
   previously stopped hosting decisions need explicit re-authorization).
2. Its public HTTPS URL set as `JRVEIS_BACKEND_URL` on Vercel (Option A), or
   pasted in the UI + `CORS_ORIGINS` updated on the backend (Option B).
3. Real `.env` secrets on the backend (defaults/bootstrap password changed).

## API keys from the UI

Settings → مفاتيح API stores OpenAI/Anthropic/Gemini/OpenRouter keys in the
browser's localStorage only, masked, deletable, sent only to their provider for
direct chat when no backend session exists. Browser storage is less safe than a
server vault — do not use on shared devices.

## Deploy

Vercel project root directory: `web/`. No build command; framework: Other.
