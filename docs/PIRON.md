# Piron Finance — context for Bulaveur

Bulaveur Capital is **Piron Finance's in-house AI hedge fund** — its research desk,
its capital-markets arm, and (right now) its fundraising team. This is the human
summary; the machine-readable knowledgebase the agents ground on lives in
[`src/knowledge/piron/`](../src/knowledge/piron/) and is RAG-ingested with
`pnpm ingest:piron`.

## What Piron is
**The global fixed-income protocol for stablecoins.** Deposit stablecoins, earn
yield from real-world fixed income — T-Bills, trade finance, commercial paper,
bonds — with terms you can inspect. Capital enters/exits in stablecoins; onchain
contracts handle ownership, pool accounting, and lifecycle; regulated SPVs +
qualified custody hold the underlying instruments.

**Thesis — "yield has a distribution problem":** the asset is only one side of the
market; distribution is the other. The yield exists; the *access* doesn't. Piron
is the onchain access layer for real-world fixed income.

**Three products:** Term Deals (one disclosed instrument), Flexible Yield (managed
short-duration, NAV-based), Fixed Yield (locked terms, disclosed early-exit).

**Status:** deployed on Arbitrum Sepolia (testnet), all three products working.
**Raise:** $750K pre-seed → audit + Arbitrum One mainnet, regulated SPV/custody,
first live pools, fintech distribution pilots. **Team:** Ernest Nnamdi (ex-SEC;
Morph, Celo) + Hannah Obasi (EM fixed income / private credit, CardinalStone).

Links: [piron.finance](https://piron.finance) · [app](https://app.piron.finance) ·
[blog](https://piron.finance/blog) · [docs](https://piron.gitbook.io/piron-finance).
Repos: `pironBackend`, `pironFinanceApp`, `pironFinanceInternal`.

## How Bulaveur serves Piron
1. **Fundraising (now):** find grants/investment opportunities, tailor applications
   to each funder, write jargon-free copy and decks, produce video when it earns it
   — all grounded in the knowledgebase and policed by the messaging guardrails, then
   human-approved before submit. The reusable process is
   [`fundraising-playbook.md`](../src/knowledge/piron/fundraising-playbook.md).
2. **Research (built):** the EM fixed-income desks research the exact instruments
   Piron's pools invest in (T-bills, trade finance, commercial paper, sovereigns) —
   sourcing and vetting real-world yield.
3. **Advisory (next):** reserves, allocation, and treasury guidance — acting as
   Piron's financial institution.

## The rule that matters most
**Storytelling sells a startup — not jargon.** Lead with the person and the
problem; keep "ERC-4626 vaults" in the appendix. See
[`messaging-guardrails.md`](../src/knowledge/piron/messaging-guardrails.md).
