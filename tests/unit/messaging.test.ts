import { describe, it, expect } from "vitest";
import { checkMessaging } from "../../src/fundraising/messaging";

describe("fundraising messaging guardrail", () => {
  it("hard-fails on hype words", () => {
    const r = checkMessaging("A revolutionary, risk-free way to unlock guaranteed returns.");
    expect(r.ok).toBe(false);
    expect(r.hype).toEqual(expect.arrayContaining(["revolutionary", "risk-free", "unlock", "guaranteed"]));
  });

  it("flags jargon to translate (soft warning, not a hard fail)", () => {
    const r = checkMessaging("Our ERC-4626 vaults maximize TVL for RWA yield.");
    expect(r.jargon).toEqual(expect.arrayContaining(["erc-4626", "tvl", "rwa"]));
  });

  it("passes clean, human copy", () => {
    const r = checkMessaging("Deposit stablecoins and earn yield from real bills, with terms you can see.");
    expect(r.ok).toBe(true);
    expect(r.hype).toHaveLength(0);
  });
});
