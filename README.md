# Bulaveur Capital

[![CI](https://github.com/Ernesto-tha-great/bulaveur-capital/actions/workflows/ci.yml/badge.svg)](https://github.com/Ernesto-tha-great/bulaveur-capital/actions/workflows/ci.yml)

**An AI hedge fund for [Piron Finance](https://piron.finance).** Bulaveur runs the
research desks (**global fixed income + equities**), gives **treasury advice**, and
runs a **fundraising desk** that helps Piron raise capital — all surfaced in one
**console**.

The research side wakes on a schedule, ingests rates / credit / macro / equity data,
runs a team of specialist agents, and delivers analyst-grade briefs and trade ideas
— each as an article, a copy-paste **draft tweet**, and **`.md` / `.docx` exports**
for manual newsletter posting. Nothing auto-publishes: every artifact is gated by a
compliance + fabrication check and lands on the console for you to review and post.
The whole loop is traced for cost and quality.

```
schedule → ingest data → multi-agent research → compliance + fabrication guard
        → console (article + draft tweet + .md/.docx) → trace cost & quality
```

> **Not investment advice.** Everything this system produces is informational
> market commentary and carries that disclaimer. See [Compliance](#-compliance).

---

## Why it's interesting

A production agentic system built the way a senior AI engineer would, not a demo:

- **Multi-agent research** — a supervisor fans out to specialist workers (macro,
  credit, relative-value) in parallel, then a synthesis + **critic** pass grades
  the result before anything leaves the building.
- **Grounded, not hallucinated** — research agents reason over ingested market
  data and SEC filings (RAG with hybrid search + reranking). A **deterministic
  fabrication guard** hard-fails any number in a draft that can't be traced back
  to the underlying data.
- **Cost-routed models** — a 3-tier router sends each task to the cheapest model
  that can do it well (all via OpenRouter): local (Ollama) for extraction/first
  drafts → open (GLM-4.6) for reasoning → frontier (Gemini/Grok) for final notes,
  vision, and judging.
- **Human-in-the-loop by design** — it runs unattended on a cron schedule, but
  nothing auto-publishes: every artifact clears a compliance + fabrication check
  and lands on the console for you to review, copy, and post yourself.
- **Observable** — every mission run is recorded (status, cost, tokens) and
  traced to Langfuse, so routing and quality can be tuned from real data.

## Architecture at a glance

```
┌────────────────────────────────────────────────────────────┐
│ Autonomy      BullMQ cron missions (morning brief, scans,   │
│               weekly note) — the system runs itself         │
├────────────────────────────────────────────────────────────┤
│ Research      Supervisor → macro / credit / RV workers →    │
│               synthesis → CriticAgent quality gate          │
├────────────────────────────────────────────────────────────┤
│ Grounding     RAG over FRED data + SEC filings (pgvector,   │
│               hybrid search + rerank) + fabrication guard   │
├────────────────────────────────────────────────────────────┤
│ Models        3-tier router, all via OpenRouter: local →    │
│               open (GLM) → frontier (Gemini/Grok); capped    │
├────────────────────────────────────────────────────────────┤
│ Safety        complianceCheck + fabrication guard on every  │
│               artifact (no auto-publish)                    │
├────────────────────────────────────────────────────────────┤
│ Delivery      Console: article + draft tweet + .md/.docx    │
├────────────────────────────────────────────────────────────┤
│ Platform      Hono API · Postgres+pgvector · Redis · tsx ·  │
│               Langfuse traces                               │
└────────────────────────────────────────────────────────────┘
```

Full detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) ·
[docs/DOMAIN.md](docs/DOMAIN.md) · [docs/MODEL-ROUTING.md](docs/MODEL-ROUTING.md).

## The missions (what it does, on a schedule)

| Mission | Cadence (UTC) | Pipeline |
|---------|---------------|----------|
| `morning-brief` | Weekdays 11:30 | FRED sync → **MacroAgent** regime read → compliance + fabrication guard → **note + draft tweet** |
| `opportunity-scan` | Every 2h, US session | **RVAgent** screen → opportunity note → guards → **note + draft tweet** |
| `weekly-credit-note` | Wed 14:00 | EDGAR→RAG + macro/credit/RV workers → synthesis → **CriticAgent** → recommendations → **note + draft tweet** |

## Emerging-markets desks

Fixed-income coverage is going **global with an EM focus**, split into **one desk
per market** so nothing slips. Each desk covers the full local FI stack — govvies
/ curve, T-bills, commercial paper, hard-currency credit, FX — grounded only in
that market's data, and self-scores every idea on **actionability × shareability**
so the desk output can be ranked into what's worth publishing.

- Markets are pure config in [src/markets/registry.ts](src/markets/registry.ts)
  (LatAm · EM Europe · MENA · Africa · EM Asia).
- Data is free-first (see [docs/DATA-SOURCES.md](docs/DATA-SOURCES.md)): FRED EM
  aggregate spreads + World Bank fundamentals for every market, upgraded to a
  central bank's own curve where a free API exists (Brazil BCB, Mexico Banxico).
- Run one on demand: `pnpm desk BR` → a grounded, ranked market note.

## The console

A standalone **Next.js** app (`frontend/`) surfaces every capability against the API:

- **Research** — run an EM fixed-income desk or the global equity desk; browse notes
  with ranked recommendations, the **draft tweet (Copy)**, and **`.md`/`.docx`
  downloads**.
- **Treasury advisory** — reserves / allocation guidance for Piron, grounded in the
  same market data the desks produce.
- **Fundraising** — Bulaveur is Piron's capital arm: **auto-scout funders**, capture
  a funder's form (link + screenshots → vision), **build a tailored application**,
  and **design a bespoke pitch deck** per opportunity — jargon-checked and grounded
  in the Piron knowledgebase.

## Tech stack

TypeScript (ESM) · Node 22 · **tsx** (run TS directly, no build step) · Vercel
**AI SDK v6** (all models via **OpenRouter**) · **Prisma 6** + Postgres/**pgvector**
(Supabase-ready) · **BullMQ** + Redis · **Hono** · **Next.js 15** console ·
**Langfuse** · Docker + Caddy for deploy.

---

## Quick start (local)

**Prerequisites:** Node 22 + `corepack enable`, an **OpenRouter** key (powers every
model tier), a free **FRED** key + `SEC_USER_AGENT`, and a **Postgres** — a managed
one (Supabase) or local via Docker. Redis is only needed for the *scheduled missions*.

```bash
git clone https://github.com/Ernesto-tha-great/bulaveur-capital.git
cd bulaveur-capital && pnpm install
cp .env.example .env          # OPENROUTER_API_KEY, FRED_API_KEY, SEC_USER_AGENT, DATABASE_URL

# Database — a managed Postgres (Supabase: set DATABASE_URL + DIRECT_URL, enable the
# `vector` extension) …
pnpm db:deploy                # apply migrations
# … or local via Docker:  docker compose up -d && pnpm db:migrate

pnpm verify                   # pings the model tiers (T1 GLM + T2 Gemini/Grok)
pnpm sync:data                # pull FRED market data

pnpm serve                    # API on :8080 (no Redis) — the console's backend
#   (or `pnpm dev` for API + scheduler + worker; that one needs Redis)
cd frontend && pnpm install && pnpm dev   # console on :3000 (set NEXT_PUBLIC_API_URL)
```

Try it: in the console, run the equity desk on `AAPL`, run an EM desk (`BR`), ask
for allocation advice, or scout funders and build a fundraising application. Or via
CLI: `pnpm equity AAPL` · `pnpm desk BR` · `pnpm advise allocation "…"` · `pnpm discover`.

### The accounts you need

| For | Service | Cost | Env var |
|-----|---------|------|---------|
| Rates / macro data | [FRED](https://fred.stlouisfed.org/docs/api/api_key.html) | Free | `FRED_API_KEY` |
| Credit filings | SEC EDGAR | Free, no key | `SEC_USER_AGENT` (`"Name email"`) |
| Reasoning (T1) | [OpenRouter](https://openrouter.ai) — GLM-4.6 | ¢ per call | `OPENROUTER_API_KEY` |
| Frontier / judging / vision (T2) | [OpenRouter](https://openrouter.ai) — Gemini 2.5 Flash / Grok 4.5 | ¢–$ per call | `OPENROUTER_API_KEY` |
| Equity fundamentals | SEC XBRL | Free, no key | `SEC_USER_AGENT` |
| Local models (T0) | [Ollama](https://ollama.com) | Free | `OLLAMA_BASE_URL` |
| Traces | [Langfuse](https://cloud.langfuse.com) | Free tier | `LANGFUSE_*` |

You can start with just **FRED + an OpenRouter key** — that's enough to produce and
review a brief on the console. Wire the rest as you go. (No X/newsletter keys:
research is delivered on the console for manual posting.)

## ⚖️ Compliance

Compliance is non-negotiable and runs on every artifact before you see it:

- Every artifact carries the disclaimer *"Not investment advice. Informational
  only. Do your own research."*
- Banned hype phrases (`guaranteed return`, `risk-free`, `can't lose`) **hard-fail**
  the check.
- The **fabrication guard** flags any figure in a draft that doesn't trace to
  ingested data, so you see it before you post anything.
- Nothing auto-publishes — you review the article + draft tweet on the console and
  post manually.

> **You are responsible for your own regulatory posture.** Treat the output as
> market commentary and consult counsel before posting publicly in your
> jurisdiction (e.g. rules on personalized advice / registration).

## Commands

| Command | What it does |
|---------|--------------|
| `pnpm serve` | **API only on `:8080`** (no scheduler/Redis) — the console's backend |
| `pnpm dev` | API + scheduler + mission worker (needs Redis) |
| `pnpm worker` | Scheduler + mission worker only (split-deploy) |
| `pnpm verify` | Health-check the model tiers |
| `pnpm sync:data` | Pull FRED market data → `MarketObservation` |
| `pnpm desk <market>` | Run one EM fixed-income desk (`BR`, `MX`, …) → ranked note |
| `pnpm equity <ticker>` | Global equity desk on one name (SEC fundamentals) |
| `pnpm advise <topic> "<situation>"` | Treasury reserves/allocation advisory |
| `pnpm discover [focus]` | Scout funding opportunities for Piron |
| `pnpm fundraise <archetype> "<funder>"` | Draft tailored, jargon-free fundraising copy |
| `pnpm ingest [ticker]` / `ingest:piron` | Ingest SEC filings / the Piron KB into RAG |
| `pnpm mission <name>` | Run one scheduled mission on demand |
| `pnpm test` / `pnpm typecheck` | Guardrail + eval tests / `tsc --noEmit` (CI gate) |
| `pnpm db:migrate` / `db:deploy` | Prisma migrate (dev / prod) |

## Deploy

Runs on a small VPS (Hetzner CX22 ~€4/mo) or any Postgres host: point
`DATABASE_URL` at Supabase (or bring up Postgres + Redis via Docker Compose), run
`pnpm serve` (API) behind Caddy for TLS, and deploy the `frontend/` console
anywhere (Vercel/Netlify/VPS). Full runbook — deploy, backups, cost control — in
[docs/OPS.md](docs/OPS.md).

## Status

Live-capable and typechecking, with guardrails unit-tested. What's built:

- **Research** — EM fixed-income desks (LatAm · EM Europe · MENA · Africa · EM Asia)
  + a **global equity desk**; scheduled missions; article + draft tweet + `.md`/`.docx`.
- **Treasury advisory** — reserves / allocation, grounded in the desks' market data.
- **Fundraising desk** — Piron knowledgebase, opportunity discovery, form intake
  (vision + PDF), multi-team application builder, deck designer.
- **Console** — a Next.js app over the full API. **Models route entirely through
  OpenRouter** (T1 GLM → frontier Gemini/Grok; no Anthropic). Runs on **Supabase**
  or local Postgres.

Roadmap and phase detail: [docs/ROADMAP.md](docs/ROADMAP.md).

## License

[MIT](LICENSE) © Ernest Nnamdi
