import type { Browser } from "playwright";
import { logger } from "../core/logger";

/**
 * Headless-render helper for the "frontier" data that only appears after a page's
 * JavaScript runs (e.g. worldgovernmentbonds' live yield curves, central-bank
 * pages). Used ONLY by offline refresh jobs — never on the request hot path — and
 * fails soft (returns null) so a missing browser or a slow page degrades to the
 * other data sources instead of breaking a report.
 */
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

let browserP: Promise<Browser> | null = null;

async function getBrowser(): Promise<Browser> {
  if (!browserP) {
    const { chromium } = await import("playwright");
    browserP = chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  }
  return browserP;
}

/**
 * Load `url`, let its JS run, then run `extract` INSIDE the page (it must be a
 * self-contained function — no closures over Node scope) and return the result.
 */
export async function renderExtract<T>(
  url: string,
  extract: () => T,
  opts: { waitMs?: number; timeoutMs?: number } = {},
): Promise<T | null> {
  let page: Awaited<ReturnType<Browser["newPage"]>> | undefined;
  try {
    const browser = await getBrowser();
    page = await browser.newPage({ userAgent: UA });
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: opts.timeoutMs ?? 45_000 });
    await page.waitForTimeout(opts.waitMs ?? 3_000);
    return (await page.evaluate(extract)) as T;
  } catch (err) {
    logger.warn({ url, err: String(err) }, "frontier.render.fail");
    return null;
  } finally {
    await page?.close().catch(() => {});
  }
}

export async function closeBrowser(): Promise<void> {
  if (browserP) {
    const b = await browserP.catch(() => null);
    await b?.close().catch(() => {});
    browserP = null;
  }
}
