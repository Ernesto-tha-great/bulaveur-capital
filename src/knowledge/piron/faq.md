# Piron Finance — Investor / Diligence FAQ

**Where does the yield actually come from?**
Real-world fixed income: short-duration T-Bills, trade-finance receivables, commercial paper, and bonds. An SPV holds the instrument; the return is a discount at maturity, a coupon, or a managed portfolio's accrual — not an emissions or token-incentive scheme.

**What does the investor own?**
An onchain position in a specific pool. The pool connects to a regulated SPV and qualified custody that holds the underlying instrument. Per-pool legal isolation ring-fences each pool.

**Is it liquid?**
Depends on the product, honestly. Term Deals return at maturity. Flexible Yield serves withdrawals from reserves or a FIFO queue (managed, not instant). Fixed Yield is locked for the chosen term with a disclosed early-exit penalty. Piron does not pretend real-world credit is instantly liquid.

**What are the risks?**
Credit, issuer, duration, liquidity, operational, jurisdictional, and smart-contract risk. Tokenization doesn't remove them; Piron's job is to make the structure inspectable so investors can ask better questions.

**Is this a bank / custodian?**
No — it's a protocol layer, not a bank or custodian. Returns carry risk. Custody and regulated structure sit in the SPV layer.

**What chain / status?**
Deployed on Arbitrum Sepolia (testnet), all three products working. Mainnet (Arbitrum One) launch follows audit — part of the raise.

**How is this different from tokenized Treasuries (e.g. Ondo, OpenEden)?**
Those proved investors will hold fixed income onchain, but concentrate on US Treasuries. Piron expands the investable surface to cross-border, multi-instrument real-world fixed income, with regulated access and embedded fintech distribution as the moat.

**How does it make money?**
Management fees on AUM, a performance spread between sourcing and distribution, and later origination + embedded-API fees.

**Who's behind it?**
Ernest Nnamdi (ex-SEC; product at Morph & Celo) and Hannah Obasi (EM fixed income / private credit, CardinalStone). See `team.md`.
