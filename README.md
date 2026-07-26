# Bulaveur Capital

[![CI](https://github.com/Ernesto-tha-great/bulaveur-capital/actions/workflows/ci.yml/badge.svg)](https://github.com/Ernesto-tha-great/bulaveur-capital/actions/workflows/ci.yml)

**An autonomous fixed-income (and equity) research firm.** It wakes on a schedule,
ingests rates / credit / macro / equity data, runs a team of specialist research
agents, and delivers analyst-grade briefs, trade ideas, and a weekly credit note
**to a console** — each as an article, a copy-paste **draft tweet**, and **`.md` /
`.docx` exports** for manual newsletter posting. Every artifact is gated by a
compliance + fabrication check.

Think of it as a small research desk that runs itself: data in, research done,
compliance cleared, artifacts on your console to review, copy, and post yourself.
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

## Tech stack

TypeScript (ESM) · Node 22 · **tsx** (run TS directly, no build step) ·
Vercel **AI SDK v6** · **Prisma 6** + Postgres/**pgvector** · **BullMQ** + Redis ·
**Hono** · **Langfuse** · Docker Compose + Caddy for deploy.

---

## Quick start (local)

**Prerequisites:** Node 22 + `corepack enable`, Docker (Postgres + Redis), and at
least one model tier configured — either [Ollama](https://ollama.com) running
locally (free) or an OpenRouter / Anthropic key.

```bash
git clone https://github.com/Ernesto-tha-great/bulaveur-capital.git
cd bulaveur-capital
cp .env.example .env          # fill in model keys + FRED_API_KEY

pnpm install
docker compose up -d          # postgres + pgvector, redis
pnpm db:migrate               # create the schema
pnpm verify                   # health-check the model tiers

# run the full loop by hand
pnpm sync:data                # pull FRED market data (needs FRED_API_KEY)
pnpm seed:watchlist           # seed issuers for the weekly note
pnpm ingest                   # pull SEC filings into RAG (needs SEC_USER_AGENT)
pnpm mission morning-brief    # draft → guards → stores a note + draft tweet
pnpm equity AAPL              # global equity desk on one name

pnpm dev                      # API + scheduler + worker
# then in ./frontend: pnpm dev — review articles, copy the tweet, download .md/.docx
```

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
| `pnpm dev` | API + scheduler + mission worker (watch mode) |
| `pnpm start` | Same, production mode (single process) |
| `pnpm worker` | Scheduler + mission worker only (split-deploy) |
| `pnpm verify` | Health-check the model tiers |
| `pnpm sync:data` | Pull FRED market data → `MarketObservation` |
| `pnpm seed:watchlist` | Seed the issuer watchlist |
| `pnpm ingest [ticker]` | Ingest SEC filings into RAG |
| `pnpm mission <name>` | Run one mission on demand |
| `pnpm desk <market>` | Run one EM market desk (e.g. `BR`, `MX`) → ranked note |
| `pnpm test` / `pnpm eval` | Fabrication guard (offline) + LLM-as-judge eval |
| `pnpm typecheck` | `tsc --noEmit` — the CI gate |
| `pnpm db:migrate` / `db:deploy` | Prisma migrate (dev / prod) |

## Deploy

Runs always-on from a single container on a small VPS (Hetzner CX22 ~€4/mo):
Docker Compose brings up the app + Postgres + Redis, Caddy terminates TLS and
serves the approval/webhook URLs. Full runbook — deploy, backups, alerts, cost
control — in [docs/OPS.md](docs/OPS.md).

## Status

**Feature-complete (Phases 0–4)** and typechecking, with the fabrication
guardrail unit-tested offline. Wiring it to a live account is operational: add
the keys above, point it at a Postgres, and deploy. Roadmap and phase detail:
[docs/ROADMAP.md](docs/ROADMAP.md).

## License

[MIT](LICENSE) © Ernest Nnamdi
