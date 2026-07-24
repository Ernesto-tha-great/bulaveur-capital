# Piron Finance — Traction & Technology

## What's live (be precise — it's testnet)
Deployed on **Arbitrum Sepolia** (chain ID 421614) with **all three products** working end-to-end:
- Connect wallet, claim test assets, deposit, receive a position, track its value.
- NAV history and onchain reconciliation.
- Coupon, maturity, withdrawal, and early-exit flows.
- One product screenshot + an Arbiscan link make good evidence in a deck.

**Framing:** say "deployed protocol contracts" while on testnet, not "production contracts." The rails are built; the next phase turns them into live capital. Do **not** show testnet APY ranges.

## Contract system (the execution layer — keep in the tech/appendix beat, not the story)
ERC-4626 vaults · segregated escrows · pool factories · role-based permissions · timelocked administration · NAV accounting · liquidity reserves · lifecycle logic for coupons, maturities, early exits, and rollovers. Onchain pools connect off-chain to regulated **SPVs** and qualified custodians.

## Backend / apps
- **Backend** (`pironBackend`): NestJS + Prisma/Postgres + ethers.js. Modules: pools, deposits, withdrawals (queue), positions, SPV (instruments/allocations/NAV), admin (pools/fees/treasury), yield-reserve, platform metrics. Wallet-gated mutations with tiers: `ADMIN`, `SPV_MANAGER`, `OPERATOR`.
- **App** (`pironFinanceApp`): investor-facing product — app.piron.finance.
- **Internal** (`pironFinanceInternal`): admin + SPV operator dashboards.
- Marketing piron.finance · docs piron.gitbook.io/piron-finance · blog piron.finance/blog.

## Roles in the protocol
- **Investors** — deposit capital, hold a position, receive yield.
- **SPVs** — execute the off-chain investment, hold real-world assets, report NAV.
- **Admin / Operators** — gate-controlled protocol permissions (pools, fees, reserves).

## The moat (operational, compounding)
Regulated market access, custody relationships, embedded fintech distribution, and proprietary performance data from a **cross-border book**. Every jurisdiction and distribution partner makes the network harder to reproduce. Bulaveur's EM fixed-income desks deepen this moat by sourcing and vetting the underlying instruments.
