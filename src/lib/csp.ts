// Content-Security-Policy van de site (puur, zodat next.config.ts hem bij de build
// kan maken en hij te testen is). Staat voorlopig in "report-only": de browser meldt
// overtredingen in de console en aan /api/csp-rapport (→ Beheer → Fouten), maar
// blokkeert niets. Zie docs/csp.md.
//
// Bewust zonder nonces: die vragen om dynamische rendering van elke pagina (zie de
// Next-documentatie over CSP). Next.js zet zelf inline scripts in de HTML, dus
// script-src heeft 'unsafe-inline' nodig; in ontwikkeling ook 'unsafe-eval'.

/** Hosts van het Supabase-project (https voor API en opslag, wss voor realtime). */
export function supabaseBronnen(supabaseUrl: string | null | undefined): { https: string[]; wss: string[] } {
  if (!supabaseUrl) return { https: [], wss: [] };
  try {
    const u = new URL(supabaseUrl);
    if (u.protocol !== "https:" && u.protocol !== "http:") return { https: [], wss: [] };
    return { https: [u.origin], wss: [`${u.protocol === "https:" ? "wss" : "ws"}://${u.host}`] };
  } catch {
    return { https: [], wss: [] };
  }
}

/** Mollie: afrekenen gaat via een redirect (ook na het versturen van een formulier). */
const MOLLIE = ["https://www.mollie.com", "https://*.mollie.com"];
/**
 * Vercel Web Analytics en Speed Insights laden op Vercel vanaf het eigen domein
 * (/_vercel/…); lokaal en in sommige previews vanaf va.vercel-scripts.com. De
 * Vercel-werkbalk op previews komt van vercel.live.
 */
const VERCEL_SCRIPTS = ["https://va.vercel-scripts.com", "https://vercel.live"];
const VERCEL_VERBINDINGEN = ["https://vitals.vercel-insights.com", "https://vercel.live"];
/**
 * Google Fonts: alleen in de mailsjablonen (src/lib/mail-opmaak.ts). Die worden in
 * het beheer als voorbeeld in een iframe met srcdoc getoond, en een srcdoc-iframe
 * erft de CSP van de pagina.
 */
const GOOGLE_FONTS_CSS = "https://fonts.googleapis.com";
const GOOGLE_FONTS = "https://fonts.gstatic.com";

export interface CspOpties {
  supabaseUrl?: string | null;
  dev?: boolean;
  /**
   * Overtredingen melden aan een eigen endpoint: `pad` voor report-uri (Firefox) en
   * `groep` voor report-to (naam uit de header Reporting-Endpoints; Chrome, Edge,
   * Safari). Browsers die report-to kennen negeren report-uri. Zie /api/csp-rapport.
   */
  rapport?: { pad: string; groep: string } | null;
}

/** De header Reporting-Endpoints bij de CSP (`groep="pad"`); relatieve paden mogen. */
export function rapportEindpunten(rapport: { pad: string; groep: string }): string {
  return `${rapport.groep}="${rapport.pad}"`;
}

/** De richtlijnen als lijst [naam, bronnen…]. */
export function cspRichtlijnen(o: CspOpties): [string, ...string[]][] {
  const supa = supabaseBronnen(o.supabaseUrl);
  const rapport: [string, ...string[]][] = o.rapport
    ? [
        ["report-uri", o.rapport.pad],
        ["report-to", o.rapport.groep],
      ]
    : [];
  return [
    ["default-src", "'self'"],
    ["script-src", "'self'", "'unsafe-inline'", ...(o.dev ? ["'unsafe-eval'"] : []), ...VERCEL_SCRIPTS],
    // Tailwind/Next zetten inline stijlen (style-attributen, next/font).
    ["style-src", "'self'", "'unsafe-inline'", GOOGLE_FONTS_CSS],
    // Afbeeldingen: eigen opslag (next/image en ondertekende links), plus afbeeldingen
    // van andere sites in teksten en blogberichten (gewone <img>, zie Afbeelding.tsx),
    // en blob:/data: voor voorbeelden bij uploaden.
    ["img-src", "'self'", "data:", "blob:", "https:"],
    ["font-src", "'self'", "data:", GOOGLE_FONTS],
    // fetch/XHR: Supabase (auth, API, uploads naar de opslag, realtime) en Vercel.
    ["connect-src", "'self'", ...supa.https, ...supa.wss, ...VERCEL_VERBINDINGEN, ...(o.dev ? ["ws:"] : [])],
    ["media-src", "'self'", "blob:", ...supa.https],
    // Eigen iframes (PDF-voorbeelden in het beheer, eventueel PDF's uit de opslag).
    ["frame-src", "'self'", "blob:", ...supa.https, "https://vercel.live"],
    ["worker-src", "'self'", "blob:"],
    ["manifest-src", "'self'"],
    ["object-src", "'none'"],
    ["base-uri", "'self'"],
    ["form-action", "'self'", ...MOLLIE],
    ["frame-ancestors", "'self'"],
    ...rapport,
  ];
}

/** De CSP als headerwaarde ("a b; c d"). */
export function cspWaarde(o: CspOpties): string {
  return cspRichtlijnen(o)
    .map((r) => r.join(" "))
    .join("; ");
}
