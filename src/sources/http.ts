/** Shared HTTP helpers for source connectors: JSON/text GET with UA + timeout,
 * and HTML → clean text for reading fetched pages. */

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36";

/** SEC requires a descriptive User-Agent ("Name email"). */
export const SEC_UA = process.env.SEC_USER_AGENT || "Bulaveur Capital research@bulaveur.example";

const DEFAULT_TIMEOUT_MS = 15_000;

export async function getJson<T>(url: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> {
  const res = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(init?.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    headers: { "user-agent": BROWSER_UA, accept: "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return (await res.json()) as T;
}

export async function getText(url: string, init?: RequestInit & { timeoutMs?: number }): Promise<string> {
  const res = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(init?.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    headers: { "user-agent": BROWSER_UA, ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return res.text();
}

/** Strip HTML to readable text. */
export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#\d+;/g, " ")
    .replace(/&[a-z]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Fetch a URL and return clean readable text (capped). The engine's read step. */
export async function fetchUrl(url: string, maxChars = 24_000): Promise<string> {
  const html = await getText(url, { timeoutMs: 20_000 });
  return htmlToText(html).slice(0, maxChars);
}

/** Minimum-interval guard for rate-limited hosts (e.g. GDELT: 1 req / 5s). */
export function rateLimiter(minIntervalMs: number) {
  let last = 0;
  return async () => {
    const wait = last + minIntervalMs - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
  };
}
