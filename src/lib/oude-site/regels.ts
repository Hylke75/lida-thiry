// Pure regels voor het overnemen van pagina's van de oude WordPress-site
// (lidathiry.nl): welke adressen mogen, HTML opschonen en omzetten naar de opmaak
// van de nieuwe site, interne links herschrijven en het reviewsblok plaatsen.
// Geen database of netwerk: zie import.ts voor het echte werk.

import { bepaalLink, htmlNaarOpmaak, htmlNaarTekst, type LinkKeuze } from "../blog/wordpress";
import { geldigePaginaSlug } from "../paginas/regels";
import { slugify } from "../slug";

/** Alleen deze hosts mogen worden opgehaald (exacte vergelijking, kleine letters). */
export const OUDE_SITE_HOSTS: readonly string[] = ["lidathiry.nl", "www.lidathiry.nl"];

export function isOudeSiteHost(host: string): boolean {
  return OUDE_SITE_HOSTS.includes(host.toLowerCase());
}

export type UrlControle = { ok: true; url: string; pad: string } | { ok: false; fout: string };

/**
 * Controleert een adres van de oude site: alleen https://lidathiry.nl of
 * https://www.lidathiry.nl, zonder gebruikersnaam, poort, query of #. Geeft het
 * genormaliseerde adres (met / aan het eind) en het pad (zonder / aan het eind).
 */
export function controleerOudeUrl(invoer: unknown): UrlControle {
  const ruw = typeof invoer === "string" ? invoer.trim() : "";
  if (!ruw) return { ok: false, fout: "Geen adres opgegeven." };
  if (ruw.length > 500) return { ok: false, fout: "Het adres is te lang." };
  // Geen gecodeerde tekens of "..": een adres van de oude site heeft die niet, en zo kan niets ons naar een ander pad sturen.
  if (/%|\.\.|\\/.test(ruw)) return { ok: false, fout: "Het adres bevat ongeldige tekens." };
  let u: URL;
  try {
    u = new URL(ruw);
  } catch {
    return { ok: false, fout: `Geen geldig adres: ${ruw.slice(0, 100)}` };
  }
  if (u.protocol !== "https:") return { ok: false, fout: "Alleen https-adressen van lidathiry.nl." };
  if (!isOudeSiteHost(u.hostname)) return { ok: false, fout: "Alleen adressen van lidathiry.nl (met of zonder www) kunnen worden overgenomen." };
  if (u.username || u.password || u.port) return { ok: false, fout: "Het adres mag geen gebruikersnaam of poort bevatten." };
  if (u.search || u.hash) return { ok: false, fout: "Gebruik het adres zonder ? of #." };
  const delen = u.pathname.split("/").filter(Boolean);
  if (delen.some((d) => !/^[a-z0-9][a-z0-9_-]*$/i.test(d))) return { ok: false, fout: "Het adres bevat ongeldige tekens." };
  const pad = delen.length ? `/${delen.join("/")}` : "/";
  return { ok: true, url: `https://${u.hostname.toLowerCase()}${delen.length ? `${pad}/` : "/"}`, pad };
}

/** Of een (doorgestuurd) adres nog op de oude site ligt (voor het volgen van redirects). */
export function magVolgen(adres: string, basis: string): string | null {
  try {
    const u = new URL(adres, basis);
    if (u.protocol !== "https:" || !isOudeSiteHost(u.hostname) || u.username || u.password || u.port) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** Slug op de nieuwe site: het laatste deel van het oude pad ("kleurengids/het-78colorsystem" → "het-78colorsystem"). */
export function nieuweSlugVoor(pad: string): string | null {
  const laatste = pad.split("/").filter(Boolean).pop() ?? "";
  const slug = slugify(laatste).slice(0, 80).replace(/-+$/, "");
  if (!slug) return null;
  return geldigePaginaSlug(slug) ? slug : geldigePaginaSlug(`${slug}-pagina`) ? `${slug}-pagina` : null;
}

// HTML opschonen ----------------------------------------------------------------------

const SHORTCODES = /\[\/?(?:caption|gallery|embed|video|audio|playlist|contact-form-7|mc4wp_form|wpforms|elementor-template|et_pb_[a-z_]+|vc_[a-z_]+|fusion_[a-z_]+)\b[^\]]*\]/gi;

/**
 * Haalt WordPress-rommel weg vóór het omzetten: deelknoppen (AddToAny),
 * Pinterest-"Bewaren"-knoppen, shortcodes, scripts en stijlen. Een <pre> (op de
 * oude site gebruikt als opvallend kader) wordt gewone alinea's: lege regels =
 * nieuwe alinea, enkele regel = regelovergang.
 */
export function schoonOudeHtml(html: string): string {
  let h = html;
  const deel = h.search(/<div[^>]*class="[^"]*(?:addtoany_share|a2a_kit)/i);
  if (deel >= 0) h = h.slice(0, deel);
  h = h
    .replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<span\b[^>]*>\s*Bewaren\s*<\/span>/gi, "")
    .replace(SHORTCODES, "")
    .replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, (_, binnen: string) =>
      binnen
        .split(/\r?\n\s*\r?\n/)
        .map((a) => a.trim())
        .filter(Boolean)
        .map((a) => `<p>${a.replace(/\r?\n/g, "<br>")}</p>`)
        .join(""),
    );
  return h;
}

/** Het artikel uit een volledige HTML-pagina (terugval als de REST-API niets geeft). */
export function uitHtmlPagina(html: string): { titel: string; inhoud: string; seoTitel: string; seoOmschrijving: string } | null {
  const start = /<div class="entry-content">/i.exec(html);
  if (!start) return null;
  const rest = html.slice(start.index + start[0].length);
  const eind = rest.search(/<\/div>\s*<!-- \.entry-content -->/i);
  const inhoud = eind >= 0 ? rest.slice(0, eind) : rest;
  const titel = htmlNaarTekst(/<h1 class="entry-title"[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1] ?? "");
  const meta = (naam: string) =>
    htmlNaarTekst(new RegExp(`<meta (?:name|property)="${naam}" content="([^"]*)"`, "i").exec(html)?.[1] ?? "");
  const seoTitel = htmlNaarTekst(/<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "");
  return { titel, inhoud, seoTitel, seoOmschrijving: meta("description") || meta("og:description") };
}

/** SEO-titel zonder " - Lida Thiry" erachter (de nieuwe site zet de sitenaam er zelf achter). */
export function schoneSeoTitel(titel: string): string {
  return titel.replace(/\s*[-–|]\s*Lida Thiry\s*$/i, "").trim().slice(0, 70);
}

/** Meta-omschrijving: hooguit 170 tekens, op een woordgrens. */
export function schoneOmschrijving(tekst: string): string {
  const t = tekst.replace(/\s+/g, " ").trim();
  return t.length > 170 ? `${t.slice(0, 168).replace(/\s+\S*$/, "")}…` : t;
}

// Links -------------------------------------------------------------------------------

export interface PaginaLinkContext {
  /** Oud pad (zonder / aan het eind) → nieuw pad, voor de pagina's die nu worden overgenomen. */
  paden: ReadonlyMap<string, string>;
  /** WordPress-pagina-id → nieuw pad (links als /?page_id=1177). */
  paginaIds: ReadonlyMap<number, string>;
  /** Slugs van bestaande pagina's op de nieuwe site. */
  paginaSlugs: ReadonlySet<string>;
  /** Slugs van bestaande blogberichten op de nieuwe site. */
  blogSlugs: ReadonlySet<string>;
}

/** Alle paden op de oude site waar `html` naar linkt (voor het opzoeken van slugs). */
export function oudeLinkPaden(html: string): string[] {
  const uit = new Set<string>();
  for (const m of html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)) {
    try {
      const u = new URL(m[1].replace(/&amp;/g, "&"), "https://www.lidathiry.nl/");
      if (isOudeSiteHost(u.hostname)) uit.add(u.pathname);
    } catch {
      /* geen adres */
    }
  }
  return [...uit];
}

/**
 * Nieuw adres voor een link in een oude pagina: andere overgenomen pagina's →
 * hun nieuwe pad; bestaande pagina's → /slug; blogberichten → /blog/slug; overige
 * paden op de oude site relatief (een doorverwijzing vangt ze dan op). Mailchimp-
 * aanmeldlinks vervallen met inhoud (de banner); externe links blijven staan.
 */
export function paginaLink(href: string, ctx: PaginaLinkContext): LinkKeuze {
  let u: URL;
  try {
    u = new URL(href.trim(), "https://www.lidathiry.nl/");
  } catch {
    return null;
  }
  if (isOudeSiteHost(u.hostname)) {
    const id = u.searchParams.get("page_id");
    if (id && /^\d+$/.test(id) && u.pathname === "/") return ctx.paginaIds.get(Number(id)) ?? null;
    // Pagina's onder een weggegooide ouder ("advies__trashed/contact") stonden eerst onder "advies".
    const pad = u.pathname.replace(/__trashed(?=\/|$)/g, "").replace(/\/{2,}/g, "/").replace(/\/$/, "") || "/";
    const nieuw = ctx.paden.get(pad);
    if (nieuw) return `${nieuw}${u.hash}`;
    const delen = pad.split("/").filter(Boolean);
    if (delen.length === 1 && ctx.paginaSlugs.has(delen[0])) return `/${delen[0]}${u.hash}`;
    u.pathname = pad === "/" ? "/" : `${pad}/`;
  }
  return bepaalLink(u.toString(), { slugVanId: new Map(), slugs: new Set(ctx.blogSlugs), categorieen: new Map() });
}

// Omzetten ----------------------------------------------------------------------------

/** Alinea's die alleen een "reacties"-kop zijn: daaronder stonden reviews op de oude pagina. */
const REACTIES_KOP = /^(?:\*\*)?(?:reacties|reviews|ervaringen|wat klanten zeggen)\s*:?\s*(?:\*\*)?:?$/i;

export interface Omzetting {
  opmaak: string;
  /** Of er een blok met reacties/reviews in de oude pagina stond (en is weggehaald). */
  hadReacties: boolean;
}

/**
 * Zet de inhoud van een oude pagina om in de opmaak van de nieuwe site (via de
 * omzetting van de blogimport), zonder lege of "Bewaren"-alinea's. Een blok
 * "REACTIES:" met de reviews eronder valt weg: die reviews komen uit de
 * reviewstabel (het reviewsblok), zodat ze niet dubbel en ongecontroleerd staan.
 */
export function oudeHtmlNaarOpmaak(html: string, opties: { afbeelding: (src: string) => string | null; link: (href: string) => LinkKeuze }): Omzetting {
  const opmaak = htmlNaarOpmaak(schoonOudeHtml(html), opties);
  const blokken = opmaak
    .split("\n\n")
    .filter((b) => b.trim() && !/^(?:Bewaren\s*)+$/i.test(b.trim()))
    // Een kop die helemaal vet was ("## **Titel**"): een kop is al vet.
    .map((b) => b.replace(/^(#{2,3} )\*\*(.+)\*\*$/, "$1$2"));
  const reactie = blokken.findIndex((b) => REACTIES_KOP.test(b.trim()));
  const zonder = reactie >= 0 ? blokken.slice(0, reactie) : blokken;
  return { opmaak: zonder.join("\n\n"), hadReacties: reactie >= 0 };
}

const LINK = /\[[^\]\n]+\]\([^)\s]+\)/;
const isLijst = (b: string) => b.split("\n").every((r) => /^\s*[-*]\s/.test(r));
/** Een oproep: een alinea met een link, of een lijst die alleen uit links bestaat (geen inhoudelijke lijst met een link erin). */
const heeftLink = (b: string) =>
  !/^!\[/.test(b) && (isLijst(b) ? b.split("\n").every((r) => /^\s*[-*]\s+(?:\*\*)?\[[^\]\n]+\]\([^)\s]+\)/.test(r)) : LINK.test(b));
const isAanloop = (b: string) => b.length <= 160 && /[?:](?:\*\*)?$/.test(b.trim()) && !heeftLink(b);

/**
 * Zet `{blok}` vóór de afsluitende oproep van de pagina: vóór de laatste reeks
 * blokken met een link (hooguit vier, bijv. "Boek een kleuradvies"), en vóór een
 * korte aanloopzin ("Wil je meer weten?") daarboven. Zonder zo'n reeks: vóór het
 * laatste blok met een link in de laatste drie, anders achteraan.
 */
export function voegBlokVoorOproepIn(opmaak: string, blok: string): string {
  const regel = `{${blok}}`;
  const blokken = opmaak.split("\n\n").filter((b) => b.trim());
  if (!blokken.length) return regel;
  let i = blokken.length;
  while (i > 0 && blokken.length - i < 4 && heeftLink(blokken[i - 1])) i--;
  if (i === blokken.length) {
    const laatste = blokken.slice(-3).map(heeftLink).lastIndexOf(true);
    if (laatste >= 0) i = blokken.length - Math.min(3, blokken.length) + laatste;
  }
  if (i > 0 && i < blokken.length && isAanloop(blokken[i - 1])) i--;
  if (i === 0 && blokken.length > 1) i = blokken.length; // de hele pagina is links: dan achteraan
  blokken.splice(i, 0, regel);
  return blokken.join("\n\n");
}

// Afbeeldingen ------------------------------------------------------------------------

/** Het echte type van een afbeelding aan de eerste bytes (JPG, PNG, GIF, WebP); null = iets anders (ook SVG). */
export function herkenBeeld(b: Uint8Array): "image/jpeg" | "image/png" | "image/gif" | "image/webp" | null {
  const ascii = (van: number, tot: number) => String.fromCharCode(...b.subarray(van, tot));
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (b.length >= 6 && (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a")) return "image/gif";
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

/**
 * Een vaste id (in de vorm van een uuid) voor een afbeelding van de oude site, zodat
 * hetzelfde plaatje bij opnieuw overnemen niet nog een keer wordt opgeslagen.
 * `sha256hex` is de SHA-256 van het adres zonder ? en # (64 hexadecimale tekens).
 */
export function beeldIdUitHash(sha256hex: string): string {
  const h = sha256hex.toLowerCase().slice(0, 32);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

/** Onderwerp voor het reviewsblok op een overgenomen pagina: uit titel en adres, anders uit de tekst. */
export function onderwerpVoorPagina(titelEnSlug: string, tekst: string, classificeer: (t: string) => readonly string[]): string | null {
  return classificeer(titelEnSlug.replace(/-/g, " "))[0] ?? classificeer(tekst)[0] ?? null;
}
