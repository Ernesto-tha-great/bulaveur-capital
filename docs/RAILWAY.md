# Railway deployment

This deployment uses two Railway services from the same repository:

- `api` — Hono API on Railway, backed by Supabase; no Redis required.
- `web` — public Next.js console and same-origin proxy to the private API.

The names `api` and `web` matter in the reference-variable examples below. If
you choose different service names, update the references to match.

## Before deploying

Deploy `main` for production. When testing an unmerged pull request, explicitly
select its feature branch in both Railway services; Railway otherwise follows the
repository's configured deployment branch.

In Supabase:

1. Enable the `vector` extension.
2. Keep both connection strings ready:
   - `DATABASE_URL` — pooled application connection.
   - `DIRECT_URL` — direct or session-pooler connection for Prisma migrations.

## 1. Create the API service

Create an empty Railway project, then add a service named `api` connected to
this GitHub repository.

In **Settings → Source / Build / Deploy**, set:

| Setting | Value |
|---|---|
| Branch | `main` for production, or the same feature branch for both preview services |
| Root Directory | `/` |
| Config File Path | `/railway.api.json` |
| Healthcheck | supplied by the config: `/health` |

Add these variables to the API service:

```dotenv
NODE_ENV=production
LOG_LEVEL=info
OPENROUTER_API_KEY=<secret>
DATABASE_URL=<Supabase pooled URL>
DIRECT_URL=<Supabase direct or session-pooler URL>
FRED_API_KEY=<secret>
SEC_USER_AGENT=Bulaveur Capital your-email@example.com
MAX_RUN_BUDGET_CENTS=25
```

Do not set `PORT`; Railway injects it. Do not set `OLLAMA_BASE_URL` unless the
API can reach a real Ollama service. With it omitted, hosted model calls route
straight to OpenRouter instead of waiting on `localhost`.

The config runs `pnpm db:deploy` before each release, starts the API with
`pnpm serve`, and checks `/health`. This server-only mode intentionally avoids
Redis. The console's mission-queue action will require a later Redis/worker
service, but research, advisory, and fundraising endpoints run directly.

Deploy the service. You may generate a temporary public domain to verify
`/health`, but remove that domain after the web proxy is working.

## 2. Create the web service

Add a second service named `web`, connected to the same repository and branch.

Set:

| Setting | Value |
|---|---|
| Root Directory | `/frontend` |
| Config File Path | `/frontend/railway.json` |

The config builds the Next.js app and starts it on Railway's injected `PORT`.
Generate a public domain for this service too.

## 3. Connect the private API

The browser calls `/api/*` on the public web domain. A Next.js Route Handler then
forwards the request over Railway's private network. Add this server-only
variable to the `web` service:

```dotenv
API_INTERNAL_URL=http://api.railway.internal:8080
```

Do not set `NEXT_PUBLIC_API_URL`; it is not needed and anything with that prefix
is embedded in browser JavaScript. Deploy the web service after changing its
variables.

Once the web console successfully loads live data, open the `api` service's
**Settings → Networking → Public Networking** and remove its public domain. The
API remains reachable to the web service at `api.railway.internal`, but it is no
longer reachable from the public internet.

## 4. Verify

Before removing the temporary API domain, check:

```text
https://<api-domain>/health
```

It should return JSON with `"ok": true`. Then open the web domain and confirm the
dashboard loads API data through its same-origin `/api/overview` request. In the
browser's network panel, requests should use the web domain, not an API domain.

## Optional services

- **Redis + worker/scheduler:** add Railway Redis, reference its `REDIS_URL`, and
  deploy a separate worker/full-process service when scheduled missions are
  needed.
- **Local RAG embeddings:** ingestion and credit retrieval currently use Ollama's
  `nomic-embed-text`. They need a reachable Ollama endpoint or a future hosted
  embedding adapter; do not point Railway at `localhost`.
