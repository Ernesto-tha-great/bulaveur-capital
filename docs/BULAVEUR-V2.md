# Bulaveur Capital v2 — the hedge-fund rebuild (plan for approval)

Bulaveur is the **AI-powered hedge fund for Piron Finance**. v1 shipped a
market-commentary desk (FRED numbers → one model call → short note + tweet). That
is the wrong altitude. v2 is a real research-and-investment operation with **four
pillars**, powered by a **deep, structured, multi-agent research engine** running on
a **broad free-source layer (50+ sources)** — producing full, cited reports at the
quality bar of the Valyu Geregu deep-dive (exec summary → financials → ownership →
operations → competitive landscape → outlook, dozens of sources).

> **Guiding principle:** it's not about *having* many agents — it's that each agent
> does *intelligent work*: real search, real reading, real extraction with
> citations, real synthesis, real self-critique. Depth over noise.

---

## 1. The four pillars

1. **Research** — two independent desks, **Fixed Income** and **Equity**, doing deep
   **regional deep-dives**. Output is a **full report** (blog/Substack-ready) plus an
   **abbreviated teaser/tweet** that funnels readers to the full piece. These are
   reports, not comments.
2. **Financial Advisory (internal — Portfolio Manager for Piron)** — pull **live
   pool state** from the Piron backend, apply the **Investment Team Fund Management
   Playbook**, and make real allocation decisions: which pool, what to buy, split /
   weights, reserve targets, ALM tenor-matching, issuer/country limits, hold-cash
   calls. This is running the book, not generic advice.
3. **Deep Research** — type any company / industry / theme → the same engine returns
   a Valyu-grade cited report. (The Geregu flow, but ours.)
4. **Fundraising (internal)** — Piron expert: answer diligence questions, draft
   pitches, and turn a pasted form link / screenshots into fleshed-out answers.

Pillars 1 and 3 share one engine (§3). Pillar 2 consumes it (to underwrite assets).
Pillar 4 consumes it (funder/market context) + the existing Piron knowledgebase.

---

## 2. Source strategy — free primaries (Valyu as the coverage map)

No paid search/data API. We build our own registry of **free primary sources** and
orchestrate them ourselves. Valyu's paid catalogue is our **coverage checklist** —
nearly every item is repackaged public data we can reach for free:

| Valyu (paid) | Free primary we use |
|---|---|
| Balance Sheet / Cash Flow / Earnings / Dividends | SEC XBRL companyfacts/frames; Yahoo Finance (unofficial) |
| BLS, Destatis, Eurostat | official statistics APIs (free) |
| arXiv / BioRxiv / ChemRxiv / Crossref / Semantic Scholar | free official APIs |
| Congressional Research, ClinicalTrials, CDC, DailyMed, CISA KEV, EPSS | free from source |
| Sanctions (OFAC/EU/UK/UN/SECO/DFAT) | free consolidated lists |
| Commodities / Crypto / FX | Stooq, CoinGecko, exchangerate.host (free) |

Genuinely proprietary items (e.g. curated "Buyside Letters") → approximate from free
filings (13F/13D, IR shareholder letters) or defer. **Breadth is what makes it
comprehensive** — the Valyu Geregu report drew on ~44 mostly-public sources; we hit
the same classes for $0.

---

## 3. The deep-research engine (the core to build)

A structured graph where each stage does real work:

```
                 ┌──────────────┐
   topic + ───▶  │  PLANNER     │  decompose into research OBJECTIVES
   profile       │  (frontier)  │  (overview · financials · ownership ·
                 └──────┬───────┘   operations · market · risks · recent · outlook)
                        │  picks source-classes per objective
        ┌───────────────┼───────────────┐  (parallel, bounded concurrency)
        ▼               ▼               ▼
  ┌───────────┐   ┌───────────┐   ┌───────────┐
  │ OBJECTIVE │   │ OBJECTIVE │   │ OBJECTIVE │   each worker:
  │  WORKER   │   │  WORKER   │   │  WORKER   │   1. SEARCH relevant free sources
  └─────┬─────┘   └─────┬─────┘   └─────┬─────┘   2. rank + dedupe results
        │               │               │         3. FETCH + READ top sources
        └───────────────┼───────────────┘         4. EXTRACT cited findings
                        ▼                             (claim, value, sourceUrl)
                 ┌──────────────┐
                 │ SYNTHESIZER  │  full multi-section report, inline [n] citations,
                 │  (frontier)  │  tables for numerics, grounded ONLY in findings
                 └──────┬───────┘
                        ▼
                 ┌──────────────┐   coverage? citation density? numeric grounding
                 │ EDITOR/CRITIC│   (fabrication guard vs findings)? contradictions?
                 │  (frontier)  │   → targeted revisions; can request follow-up
                 └──────┬───────┘     objectives (bounded reflection loop)
                        ▼
                 ┌──────────────┐
                 │   TEASER     │  abstract + tweet that links to the full report
                 └──────────────┘
   → persist ResearchReport + Findings/Citations + Sources; export md / docx / blog
```

**Report profiles** (section templates):
- **Equity deep-dive** (the Geregu template): exec summary · company/business model ·
  financials & valuation · ownership & governance · operations & capacity ·
  competitive landscape · sector context · financial indicators · outlook & risks ·
  sources.
- **Fixed-income / sovereign deep-dive**: exec summary · macro & regime · rates &
  curve · external accounts & reserves · debt sustainability · credit & ratings ·
  IMF/politics · relative value · risks · sources.
- **Generic** (deep research pillar): planner designs sections from the topic.

**Quality mechanisms (so it's intelligent, not noisy):**
- Every claim carries a citation; the **fabrication guard** verifies numbers against
  the findings corpus (reused + strengthened).
- Contextual retrieval + rerank over fetched content (reuse the RAG core).
- Coverage check in the critic: each objective must be answered *with sources*.
- Bounded reflection: the critic can spawn follow-up objectives to close gaps.
- Cost-routed: search/extraction on cheap T1 (GLM text) / T0; planning, synthesis,
  critique on frontier (Gemini/Grok, structured). Per-run budget cap.

---

## 4. The source registry (70+ free connectors)

`src/sources/` — each connector implements `search(query) → {title,url,snippet,source}[]`
and/or `fetch(url) → text` + metadata (class, region, auth). The planner selects
connectors per objective. **We use the full Valyu catalogue as our coverage
checklist** — nearly every dataset maps to a free primary below (Valyu even charges
$300/1k for GDELT, which is free from source). Phase 1 ships the framework + the
finance-critical groups; the long tail is added on demand (each connector is small).

**① Fundamentals & filings** — SEC EDGAR (filings + full-text search) · SEC XBRL
companyfacts/frames (balance sheet, income, cash flow, earnings, ratios, dividends) ·
SEC Form 4 (insider trades) · SEC litigation/AAER (enforcement) · FDIC BankFind (bank
financials) · Yahoo Finance unofficial (financials/holders/funds) · company/IR site +
annual-report PDF (unpdf).

**② Markets & prices** — Stooq (global EOD: stocks/ETFs/indices/FX/commodities) ·
Yahoo (quotes/movers) · exchangerate.host + Frankfurter (FX) · CoinGecko (crypto) ·
EIA (energy) · World Government Bonds (sovereign yields/CDS) · iShares/VanEck ETF
holdings · DefiLlama (DeFi TVL/yields — Piron/RWA context).

**③ Macro / economic / fiscal** — FRED+ALFRED · World Bank (WDI+IDS) · IMF SDMX ·
BIS SDMX · OECD · ECB · Eurostat · BLS · Destatis · UN Comtrade · USAspending · Our
World in Data · central-bank registry (Banxico/BCB/SARB/RBI/TCMB/BI/CBN…).

**④ News & web** — GDELT DOC 2.0 + GKG (global news/tone) · Google News RSS · Bing
News RSS · SearXNG (public JSON) · DuckDuckGo Lite (best-effort) · Wikipedia +
Wikidata · Hacker News (Algolia) · Reddit JSON · curated RSS (Reuters/FT/EM & sector
trade press) · short-seller sites (Hindenburg/Muddy Waters, best-effort).

**⑤ Sentiment & prediction markets** — Polymarket · Kalshi · GDELT tone · Wikipedia
Pageviews (attention).

**⑥ Compliance / sanctions / counterparty (advisory + underwriting)** — OFAC SDN +
Non-SDN · UN Consolidated List · UK OFSI · EU sanctions · Australia DFAT · US
Consolidated Screening List · INTERPOL Red Notices · OpenCorporates (entity data).

**⑦ Legal / regulatory** — SEC enforcement · US Congressional Research · UK
Legislation · UK Case Law · regulatory news (GDELT/RSS).

**⑧ IP / innovation (equity moat)** — USPTO/PatentsView · EPO OPS.

**⑨ Academic / reference** — arXiv · Crossref · Semantic Scholar · SSRN · RePEc
(economics/finance).

**⑩ Ratings / country risk** — countryeconomy + Wikipedia ratings · World Bank WGI
(governance) · Trading Economics (scrape).

**⑪ Industry-specific (pulled in when a deep-dive needs them)** — NHTSA (auto) ·
openFDA (pharma/devices/food) · semiconductor trade press · USDA (ag) · NOAA/Open-Meteo
(weather→commodities) · plus the broader public set (FEMA, NASA EONET, WHO, OpenAQ,
NVD/CISA/MITRE cyber, NPI, patents) reachable via the same registry when relevant.

**⑫ Piron-specific** — Piron backend API (pools/NAV/reserves/metrics) · Piron
docs/blog/marketing · local Piron knowledgebase.

**70+ free connectors.** Everything in Valyu's paid catalogue is covered by a free
primary here, except a few genuinely proprietary feeds (Buyside Letters, Wiley
journals, Law360) — approximated from public filings / open-access or skipped. Phase 1:
framework + groups ①②③④⑫; the rest wired on demand.

---

## 5. Pillar designs

- **Research desks (FI + Equity):** the engine + a domain/region profile, run per
  region/name (on demand + scheduled). FI desk sweeps sovereign/credit per region;
  Equity desk does company deep-dives. Output: full report + teaser, stored + exported.
- **Deep Research:** the engine exposed for any topic (console input + API + `pnpm
  research "<topic>"`).
- **Advisory / PM:** a `PironClient` (live pool data) + the **playbook encoded as the
  PM's operating rules** → for each pool (Stable Yield / Locked / Single Asset):
  compute investable cash above reserve target, check liquidity/maturity ladder,
  build a candidate asset universe (via the engine), score by yield/duration/liquidity
  within mandate + issuer/country limits, ALM-match for Locked, and emit an
  `AllocationPlan` (targets, buys, weights, reserves, rationale, trade note). Single
  Asset candidates get a full underwriting deep-dive from the engine.
- **Fundraising:** keep the built knowledgebase + guardrails; back answers/pitches
  with the engine (funder + market context); form intake (link/screenshots → answers).

---

## 6. Data model (Prisma)

- `ResearchReport` — kind (equity/fixed_income/deep_research/sector), subject,
  region?, profile, title, executiveSummary, bodyMarkdown, sections (Json), teaser,
  tweet, status, costUsd, createdAt.
- `Finding` — reportId, objective, claim, value?, sourceUrl, sourceTitle, sourceClass
  (the grounded evidence behind every citation).
- `AllocationPlan` — pool, poolType, asOf, investableCash, targets (Json), buys
  (Json), reserveTarget, rationale, groundingReportId?.
- Reuse: `FundingOpportunity` / `FundingApplication` / `Deck` (fundraising),
  `MarketObservation`, `Recommendation`, `CacheEntry`, RAG `Document`/`Chunk`.
- Retire the shallow `ResearchNote` path (or keep for lightweight scheduled briefs).

---

## 7. Cost routing (unchanged philosophy)
Bulk search/extraction/first-drafts → T1 GLM (text) / T0 local. Planning, synthesis,
critique, structured output, vision → frontier (Gemini/Grok, structured-capable).
Per-run budget cap (`MAX_RUN_BUDGET_CENTS`). All via OpenRouter.

---

## 8. Phased build plan

**Phase 1 — Source layer foundation.** `src/sources/` registry + connector interface
+ unified `search(query, classes)` / `fetch(url)` + rerank. Implement the top ~18
connectors (GDELT, Wikipedia/Wikidata, SEC EDGAR FTS + XBRL, FRED, World Bank, IMF,
BIS, Stooq, Yahoo, SearXNG/DuckDuckGo web, Google/Bing News RSS, arXiv, Semantic
Scholar, countryeconomy, World Government Bonds, DefiLlama). Unit-test the pure bits;
live-smoke each connector. *Acceptance:* `search("Geregu Power", …)` returns ranked
real results across classes; `fetch()` returns clean text.

**Phase 2 — Deep-research engine.** Planner → parallel objective workers → synthesizer
→ critic → teaser; `ResearchReport` + `Finding` schema; md/docx/blog export; `pnpm
research "<topic>"`. *Acceptance:* running it on "Geregu Power" yields a multi-section,
cited report comparable in structure/depth to the Valyu exemplar.

**Phase 3 — Research desks.** FI + Equity profiles + region config; scheduled
deep-dives (full report + teaser). *Acceptance:* `pnpm desk fixed-income NG` and `pnpm
equity AAPL` produce full reports, not notes.

**Phase 4 — Advisory / PM.** `PironClient` (live pools) + playbook-encoded PM →
`AllocationPlan` per pool, using the engine to underwrite candidates. *Acceptance:*
given live pool state, produces a defensible allocation with reserves/ALM/limits + a
trade note.

**Phase 5 — Fundraising.** Deepen the existing desk with engine-backed context + form
intake. (Mostly built.)

**Phase 6 — Console + API.** Rebuild the frontend around the 4 pillars: Research
library with a full-report reader, Deep Research input, Advisory/PM dashboard (live
pool data + allocation), Fundraising. API endpoints for reports/deep-research/advisory.

Source connectors expand toward 50+ across all phases.

---

## 9. What carries over from v1
Supabase Postgres + `directUrl`, server-only `pnpm serve`, OpenRouter 3-tier routing,
the **structured-output fix** (route generateObject to Gemini/Grok), the fabrication
guard, md/docx export, the Piron knowledgebase, and the Next.js console shell.

## 10. Open decisions for you
1. **Report length/format** — target depth per report (Valyu's was ~35k words; that's
   long + costly). Suggest a **standard ~2–4k-word report** with an option to go long.
2. **Scheduling** — which desks/regions run automatically vs on-demand only (to start).
3. **Substack/blog** — publish target format now (Markdown export is ready); wire an
   actual publish integration later or keep manual?
4. **Console rebuild** — rebuild now (Phase 6) or after the engine + advisory are proven?
