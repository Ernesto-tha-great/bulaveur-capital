/**
 * The research desks' coverage universe. The Equity desk does per-name deep-dives;
 * the Fixed-Income desk does per-region sovereign / money-market deep-dives. Both
 * run the deep-research engine. The autonomous sweeps cover this whole universe on
 * a schedule; editing these lists changes what Bulaveur covers on its own.
 *
 * Fixed-income subjects lean deliberately toward short-duration instruments
 * (T-bills, money-market, short sovereign/credit) because those reports are what
 * the portfolio manager consumes to build Piron's pools.
 */
export interface EquityName {
  name: string;
  ticker?: string;
  region: string;
}

export interface FiRegion {
  name: string;
  /** The subject phrase handed to the fixed-income deep-dive. */
  subject: string;
  region: string;
  bloc: "Africa" | "LatAm" | "EM Europe" | "Asia" | "MENA" | "DM";
}

const fi = (name: string, region: string, bloc: FiRegion["bloc"]): FiRegion => ({
  name,
  region,
  bloc,
  subject: `${name} sovereign & money markets: Treasury-bill and short bond yields, policy rate, inflation, FX, and short-term credit outlook`,
});

export const FI_REGIONS: FiRegion[] = [
  // Africa
  fi("Nigeria", "NG", "Africa"),
  fi("Egypt", "EG", "Africa"),
  fi("Kenya", "KE", "Africa"),
  fi("Ghana", "GH", "Africa"),
  fi("South Africa", "ZA", "Africa"),
  fi("Côte d'Ivoire", "CI", "Africa"),
  // LatAm
  fi("Brazil", "BR", "LatAm"),
  fi("Mexico", "MX", "LatAm"),
  fi("Colombia", "CO", "LatAm"),
  fi("Peru", "PE", "LatAm"),
  fi("Dominican Republic", "DO", "LatAm"),
  // EM Europe
  fi("Türkiye", "TR", "EM Europe"),
  fi("Poland", "PL", "EM Europe"),
  fi("Romania", "RO", "EM Europe"),
  fi("Hungary", "HU", "EM Europe"),
  // Asia
  fi("India", "IN", "Asia"),
  fi("Indonesia", "ID", "Asia"),
  fi("Vietnam", "VN", "Asia"),
  fi("Philippines", "PH", "Asia"),
  // MENA
  fi("Saudi Arabia", "SA", "MENA"),
  fi("United Arab Emirates", "AE", "MENA"),
  fi("Morocco", "MA", "MENA"),
  // DM anchor (rates benchmark for pricing EM spreads)
  fi("United States", "US", "DM"),
];

export const EQUITY_WATCHLIST: EquityName[] = [
  // US mega-cap (liquidity + read-through)
  { name: "Apple Inc.", ticker: "AAPL", region: "US" },
  { name: "NVIDIA Corporation", ticker: "NVDA", region: "US" },
  { name: "Microsoft Corporation", ticker: "MSFT", region: "US" },
  // Nigeria
  { name: "Geregu Power Plc", ticker: "GEREGU", region: "NG" },
  { name: "Dangote Cement Plc", ticker: "DANGCEM", region: "NG" },
  { name: "MTN Nigeria Communications Plc", ticker: "MTNN", region: "NG" },
  // South Africa
  { name: "MTN Group", ticker: "MTN", region: "ZA" },
  { name: "Naspers Limited", ticker: "NPN", region: "ZA" },
  // Brazil
  { name: "Vale S.A.", ticker: "VALE", region: "BR" },
  { name: "Petróleo Brasileiro S.A. (Petrobras)", ticker: "PBR", region: "BR" },
  { name: "Nu Holdings", ticker: "NU", region: "BR" },
  // India
  { name: "Infosys Limited", ticker: "INFY", region: "IN" },
  { name: "HDFC Bank Limited", ticker: "HDB", region: "IN" },
  // Mexico
  { name: "América Móvil", ticker: "AMX", region: "MX" },
  // Egypt
  { name: "Commercial International Bank", ticker: "COMI", region: "EG" },
  // Kenya
  { name: "Safaricom Plc", ticker: "SCOM", region: "KE" },
];

/** Coverage blocs, for surfacing the universe in the console. */
export const FI_BLOCS = ["Africa", "LatAm", "EM Europe", "Asia", "MENA", "DM"] as const;

/**
 * Regional alpha reports — one report per region that sweeps every country and
 * instrument in it and ranks the best trades ("what do I buy in Asia?"). These are
 * the FI desk's headline deliverable, built on the per-country sovereign-rate data.
 */
export interface FiRegionReport {
  name: string;
  countries: string[];
  subject: string;
}

const region = (name: string, countries: string[]): FiRegionReport => ({
  name,
  countries,
  subject:
    `${name} fixed-income relative value: rank the sovereign & money-market instruments — Treasury bills, government bonds, ` +
    `sukuk and short corporate/commercial paper — across ${countries.join(", ")}, and identify the best trades (which country, ` +
    `which instrument, which tenor) for a short-duration EM fixed-income book. Find the alpha.`,
});

export const FI_REGION_REPORTS: FiRegionReport[] = [
  region("Africa", ["Nigeria", "Egypt", "Kenya", "Ghana", "South Africa", "Côte d'Ivoire", "Morocco"]),
  region("Latin America", ["Brazil", "Mexico", "Colombia", "Peru", "Chile", "Dominican Republic"]),
  region("Emerging Asia", ["India", "Indonesia", "Vietnam", "Philippines"]),
  region("EM Europe", ["Türkiye", "Poland", "Romania", "Hungary"]),
  region("MENA / GCC", ["Saudi Arabia", "United Arab Emirates", "Egypt", "Morocco"]),
];
