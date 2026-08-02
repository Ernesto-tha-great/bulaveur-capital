import type { Source } from "../types";
import { getJson } from "../http";
import { logger } from "../../core/logger";

// ── Yahoo Finance (unofficial) — treat query's first token as a ticker ──
interface YChart {
  chart?: { result?: { meta?: { regularMarketPrice?: number; currency?: string; symbol?: string; chartPreviousClose?: number } }[] };
}
export const yahoo: Source = {
  id: "yahoo",
  name: "Yahoo Finance",
  classes: ["markets", "fundamentals"],
  async search(query, _opts) {
    const ticker = (query.trim().split(/\s+/)[0] ?? "").toUpperCase();
    if (!ticker) return [];
    try {
      const j = await getJson<YChart>(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}`);
      const m = j.chart?.result?.[0]?.meta;
      if (!m?.regularMarketPrice) return [];
      const chg =
        m.chartPreviousClose ? ((m.regularMarketPrice - m.chartPreviousClose) / m.chartPreviousClose) * 100 : undefined;
      return [
        {
          title: `${m.symbol ?? ticker} — last price`,
          url: `https://finance.yahoo.com/quote/${ticker}`,
          snippet: `${m.symbol ?? ticker}: ${m.regularMarketPrice} ${m.currency ?? ""}${chg !== undefined ? ` (${chg.toFixed(2)}%)` : ""}`,
          source: "yahoo",
          sourceClass: "markets" as const,
        },
      ];
    } catch (e) {
      logger.debug({ err: String(e) }, "yahoo.search.fail");
      return [];
    }
  },
};

// ── FX via Frankfurter (ECB reference rates, free) ────────────────────
export const fx: Source = {
  id: "fx",
  name: "FX (ECB via Frankfurter)",
  classes: ["macro", "markets"],
  async search(query, _opts) {
    const base = query.toUpperCase().match(/\b([A-Z]{3})\b/)?.[1] ?? "USD";
    try {
      const j = await getJson<{ rates?: Record<string, number>; date?: string }>(
        `https://api.frankfurter.app/latest?from=${base}`,
      );
      if (!j.rates) return [];
      const majors = ["USD", "EUR", "GBP", "JPY", "ZAR", "BRL", "MXN", "INR"].filter(
        (c) => c !== base && j.rates?.[c] !== undefined,
      );
      const snip = majors.map((c) => `${base}/${c} ${j.rates?.[c]}`).join(", ");
      return [
        {
          title: `FX reference rates (${base})`,
          url: "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html",
          snippet: `${snip} (${j.date}, ECB)`,
          source: "fx",
          sourceClass: "macro" as const,
        },
      ];
    } catch (e) {
      logger.debug({ err: String(e) }, "fx.search.fail");
      return [];
    }
  },
};

// ── CoinGecko (crypto — relevant to stablecoins / Piron RWA context) ──
export const coingecko: Source = {
  id: "coingecko",
  name: "CoinGecko",
  classes: ["markets"],
  async search(query, _opts) {
    try {
      const s = await getJson<{ coins?: { id: string; name: string; symbol: string }[] }>(
        `https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(query)}`,
      );
      const coin = s.coins?.[0];
      if (!coin) return [];
      const p = await getJson<Record<string, { usd?: number; usd_24h_change?: number }>>(
        `https://api.coingecko.com/api/v3/simple/price?ids=${coin.id}&vs_currencies=usd&include_24hr_change=true`,
      );
      const d = p[coin.id];
      return [
        {
          title: `${coin.name} (${coin.symbol.toUpperCase()}) — price`,
          url: `https://www.coingecko.com/en/coins/${coin.id}`,
          snippet: d?.usd !== undefined ? `$${d.usd}${d.usd_24h_change !== undefined ? ` (${d.usd_24h_change.toFixed(2)}% 24h)` : ""}` : undefined,
          source: "coingecko",
          sourceClass: "markets" as const,
        },
      ];
    } catch (e) {
      logger.debug({ err: String(e) }, "coingecko.search.fail");
      return [];
    }
  },
};

// ── FDIC BankFind — US bank financials ────────────────────────────────
interface FdicRow { data?: { NAME?: string; CITY?: string; STALP?: string; ASSET?: number } }
export const fdic: Source = {
  id: "fdic",
  name: "FDIC BankFind",
  classes: ["fundamentals"],
  async search(query, opts) {
    try {
      const j = await getJson<{ data?: FdicRow[] }>(
        `https://banks.data.fdic.gov/api/institutions?search=NAME:${encodeURIComponent(query)}&fields=NAME,CITY,STALP,ASSET&limit=${opts?.limit ?? 5}&format=json`,
      );
      return (j.data ?? [])
        .map((row) => row.data)
        .filter((d): d is NonNullable<FdicRow["data"]> => Boolean(d?.NAME))
        .map((d) => ({
          title: `${d.NAME} — FDIC-insured bank`,
          url: "https://banks.data.fdic.gov/bankfind-suite/bankfind",
          snippet: `${d.CITY ?? ""}, ${d.STALP ?? ""} · total assets $${d.ASSET ?? "?"}k`,
          source: "fdic",
          sourceClass: "fundamentals" as const,
        }));
    } catch (e) {
      logger.debug({ err: String(e) }, "fdic.search.fail");
      return [];
    }
  },
};
