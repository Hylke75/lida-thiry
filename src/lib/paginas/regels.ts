// Pure regels voor beheerbare pagina's (zoals "Over mij", "Contact", "Werkwijze").
// Pagina's staan op /<slug>; vaste routes van de site mogen niet als slug.

import { BLOK_REGEL } from "../inhoud/opmaak";
import { parseerReviewsBlok } from "../reviews/blok";

export const GERESERVEERDE_SLUGS = new Set([
  "admin",
  "afspraak",
  "api",
  "auth",
  "bestellen",
  "cadeaubon",
  "figuurtest",
  "mijn-advies",
  "blog",
  "nieuwsbrief",
  "privacy",
  "voorwaarden",
  "status",
  "test",
  "review",
  "robots.txt",
  "sitemap.xml",
  "icon.svg",
  "opengraph-image",
  "_next",
  "favicon.ico",
]);

export function geldigePaginaSlug(slug: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) && slug.length <= 80 && !GERESERVEERDE_SLUGS.has(slug);
}

/**
 * Blokken die in de tekst van een pagina op een eigen regel gezet kunnen worden.
 * {nieuwsbrief} = het standaard aanmeldblok; {nieuwsbrief_<slug>} = een specifiek
 * aanmeldformulier uit Beheer → Nieuwsbrief → Formulieren.
 */
const BLOKKEN: Record<string, { label: string; uitleg: string }> = {
  contactformulier: { label: "Contactformulier", uitleg: "het contactformulier" },
  afspraak: { label: "Afspraak maken (boekingsformulier)", uitleg: "het formulier om online een afspraak te maken" },
  nieuwsbrief: { label: "Aanmeldblok nieuwsbrief", uitleg: "het standaard aanmeldblok voor de nieuwsbrief" },
  test: { label: "Uitnodiging voor de test (knop naar /bestellen)", uitleg: "een knop en korte uitnodiging om de kledingadviestest te doen" },
  laatste_blogs: { label: "De drie nieuwste blogberichten", uitleg: "de drie nieuwste blogberichten" },
  bedrijfsgegevens: { label: "Bedrijfsgegevens (uit de instellingen)", uitleg: "naam, adres, KvK en contactgegevens uit de instellingen" },
  reviews: { label: "Reviews van klanten", uitleg: "drie goedgekeurde reviews, willekeurig gekozen (aantal en keuze in te stellen)" },
  inhoudsopgave: {
    label: "Inhoudsopgave (‘In dit artikel’)",
    uitleg: "een vak ‘In dit artikel’ met alle tussenkoppen (## kop) van deze pagina; bezoekers springen er met één klik naartoe",
  },
  onderliggende_paginas: {
    label: "Onderliggende pagina's (als kaarten)",
    uitleg:
      "kaarten van alle pagina's die deze pagina als hoofdpagina hebben (foto, titel en intro), op volgorde. Zet dit op een overzichtspagina, bijv. ‘Figuurtypes’",
  },
};

// Blogartikelen uit één categorie ------------------------------------------------------

/** Standaard en maximaal aantal artikelen in het blok {blog_categorie_<slug>}. */
export const BLOG_CATEGORIE_STANDAARD = 6;
export const BLOG_CATEGORIE_MAX = 12;

export interface BlogCategorieBlok {
  /** De slug van de categorienaam ("Kleuren dragen" → "kleuren-dragen"). */
  slug: string;
  aantal: number;
}

/**
 * Leest {blog_categorie_<slug>} of {blog_categorie_<slug>_<n>} (n = 1–12): de
 * nieuwste n (standaard 6) blogartikelen uit de categorie waarvan de naam die
 * slug geeft. Geen (geldig) blok: null.
 */
export function parseerBlogCategorieBlok(naam: string): BlogCategorieBlok | null {
  const m = /^blog_categorie_([a-z0-9]+(?:-[a-z0-9]+)*)(?:_(\d{1,2}))?$/.exec(naam);
  if (!m) return null;
  const aantal = m[2] === undefined ? BLOG_CATEGORIE_STANDAARD : Number(m[2]);
  if (aantal < 1 || aantal > BLOG_CATEGORIE_MAX) return null;
  return { slug: m[1], aantal };
}

/** De bloknaam voor een categorie-slug en aantal (het standaardaantal laat het achtervoegsel weg). */
export function blogCategorieBlokNaam(slug: string, aantal = BLOG_CATEGORIE_STANDAARD): string {
  const n = Math.min(BLOG_CATEGORIE_MAX, Math.max(1, Math.round(aantal) || BLOG_CATEGORIE_STANDAARD));
  return `blog_categorie_${slug}${n === BLOG_CATEGORIE_STANDAARD ? "" : `_${n}`}`;
}

/** Blok → uitleg (voor "Blok invoegen"). */
export const PAGINA_BLOKKEN: Record<string, string> = Object.fromEntries(Object.entries(BLOKKEN).map(([k, v]) => [k, v.uitleg]));

/** Blok → kort label (voor het voorbeeld in de editor). */
export const PAGINA_BLOK_LABELS: Record<string, string> = Object.fromEntries(Object.entries(BLOKKEN).map(([k, v]) => [k, v.label]));

/** Alle blokverwijzingen in een tekst, zoals "contactformulier" of "nieuwsbrief_zomer". */
export function blokkenInTekst(inhoud: string): string[] {
  const uit: string[] = [];
  for (const regel of inhoud.split(/\r?\n/)) {
    // Zelfde patroon als parseerOpmaak in lib/inhoud/opmaak.ts (wat daar een blok is, telt hier).
    const m = BLOK_REGEL.exec(regel.trim());
    if (m) uit.push(m[1]);
  }
  return uit;
}

/** Slug van een nieuwsbriefformulier uit een blok "nieuwsbrief_<slug>" (underscores → streepjes). */
export function formulierSlugUitBlok(blok: string): string | null {
  const m = /^nieuwsbrief_([a-z0-9_]+)$/.exec(blok);
  return m ? m[1].replace(/_/g, "-") : null;
}

/** Bloknaam voor een formulier-slug (streepjes → underscores, want blokken kennen geen streepjes). */
export function blokVoorFormulier(slug: string): string {
  return `nieuwsbrief_${slug.replace(/-/g, "_")}`;
}

/** Onbekende blokken in een tekst (voor een waarschuwing in de editor). */
export function onbekendeBlokken(inhoud: string, formulierSlugs: string[]): string[] {
  return blokkenInTekst(inhoud).filter((b) => {
    if (b in PAGINA_BLOKKEN || parseerReviewsBlok(b) || parseerBlogCategorieBlok(b)) return false;
    const f = formulierSlugUitBlok(b);
    return !(f && formulierSlugs.includes(f));
  });
}
