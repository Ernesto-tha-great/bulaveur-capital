/**
 * The research desks' coverage universe. The Equity desk does per-name deep-dives;
 * the Fixed-Income desk does per-region sovereign/credit deep-dives. Both run the
 * deep-research engine — edit these lists to change coverage.
 */
export interface EquityName {
  name: string;
  ticker?: string;
  region?: string;
}

export const EQUITY_WATCHLIST: EquityName[] = [
  { name: "Apple Inc.", ticker: "AAPL", region: "US" },
  { name: "NVIDIA Corporation", ticker: "NVDA", region: "US" },
  { name: "Geregu Power Plc", ticker: "GEREGU", region: "NG" },
  { name: "MTN Group", ticker: "MTN", region: "ZA" },
  { name: "Vale S.A.", ticker: "VALE", region: "BR" },
];

export interface FiRegion {
  name: string;
  /** The subject phrase handed to the fixed-income deep-dive. */
  subject: string;
  region: string;
}

export const FI_REGIONS: FiRegion[] = [
  { name: "Nigeria", subject: "Nigeria sovereign debt, macro, rates, FX and credit outlook", region: "NG" },
  { name: "Brazil", subject: "Brazil sovereign debt, macro, rates, FX and credit outlook", region: "BR" },
  { name: "Mexico", subject: "Mexico sovereign debt, macro, rates, FX and credit outlook", region: "MX" },
  { name: "South Africa", subject: "South Africa sovereign debt, macro, rates, FX and credit outlook", region: "ZA" },
  { name: "Türkiye", subject: "Türkiye sovereign debt, macro, rates, FX and credit outlook", region: "TR" },
];
