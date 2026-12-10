// Pure regels voor het (alsnog) overnemen van blogberichten van de oude
// WordPress-site en het herstellen van doorverwijzingen naar die berichten.
// Geen database of netwerk: zie blog.ts voor het echte werk. De omzetting zelf
// (HTML → opmaak, links, categorie en tags) is die van de oorspronkelijke
// blogimport in src/lib/blog/wordpress.ts.

import { basisBeeldnaam, htmlNaarTekst, kiesCategorieEnTags, opslagPad, samenvattingUitExcerpt, type LinkKeuze, type WpTerm } from "../blog/wordpress";
import { geldigeSlug, normaliseerCategorieen, normaliseerTags } from "../blog/regels";
import { controleerOudeUrl, isOudeSiteHost, schoneOmschrijving } from "./regels";

/** Een bericht zoals de REST-API van WordPress het geeft (met _embed=wp:featuredmedia,wp:term). */
export interface WpBlogBericht {
  id: number;
  date_gmt: string;
  slug: string;
  status?: string;
  link?: string;
  title: { rendered: string };
  excerpt: { rendered: string };
  content: { rendered: string };
  yoast_head_json?: { title?: string; description?: string };
  _embedded?: {
    "wp:featuredmedia"?: { source_url?: string; alt_text?: string; media_details?: { width?: number; height?: number } }[];
    "wp:term"?: WpTerm[][];
  };
}

export type BlogUrlControle = { ok: true; url: string; pad: string; slug: string } | { ok: false; fout: string };

/** Controleert het adres van een oud bericht (https://lidathiry.nl/slug/) en geeft de slug. */
export function controleerOudeBlogUrl(invoer: unknown): BlogUrlControle {
  const c = controleerOudeUrl(invoer);
  if (!c.ok) return c;
  const delen = c.pad.split("/").filter(Boolean);
  if (delen.length !== 1) return { ok: false, fout: "Een bericht van de oude site staat direct onder het domein, bijv. https://lidathiry.nl/ik-wil-breien/." };
  const slug = delen[0].toLowerCase();
  if (!geldigeSlug(slug)) return { ok: false, fout: `Uit dit adres is geen geldig webadres voor de blog te maken (${slug.slice(0, 100)}).` };
  return { ok: true, url: c.url, pad: c.pad, slug };
}

// Dubbele berichten ---------------------------------------------------------------------

/** Titel om te vergelijken: zonder accenten, leestekens, hoofdletters en " - Lida Thiry". */
export function normaliseerTitel(titel: string): string {
  return htmlNaarTekst(titel)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s*[-–|]\s*lida thiry\s*$/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** De eerste `n` woorden van een tekst, genormaliseerd (null als de tekst korter is). */
function beginWoorden(tekst: string, n: number): string | null {
  const woorden = normaliseerTitel(tekst).split(" ").filter(Boolean);
  return woorden.length >= n ? woorden.slice(0, n).join(" ") : null;
}

/**
 * Sleutel voor een afbeelding van de oude site, los van de plek waar ze staat:
 * "wp/2021/02/img_3234.jpeg" voor zowel het oude adres (…/wp-content/uploads/2021/02/IMG_3234-e1632644418294-300x200.jpeg)
 * als de kopie op de nieuwe site (…/public/blog/wp/2021/02/IMG_3234-e1632644418294.jpeg, of de webversie onder opt/… .webp).
 */
export function beeldSleutel(url: string | null | undefined): string | null {
  if (!url) return null;
  const kaal = url.split(/[?#]/)[0];
  let pad: string | null;
  if (/\/wp-content\/uploads\//.test(kaal)) pad = opslagPad(kaal);
  else {
    const m = /\/public\/[^/]+\/(?:opt\/)?(wp\/.+)$/.exec(kaal);
    pad = m ? m[1].replace(/(\.[a-z0-9]+)(?:-\d+)?\.webp$/i, "$1") : null;
  }
  if (!pad) return null;
  const i = pad.lastIndexOf("/");
  return `${pad.slice(0, i + 1)}${basisBeeldnaam(pad.slice(i + 1))}`.toLowerCase();
}

export interface BestaandBericht {
  slug: string;
  titel: string;
  samenvatting: string;
  omslag_url: string | null;
}

export interface DubbelKandidaat {
  titel: string;
  samenvatting: string;
  /** Adres van de uitgelichte afbeelding op de oude site. */
  omslagBron: string | null;
}

export interface VermoedelijkDubbel {
  slug: string;
  titel: string;
  reden: string;
}

/**
 * Staat dit bericht vermoedelijk al op de nieuwe site onder een andere slug? (De
 * oude site gaf berichten soms later een nieuwe slug en titel.) Ja bij dezelfde
 * titel, dezelfde omslagfoto of hetzelfde begin van de samenvatting.
 */
export function vindVermoedelijkDubbel(k: DubbelKandidaat, bestaande: readonly BestaandBericht[]): VermoedelijkDubbel | null {
  const titel = normaliseerTitel(k.titel);
  const omslag = beeldSleutel(k.omslagBron);
  const begin = beginWoorden(k.samenvatting, 12);
  for (const b of bestaande) {
    if (titel && normaliseerTitel(b.titel) === titel) return { slug: b.slug, titel: b.titel, reden: "zelfde titel" };
  }
  for (const b of bestaande) {
    if (omslag && beeldSleutel(b.omslag_url) === omslag) return { slug: b.slug, titel: b.titel, reden: "zelfde omslagfoto" };
  }
  for (const b of bestaande) {
    if (begin && beginWoorden(b.samenvatting, 12) === begin) return { slug: b.slug, titel: b.titel, reden: "zelfde begin van de samenvatting" };
  }
  return null;
}

// Omzetten ------------------------------------------------------------------------------

/** Het publicatiemoment (ISO, UTC) uit date_gmt van WordPress ("2026-11-28T17:19:05"), of null. */
export function publicatieMoment(dateGmt: string): string | null {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(dateGmt ?? "")) return null;
  const d = new Date(`${dateGmt}Z`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** SEO-titel en -omschrijving uit Yoast; leeg als ze niets toevoegen (dan gebruikt de site titel en samenvatting). */
export function yoastSeo(yoast: WpBlogBericht["yoast_head_json"], titel: string): { seo_titel: string; seo_omschrijving: string } {
  // Eerst vergelijken, dan inkorten: een lange titel zou anders afgekapt als "eigen" SEO-titel blijven staan.
  const seoTitel = htmlNaarTekst(yoast?.title ?? "").replace(/\s*[-–|]\s*Lida Thiry\s*$/i, "").trim();
  const kort = seoTitel.length > 70 ? seoTitel.slice(0, 71).replace(/\s+\S*$/, "") : seoTitel;
  return {
    seo_titel: normaliseerTitel(seoTitel) === normaliseerTitel(titel) ? "" : kort,
    seo_omschrijving: schoneOmschrijving(htmlNaarTekst(yoast?.description ?? "")),
  };
}

/** De uitgelichte afbeelding (alleen van de oude site), met omschrijving en maten. */
export function omslagVan(wp: WpBlogBericht, titel: string): { bron: string; alt: string; breedte?: number; hoogte?: number } | null {
  const m = wp._embedded?.["wp:featuredmedia"]?.[0];
  if (!m?.source_url) return null;
  try {
    if (!isOudeSiteHost(new URL(m.source_url).hostname)) return null;
  } catch {
    return null;
  }
  return { bron: m.source_url, alt: htmlNaarTekst(m.alt_text ?? "") || titel, breedte: m.media_details?.width, hoogte: m.media_details?.height };
}

/** Rij voor blog_berichten, zoals de oorspronkelijke blogimport die maakte (plus de SEO-velden van Yoast). */
export function blogRij(
  wp: WpBlogBericht,
  o: { slug: string; inhoud: string; omslagUrl: string | null; omslagAlt: string; categorie: string | null; categorieen: string[]; tags: string[]; gepubliceerdOp: string },
) {
  const titel = htmlNaarTekst(wp.title.rendered).slice(0, 200) || o.slug;
  return {
    slug: o.slug,
    titel,
    samenvatting: samenvattingUitExcerpt(wp.excerpt.rendered),
    inhoud: o.inhoud.slice(0, 100_000),
    omslag_url: o.omslagUrl,
    omslag_alt: o.omslagUrl ? (o.omslagAlt || titel).slice(0, 300) : "",
    categorie: o.categorie,
    categorieen: o.categorieen,
    tags: o.tags,
    ...yoastSeo(wp.yoast_head_json, titel),
    status: "gepubliceerd" as const,
    gepubliceerd_op: o.gepubliceerdOp,
    auteur: "Lida Thiry",
  };
}

// Categorieën en tags ------------------------------------------------------------------

export interface ExacteTermen {
  /** Hoofdcategorie: de voorkeur als die nog bij het bericht hoort, anders de meest specifieke (zoals de oorspronkelijke import). */
  categorie: string | null;
  /** Alle categorieën van het bericht op de oude site, de hoofdcategorie voorop. */
  categorieen: string[];
  /** De tags van het bericht op de oude site (namen, in kleine letters zoals overal op de nieuwe site). */
  tags: string[];
}

/**
 * Categorieën en tags precies zoals op de oude site (anders dan de oorspronkelijke
 * import, die één categorie koos en de overige categorieën bij de tags zette).
 * `categorieen` in de volgorde van WordPress; "uncategorized" telt niet mee.
 */
export function exacteTermen(
  categorieen: readonly WpTerm[],
  tags: readonly WpTerm[],
  ouderVan: (id: number) => number | undefined,
  voorkeur?: string | null,
): ExacteTermen {
  const echt = categorieen.filter((c) => c.slug !== "uncategorized");
  const namen = echt.map((c) => htmlNaarTekst(c.name));
  const gekozen = voorkeur && namen.some((n) => n.toLowerCase() === voorkeur.trim().toLowerCase()) ? namen.find((n) => n.toLowerCase() === voorkeur.trim().toLowerCase())! : kiesCategorieEnTags([...echt], [], ouderVan).categorie;
  return { ...normaliseerCategorieen(namen, gekozen), tags: normaliseerTags(tags.map((t) => htmlNaarTekst(t.name))) };
}

/** Of twee lijsten (categorieën of tags) gelijk zijn, in dezelfde volgorde. */
export const zelfdeLijst = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Wat er in `naar` bij is gekomen en wat er uit `van` is verdwenen (hoofdletterongevoelig). */
export function lijstVerschil(van: readonly string[], naar: readonly string[]): { erbij: string[]; eraf: string[] } {
  const v = new Set(van.map((x) => x.toLowerCase()));
  const n = new Set(naar.map((x) => x.toLowerCase()));
  return { erbij: naar.filter((x) => !v.has(x.toLowerCase())), eraf: van.filter((x) => !n.has(x.toLowerCase())) };
}

/** Alle WordPress-bericht-id's in links als /?p=5732 (om hun slug op te zoeken). */
export function berichtIdsInLinks(html: string): number[] {
  const ids = new Set<number>();
  for (const m of html.matchAll(/href\s*=\s*["'][^"']*[?&](?:amp;)?p=(\d{1,9})\b/gi)) ids.add(Number(m[1]));
  return [...ids];
}

/**
 * Het pad dat de oorspronkelijke import op de oude site naliep (WordPress stuurt
 * hernoemde berichten door): een relatief pad dat bepaalLink overliet, niet /blog… en niet "/".
 */
export function teVolgenPad(keuze: LinkKeuze): string | null {
  if (typeof keuze !== "string" || !keuze.startsWith("/") || keuze.startsWith("/blog") || keuze === "/") return null;
  return keuze.split(/[?#]/)[0];
}

// Doorverwijzingen ----------------------------------------------------------------------

/** De slug in een oud adres: "/preppy" → "preppy", "/blog/preppy/" → "preppy"; anders null. */
export function oudeSlugUitPad(pad: string): string | null {
  const delen = pad.split(/[?#]/)[0].split("/").filter(Boolean);
  const slug = delen.length === 1 ? delen[0] : delen.length === 2 && delen[0] === "blog" ? delen[1] : null;
  return slug && geldigeSlug(slug.toLowerCase()) ? slug.toLowerCase() : null;
}

/** Het blogbericht waar een adres op de oude site (absoluut of relatief) naar wijst, als dat in `blogSlugs` staat. */
export function blogSlugVoorOudAdres(adres: string, blogSlugs: ReadonlySet<string>): string | null {
  let u: URL;
  try {
    u = new URL(adres, "https://lidathiry.nl/");
  } catch {
    return null;
  }
  if (!isOudeSiteHost(u.hostname)) return null;
  const slug = oudeSlugUitPad(u.pathname);
  return slug && blogSlugs.has(slug) ? slug : null;
}

const STOPWOORDEN = new Set(["de", "het", "een", "en", "van", "je", "jij", "jouw", "voor", "met", "in", "op", "is", "zijn", "te", "om", "of", "die", "dat", "er", "uit", "aan", "bij", "kan", "ik", "mijn"]);
const woordenVan = (slug: string) => slug.split("-").filter((w) => w.length > 1 && !STOPWOORDEN.has(w));

/**
 * Een blogbericht waarvan de slug op het oude adres lijkt (alleen als suggestie in
 * het rapport, niet automatisch toegepast): alle betekenisvolle woorden van het
 * oude adres staan erin; bij gelijkspel het bericht met de minste extra woorden.
 */
export function suggereerBlogSlug(oudeSlug: string, blogSlugs: Iterable<string>): string | null {
  const oud = woordenVan(oudeSlug);
  if (!oud.length) return null;
  let beste: { slug: string; extra: number } | null = null;
  let gelijk = false;
  for (const slug of blogSlugs) {
    const w = new Set(woordenVan(slug));
    if (!oud.every((x) => w.has(x))) continue;
    const extra = w.size - oud.length;
    if (!beste || extra < beste.extra) {
      beste = { slug, extra };
      gelijk = false;
    } else if (extra === beste.extra) gelijk = true;
  }
  return beste && !gelijk ? beste.slug : null;
}

// Synchroniseren met de oude site -------------------------------------------------------

/** Een bericht zoals de lijst van de REST-API het geeft (_fields=id,slug,date_gmt,title,categories,tags). */
export interface WpLijstBericht {
  id: number;
  slug: string;
  date_gmt: string;
  title: { rendered: string };
  categories: number[];
  tags: number[];
}

export interface SyncRij {
  id: string;
  slug: string;
  titel: string;
  categorie: string | null;
  categorieen: string[] | null;
  tags: string[] | null;
  status: string;
  gepubliceerd_op: string | null;
}

export interface SyncWijziging {
  /** De velden die worden bijgewerkt (leeg = niets te doen). */
  velden: Partial<Pick<SyncRij, "titel" | "categorie" | "categorieen" | "tags" | "gepubliceerd_op">>;
  categorieen: { van: string[]; naar: string[]; hoofdVan: string | null; hoofdNaar: string | null } | null;
  tags: { erbij: string[]; eraf: string[] } | null;
  datum: { van: string | null; naar: string } | null;
  titel: { nieuweSite: string; oudeSite: string; aangepast: boolean } | null;
  /** Concept op de nieuwe site, maar online op de oude. */
  concept: boolean;
}

/**
 * Wat er aan een bericht op de nieuwe site moet veranderen om gelijk te zijn aan
 * de oude site: categorieën en tags altijd; de publicatiedatum bij een
 * gepubliceerd bericht; de titel alleen als hij niet in het beheer is bewerkt
 * (`titelBewerkt`), anders wordt het verschil alleen gemeld.
 */
export function bepaalSyncWijziging(rij: SyncRij, wp: WpLijstBericht, termen: ExacteTermen, titelBewerkt: boolean): SyncWijziging {
  const w: SyncWijziging = { velden: {}, categorieen: null, tags: null, datum: null, titel: null, concept: rij.status !== "gepubliceerd" };
  const huidigeCat = rij.categorieen?.length ? rij.categorieen : rij.categorie ? [rij.categorie] : [];
  if (!zelfdeLijst(huidigeCat, termen.categorieen) || (rij.categorie ?? null) !== termen.categorie) {
    w.velden.categorie = termen.categorie;
    w.velden.categorieen = termen.categorieen;
    w.categorieen = { van: huidigeCat, naar: termen.categorieen, hoofdVan: rij.categorie ?? null, hoofdNaar: termen.categorie };
  }
  const huidigeTags = rij.tags ?? [];
  if (!zelfdeLijst(huidigeTags, termen.tags)) {
    w.velden.tags = termen.tags;
    w.tags = lijstVerschil(huidigeTags, termen.tags);
  }
  const moment = publicatieMoment(wp.date_gmt);
  if (moment && rij.status === "gepubliceerd" && (!rij.gepubliceerd_op || new Date(rij.gepubliceerd_op).getTime() !== new Date(moment).getTime())) {
    w.velden.gepubliceerd_op = moment;
    w.datum = { van: rij.gepubliceerd_op, naar: moment };
  }
  const titel = htmlNaarTekst(wp.title.rendered).slice(0, 200);
  if (titel && titel !== rij.titel) {
    w.titel = { nieuweSite: rij.titel, oudeSite: titel, aangepast: !titelBewerkt };
    if (!titelBewerkt) w.velden.titel = titel;
  }
  return w;
}

/**
 * Het moment tot waarop berichten op de nieuwe site uit de oorspronkelijke import
 * komen: het 95e percentiel van het aanmaakmoment van de berichten die aan de
 * oude site gekoppeld zijn, plus een uur. (Latere overnames zijn een handvol en
 * vallen daarbuiten.) Null zonder gegevens.
 */
export function importGrens(aangemaakt: readonly string[]): number | null {
  const t = aangemaakt.map((d) => new Date(d).getTime()).filter(Number.isFinite).sort((a, b) => a - b);
  if (!t.length) return null;
  return t[Math.min(t.length - 1, Math.floor(t.length * 0.95))] + 3_600_000;
}

/**
 * Of een bericht dat niet (meer) op de oude site staat, er vermoedelijk wel
 * vandaan komt (en dus verborgen mag worden): niet door AI geschreven, en
 * aangemaakt tijdens de oorspronkelijke import, of (zonder grens) met
 * afbeeldingen uit de oude uploads (bucket blog, map wp/).
 */
export function lijktVanOudeSite(rij: { ai_gegenereerd: boolean; aangemaakt_op: string; omslag_url: string | null }, grens: number | null, heeftOudeBeelden: boolean): boolean {
  if (rij.ai_gegenereerd) return false;
  if (grens !== null) return new Date(rij.aangemaakt_op).getTime() <= grens;
  return heeftOudeBeelden || /\/public\/blog\/(?:opt\/)?wp\//.test(rij.omslag_url ?? "");
}
