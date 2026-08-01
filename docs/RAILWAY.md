# Railway deployment

This deployment uses two Railway services from the same repository:

- `api` — Hono API on Railway, backed by Supabase; no Redis required.
- `web` — Next.js console, built with the public API URL.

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

Deploy the service, then open **Settings → Networking → Public Networking** and
choose **Generate Domain**.

## 2. Create the web service

Add a second service named `web`, connected to the same repository and branch.

Set:

| Setting | Value |
|---|---|
| Root Directory | `/frontend` |
| Config File Path | `/frontend/railway.json` |

The config builds the Next.js app and starts it on Railway's injected `PORT`.
Generate a public domain for this service too.

## 3. Wire the public domains

The browser cannot call Railway's private network, so the console must use the
API's public HTTPS domain. Add this variable to the `web` service:

```dotenv
NEXT_PUBLIC_API_URL=https://${{api.RAILWAY_PUBLIC_DOMAIN}}
```

`NEXT_PUBLIC_API_URL` is embedded during `pnpm build`, so changing it must trigger
a new web deployment.

Lock API CORS to the web domain by adding this variable to the `api` service:

```dotenv
FRONTEND_ORIGIN=https://${{web.RAILWAY_PUBLIC_DOMAIN}}
```

Review and deploy the staged variable changes for both services.

## 4. Verify

Check the API first:

```text
https://<api-domain>/health
```

It should return JSON with `"ok": true`. Then open the web domain and confirm the
dashboard loads API data. If the page loads but every request fails, inspect the
web build logs and confirm `NEXT_PUBLIC_API_URL` was present during the build.

## Optional services

- **Redis + worker/scheduler:** add Railway Redis, reference its `REDIS_URL`, and
  deploy a separate worker/full-process service when scheduled missions are
  needed.
- **Local RAG embeddings:** ingestion and credit retrieval currently use Ollama's
  `nomic-embed-text`. They need a reachable Ollama endpoint or a future hosted
  embedding adapter; do not point Railway at `localhost`.
