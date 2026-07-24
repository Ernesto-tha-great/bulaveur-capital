# Piron Finance — Products

Piron offers **three products because investors use capital differently.** Investors think in questions — *Do I know exactly what I'm funding? Do I want managed exposure without picking assets? Am I prepared to lock capital for a defined period?* — and each product answers one.

> **Naming note (map all three, use the consumer name in copy):**
> | Technical / backend | Product (deck) | Blog cosmetic | Enum |
> |---------------------|----------------|---------------|------|
> | Single Asset | **Term Deals** | Term Pools | `SINGLE_ASSET` |
> | Stable Yield | **Flexible Yield** | Managed Yield | `STABLE_YIELD` |
> | Locked | **Fixed Yield** | Fixed Vaults | `LOCKED` |

## Term Deals (Single Asset)
Exposure to **one disclosed instrument** — a specific T-Bill, bond, or financing opportunity — with a funding period and maturity profile. Return comes from a discount paid at maturity or, when applicable, scheduled coupons before principal returns. The investor can evaluate the asset, timeline, and terms up front. Fixed income in its most legible form: *know the asset, know the term, know what has to happen for capital to return.*
Lifecycle: `FUNDING → FILLED → INVESTED → MATURED → WITHDRAWN`.

## Flexible Yield (Stable Yield)
A **managed short-duration portfolio** — a revolving treasury pool with continuous deposits and **NAV-based** pricing. The SPV allocates capital across instruments; NAV updates as yield accrues. Withdrawals are served from available reserves or a FIFO queue. This is closer to a managed fixed-income sleeve: liquidity is managed, reserves monitored, NAV treated seriously — it does not pretend real-world credit is instantly liquid.

## Fixed Yield (Locked)
**Fixed-duration commitments** — tiered deposits with a defined lock period (e.g. 30 / 90 / 180 days). The investor sees the fixed rate and payout **before** depositing and chooses interest upfront or at maturity. Early exit, where available, is handled through a **disclosed penalty**. Duration is part of the bargain, made explicit rather than hidden.

## Ring-fenced structure
Capital is protected by **per-pool legal isolation**: each pool connects to a regulated SPV and qualified custody holding the underlying instruments, so a problem in one pool doesn't reach another. Full transparency — see the borrower, the terms, and the payment schedule before committing. No bank account, no minimums.
