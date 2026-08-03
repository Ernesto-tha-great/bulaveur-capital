import { getText, getJson } from "../sources/http";
import type { Finding } from "./worker";

/**
 * Source real images for a report. Most come from the articles the research already
 * read (their og:image — for "Geregu Power" that's the plant/company photo), plus a
 * Wikipedia lead image for well-known subjects. Only real, resolvable URLs are kept;
 * the reader hides any that fail to load. No fabricated or AI images.
 */
export interface ReportImage {
  url: string;
  caption: string;
  credit: string;
}

function domain(u: string): string {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function absolutize(src: string, base: string): string | null {
  try {
    return new URL(src, base).toString();
  } catch {
    return null;
  }
}

const BAD =
  /(logo|sprite|icon|avatar|placeholder|blank|1x1|pixel|favicon|default[-_]?og|share[-_]?image\.png$|googleusercontent|gstatic|google\.com\/|s\.yimg\.com\/rz)/i;

// Aggregators/data pages whose og:image is a generic house image, not the subject.
const SKIP_HOST = /wikipedia\.org|db\.nomics|worldgovernmentbonds|sec\.gov|gleif|news\.google\.|google\.com|bing\.com|search\./i;

/** Pull og:image / twitter:image from a page's raw HTML. */
async function ogImage(pageUrl: string): Promise<ReportImage | null> {
  try {
    const html = await getText(pageUrl, { timeoutMs: 12_000 });
    const meta =
      html.match(/<meta[^>]+property=["']og:image(?::url)?["'][^>]+content=["']([^"']+)["']/i) ??
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ??
      html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
    const raw = meta?.[1];
    if (!raw || BAD.test(raw)) return null;
    const url = absolutize(raw, pageUrl);
    if (!url || !/^https?:\/\//.test(url)) return null;
    const title = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] ?? "";
    return { url, caption: title.slice(0, 120), credit: domain(pageUrl) };
  } catch {
    return null;
  }
}

interface WikiPages {
  query?: { pages?: Record<string, { title?: string; original?: { source?: string }; thumbnail?: { source?: string } }> };
}
// Heroes may legitimately be a company logo, so only reject true junk here.
const HERO_BAD = /(favicon|1x1|pixel|placeholder|blank)/i;

/** Wikipedia/Wikimedia lead image via search — real heroes for known subjects. */
async function wikiImage(subject: string): Promise<ReportImage | null> {
  try {
    const d = await getJson<WikiPages>(
      `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(subject)}` +
        `&gsrlimit=1&prop=pageimages&piprop=original|thumbnail&pithumbsize=800&format=json&origin=*`,
      { timeoutMs: 10_000 },
    );
    const page = Object.values(d.query?.pages ?? {})[0];
    const src = page?.original?.source ?? page?.thumbnail?.source;
    if (!src || HERO_BAD.test(src)) return null;
    return { url: src, caption: page?.title ?? subject, credit: "Wikimedia Commons" };
  } catch {
    return null;
  }
}

export async function sourceImages(subject: string, findings: Finding[], max = 4): Promise<ReportImage[]> {
  // Candidate source pages: the most relevant readable findings (news/reference).
  const urls: string[] = [];
  const seenHost = new Set<string>();
  for (const f of findings) {
    const host = domain(f.sourceUrl);
    if (!host || seenHost.has(host) || SKIP_HOST.test(host)) continue; // one per host; skip aggregators/data pages
    seenHost.add(host);
    urls.push(f.sourceUrl);
    if (urls.length >= 8) break;
  }

  const [wiki, ...ogs] = await Promise.all([wikiImage(subject), ...urls.map(ogImage)]);
  const out: ReportImage[] = [];
  const seenUrl = new Set<string>();
  for (const img of [wiki, ...ogs]) {
    if (!img || seenUrl.has(img.url)) continue;
    seenUrl.add(img.url);
    out.push(img);
    if (out.length >= max) break;
  }
  return out;
}
