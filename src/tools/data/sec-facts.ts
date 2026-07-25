import { getCik } from "./edgar";
import { logger } from "../../core/logger";

/**
 * SEC XBRL company facts — free, no key (needs SEC_USER_AGENT). Gives the equity
 * desk real structured fundamentals for US-listed names, so equity views trace to
 * filed numbers instead of vibes. Concept names vary by filer, so each metric
 * tries a list of fallback tags.
 */
const UA = process.env.SEC_USER_AGENT || "Bulaveur Capital research@bulaveur.example";

interface ConceptUnit {
  end: string;
  val: number;
  fp?: string;
  form?: string;
}

async function concept(cik: string, tag: string): Promise<{ units: ConceptUnit[]; entity?: string }> {
  const res = await fetch(`https://data.sec.gov/api/xbrl/companyconcept/CIK${cik}/us-gaap/${tag}.json`, {
    headers: { "User-Agent": UA },
  });
  if (!res.ok) return { units: [] };
  const json = (await res.json()) as { entityName?: string; units?: { USD?: ConceptUnit[] } };
  return { units: json.units?.USD ?? [], entity: json.entityName };
}

async function latestAnnual(cik: string, tags: string[]): Promise<{ val: number; end: string; entity?: string } | null> {
  for (const tag of tags) {
    const { units, entity } = await concept(cik, tag);
    const annual = units
      .filter((u) => u.form === "10-K" && u.fp === "FY")
      .sort((a, b) => b.end.localeCompare(a.end))[0];
    if (annual) return { val: annual.val, end: annual.end, entity };
  }
  return null;
}

const CONCEPTS: { label: string; tags: string[] }[] = [
  { label: "Revenue", tags: ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet"] },
  { label: "Net income", tags: ["NetIncomeLoss"] },
  { label: "Total assets", tags: ["Assets"] },
  { label: "Total liabilities", tags: ["Liabilities"] },
  { label: "Stockholders equity", tags: ["StockholdersEquity"] },
  { label: "Cash & equivalents", tags: ["CashAndCashEquivalentsAtCarryingValue"] },
  { label: "Long-term debt", tags: ["LongTermDebtNoncurrent", "LongTermDebt"] },
];

export interface Fundamental {
  label: string;
  val: number;
  end: string;
}

export interface EquityFacts {
  cik: string;
  entity: string;
  fundamentals: Fundamental[];
}

export async function getEquityFundamentals(ticker: string): Promise<EquityFacts | null> {
  const cik = await getCik(ticker);
  if (!cik) {
    logger.warn({ ticker }, "sec-facts.cik.notfound");
    return null;
  }
  const fundamentals: Fundamental[] = [];
  let entity = ticker.toUpperCase();
  for (const c of CONCEPTS) {
    const latest = await latestAnnual(cik, c.tags);
    if (latest) {
      fundamentals.push({ label: c.label, val: latest.val, end: latest.end });
      if (latest.entity) entity = latest.entity;
    }
  }
  return { cik, entity, fundamentals };
}

export function formatFundamentals(f: Fundamental[]): string {
  if (f.length === 0) return "No SEC fundamentals available.";
  return f
    .map((x) => {
      const bn = x.val / 1e9;
      const v = Math.abs(bn) >= 1 ? `$${bn.toFixed(1)}bn` : `$${(x.val / 1e6).toFixed(0)}m`;
      return `${x.label}: ${v} (FY ${x.end.slice(0, 4)}, SEC)`;
    })
    .join("\n");
}
