// CSP-overtredingen: pure regels voor het endpoint /api/csp-rapport (zie docs/csp.md).
// Browsers sturen twee formaten:
// - "report-uri" (oud, o.a. Firefox): Content-Type application/csp-report, body
//   { "csp-report": { "document-uri", "violated-directive", "blocked-uri", … } };
// - "report-to" (Reporting API, Chrome/Edge/Safari): Content-Type application/reports+json,
//   body [ { "type": "csp-violation", "url", "body": { "documentURL", "effectiveDirective", … } } ].
// We maken van elke melding een vaste, korte zin ("script-src blokkeert https://x.nl"),
// zodat herhalingen op één rij in de foutlog terechtkomen. Paden en querystrings van
// het geblokkeerde adres laten we weg (privacy, en minder verschillende rijen).

/** Pad van het endpoint; staat ook in de CSP (report-uri) en in Reporting-Endpoints. */
export const CSP_RAPPORT_PAD = "/api/csp-rapport";
/** Naam van het endpoint in Reporting-Endpoints en in de richtlijn report-to. */
export const CSP_RAPPORT_GROEP = "csp";
/** Grootste body die we lezen (een batch van de Reporting API kan meerdere meldingen bevatten). */
export const MAX_CSP_BYTES = 64 * 1024;
/** Hooguit zoveel (verschillende) meldingen per verzoek verwerken. */
export const MAX_CSP_PER_VERZOEK = 10;

const CONTENT_TYPES = ["application/csp-report", "application/reports+json", "application/json"];

/** Of het Content-Type een CSP-rapport kan zijn (parameters als "; charset=utf-8" tellen niet mee). */
export function isCspContentType(waarde: string | null | undefined): boolean {
  const type = (waarde ?? "").split(";")[0].trim().toLowerCase();
  return CONTENT_TYPES.includes(type);
}

export interface CspMelding {
  /** De richtlijn die zou blokkeren, bijv. "script-src-elem". */
  richtlijn: string;
  /** Wat er geblokkeerd werd: een origin ("https://x.nl") of trefwoord ("inline", "eval", "data"). */
  geblokkeerd: string;
  /** Pad van de pagina (zonder querystring), of null. */
  pagina: string | null;
  /** Origin + pad van het script dat de overtreding veroorzaakte (zonder querystring), of null. */
  bronbestand: string | null;
  /** "report" (report-only) of "enforce". */
  modus: "report" | "enforce";
}

const RICHTLIJN = /^[a-z][a-z-]{1,40}$/;
const EXTENSIE = /^(chrome|moz|safari(-web)?|ms-browser|edge)-extension:/i;
/** Schema's die geen echt adres van buiten zijn (o.a. van extensies en de browser zelf). */
const RUIS_SCHEMA =
  /^(chrome|chrome-search|edge|about|view-source|resource|webkit-masked-url|android-webview-video-poster):/i;

function tekst(w: unknown, max = 2000): string | null {
  return typeof w === "string" && w.trim() ? w.trim().slice(0, max) : null;
}

/**
 * Het geblokkeerde adres teruggebracht tot iets vasts: een origin voor http(s)/ws(s),
 * anders het schema of trefwoord ("inline", "eval", "data", "blob"). null als het
 * niets bruikbaars is.
 */
export function vereenvoudigGeblokkeerd(waarde: string | null): string | null {
  if (!waarde) return null;
  const w = waarde.trim();
  if (!w) return null;
  // Trefwoorden van de Reporting API ("inline", "eval", "wasm-eval", "trusted-types-policy", …).
  if (/^[a-z][a-z-]{1,30}$/i.test(w)) return w.toLowerCase();
  if (/^(https?|wss?):\/\//i.test(w)) {
    try {
      return new URL(w).origin;
    } catch {
      return null;
    }
  }
  const schema = /^([a-z][a-z0-9+.-]{0,30}):/i.exec(w);
  return schema ? schema[1].toLowerCase() : null;
}

/** Het pad van een URL (zonder query en hash), alleen als de host de eigen host is. */
function eigenPad(url: string | null, eigenHost: string | null): { pad: string | null; vreemd: boolean } {
  if (!url) return { pad: null, vreemd: false };
  try {
    const u = new URL(url);
    if (eigenHost && u.host.toLowerCase() !== eigenHost.toLowerCase()) return { pad: null, vreemd: true };
    return { pad: u.pathname.slice(0, 300), vreemd: false };
  } catch {
    return { pad: null, vreemd: false };
  }
}

/** Origin + pad van een bronbestand, of het schema/trefwoord. */
function vereenvoudigBron(url: string | null): string | null {
  if (!url) return null;
  if (/^(https?):\/\//i.test(url)) {
    try {
      const u = new URL(url);
      return `${u.origin}${u.pathname}`.slice(0, 300);
    } catch {
      return null;
    }
  }
  return vereenvoudigGeblokkeerd(url);
}

interface RuweMelding {
  document: string | null;
  richtlijn: string | null;
  geblokkeerd: string | null;
  bronbestand: string | null;
  modus: string | null;
}

/** Haalt de ruwe velden uit beide formaten. */
function ruweMeldingen(json: unknown): RuweMelding[] {
  if (Array.isArray(json)) {
    // Reporting API: een lijst rapporten, alleen "csp-violation" telt.
    return json
      .slice(0, 50)
      .filter((r): r is Record<string, unknown> => !!r && typeof r === "object" && !Array.isArray(r))
      .filter((r) => r.type === "csp-violation" && !!r.body && typeof r.body === "object")
      .map((r) => {
        const b = r.body as Record<string, unknown>;
        return {
          document: tekst(b.documentURL) ?? tekst(r.url),
          richtlijn: tekst(b.effectiveDirective, 60) ?? tekst(b.violatedDirective, 60),
          geblokkeerd: tekst(b.blockedURL),
          bronbestand: tekst(b.sourceFile),
          modus: tekst(b.disposition, 20),
        };
      });
  }
  if (json && typeof json === "object" && "csp-report" in json) {
    const r = (json as Record<string, unknown>)["csp-report"];
    if (!r || typeof r !== "object" || Array.isArray(r)) return [];
    const o = r as Record<string, unknown>;
    // "violated-directive" kan de hele richtlijn met bronnen bevatten: alleen de naam.
    const geschonden = tekst(o["violated-directive"], 200)?.split(/\s+/)[0] ?? null;
    return [
      {
        document: tekst(o["document-uri"]),
        richtlijn: tekst(o["effective-directive"], 60) ?? geschonden,
        geblokkeerd: tekst(o["blocked-uri"]),
        bronbestand: tekst(o["source-file"]),
        modus: tekst(o.disposition, 20),
      },
    ];
  }
  return [];
}

/**
 * Valideert en vereenvoudigt de meldingen in een CSP-rapport. Laat weg: meldingen
 * zonder geldige richtlijn, van browserextensies en interne browserpagina's, en van
 * pagina's op een andere host dan de eigen (`eigenHost`; null = niet controleren).
 * Dubbele meldingen (zelfde richtlijn + geblokkeerd adres) worden samengevoegd; er
 * komen er hooguit MAX_CSP_PER_VERZOEK terug.
 */
export function leesCspRapport(json: unknown, eigenHost: string | null): CspMelding[] {
  const uit = new Map<string, CspMelding>();
  for (const r of ruweMeldingen(json)) {
    if (uit.size >= MAX_CSP_PER_VERZOEK) break;
    const richtlijn = r.richtlijn?.toLowerCase() ?? "";
    if (!RICHTLIJN.test(richtlijn)) continue;
    const ruis = (w: string | null) => !!w && (EXTENSIE.test(w) || RUIS_SCHEMA.test(w));
    if (ruis(r.geblokkeerd) || ruis(r.bronbestand) || ruis(r.document)) continue;
    const { pad, vreemd } = eigenPad(r.document, eigenHost);
    if (vreemd) continue;
    // Zonder geblokkeerd adres gaat het om inline code (oude browsers sturen dan "" of "self").
    const geblokkeerd = vereenvoudigGeblokkeerd(r.geblokkeerd) ?? "inline";
    const sleutel = `${richtlijn} ${geblokkeerd}`;
    if (uit.has(sleutel)) continue;
    uit.set(sleutel, {
      richtlijn,
      geblokkeerd,
      pagina: pad,
      bronbestand: vereenvoudigBron(r.bronbestand),
      modus: r.modus === "enforce" ? "enforce" : "report",
    });
  }
  return [...uit.values()];
}

/** De vaste zin voor de foutlog (zonder getallen of paden, zodat herhalingen op één rij komen). */
export function cspBericht(m: CspMelding): string {
  return `CSP-overtreding: ${m.richtlijn} blokkeert ${m.geblokkeerd}${m.modus === "report" ? " (alleen gemeld)" : ""}`;
}
