/** Shared country detection for the country-scoped connectors (rates, macro, …). */
export interface Country {
  iso: string; // ISO alpha-2
  name: string;
  keys: string[];
}

export const COUNTRIES: Country[] = [
  { iso: "US", name: "United States", keys: ["united states", "u.s.", "american treasury", "us treasury"] },
  { iso: "NG", name: "Nigeria", keys: ["nigeria", "nigerian"] },
  { iso: "ZA", name: "South Africa", keys: ["south africa", "south african"] },
  { iso: "EG", name: "Egypt", keys: ["egypt", "egyptian"] },
  { iso: "KE", name: "Kenya", keys: ["kenya", "kenyan"] },
  { iso: "GH", name: "Ghana", keys: ["ghana", "ghanaian"] },
  { iso: "CI", name: "Côte d'Ivoire", keys: ["cote d'ivoire", "côte d'ivoire", "ivory coast", "ivorian"] },
  { iso: "MA", name: "Morocco", keys: ["morocco", "moroccan"] },
  { iso: "BR", name: "Brazil", keys: ["brazil", "brazilian"] },
  { iso: "MX", name: "Mexico", keys: ["mexico", "mexican"] },
  { iso: "CO", name: "Colombia", keys: ["colombia", "colombian"] },
  { iso: "PE", name: "Peru", keys: ["peru", "peruvian"] },
  { iso: "CL", name: "Chile", keys: ["chile", "chilean"] },
  { iso: "DO", name: "Dominican Republic", keys: ["dominican republic", "dominican"] },
  { iso: "TR", name: "Türkiye", keys: ["turkiye", "türkiye", "turkey", "turkish"] },
  { iso: "PL", name: "Poland", keys: ["poland", "polish"] },
  { iso: "RO", name: "Romania", keys: ["romania", "romanian"] },
  { iso: "HU", name: "Hungary", keys: ["hungary", "hungarian"] },
  { iso: "IN", name: "India", keys: ["india", "indian"] },
  { iso: "ID", name: "Indonesia", keys: ["indonesia", "indonesian"] },
  { iso: "VN", name: "Vietnam", keys: ["vietnam", "vietnamese"] },
  { iso: "PH", name: "Philippines", keys: ["philippines", "philippine", "filipino"] },
  { iso: "SA", name: "Saudi Arabia", keys: ["saudi arabia", "saudi"] },
  { iso: "AE", name: "United Arab Emirates", keys: ["united arab emirates", "u.a.e", "uae", "emirati"] },
];

/** Longest-key match wins so "south africa" beats a stray "africa". */
export function detectCountry(query: string): { iso: string; name: string } | null {
  const q = query.toLowerCase();
  let best: { iso: string; name: string; len: number } | null = null;
  for (const c of COUNTRIES) {
    for (const k of c.keys) {
      if (q.includes(k) && (!best || k.length > best.len)) best = { iso: c.iso, name: c.name, len: k.length };
    }
  }
  return best ? { iso: best.iso, name: best.name } : null;
}
