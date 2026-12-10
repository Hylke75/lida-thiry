// Pure regels voor "Verder waar je was" op het overzicht (zonder database), zodat ze te testen zijn.
// Het ophalen staat in VerderWaarJeWas.tsx.

import { vindSectie } from "@/lib/inhoud/register";
import { dagenTussen, datumKortLabel, naarAmsterdam } from "@/lib/datum";

/** Soorten werk die in de lijst kunnen staan. */
export type VerderSoort = "pagina" | "blog" | "tekst" | "campagne" | "handout";

export const VERDER_LABEL: Record<VerderSoort, string> = {
  pagina: "Pagina",
  blog: "Blogbericht",
  tekst: "Tekst",
  campagne: "Nieuwsbrief",
  handout: "Hand-out",
};

/** Eén keer dat deze beheerder iets bewerkte (uit het logboek of de versiegeschiedenis). */
export interface Bewerking {
  soort: string | null;
  id: string | null;
  /** Tijdstip (ISO). */
  op: string;
}

export interface VerderKandidaat {
  soort: VerderSoort;
  id: string;
  op: string;
  href: string;
}

export interface VerderItem extends VerderKandidaat {
  titel: string;
  soortLabel: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isVerderSoort = (s: string | null): s is VerderSoort => s !== null && Object.hasOwn(VERDER_LABEL, s);

/** Logboekacties die geen bewerking zijn (weggooien, downloaden): die horen niet in "Verder waar je was". */
export function isBewerking(actie: string): boolean {
  return !/\.(verwijderen|definitief_wissen|alle_verwijderen|exporteren|avg_export)$/.test(actie);
}

/** Waar je verder kunt met een onderdeel, of null als er geen eigen plek (meer) voor is. */
export function verderLink(soort: VerderSoort, id: string): string | null {
  switch (soort) {
    case "pagina":
      return UUID.test(id) ? `/admin/paginas/${id}` : null;
    case "blog":
      return UUID.test(id) ? `/admin/blog/${id}` : null;
    case "campagne":
      // Een automatische mail stuurt deze pagina zelf door naar /admin/nieuwsbrief/automatisch/….
      return UUID.test(id) ? `/admin/nieuwsbrief/campagnes/${id}` : null;
    case "handout":
      // Sleutel van het adviestype, bijv. "1X".
      return /^[\w-]{1,40}$/.test(id) ? `/admin/types/${encodeURIComponent(id)}` : null;
    case "tekst": {
      const gevonden = vindSectie(id);
      // Het anker is dat van het tekstblok in SectieEditor ("website.hero" → "website-hero").
      return gevonden ? `/admin/teksten/${gevonden.groep.sleutel}#${id.replace(/\./g, "-")}` : null;
    }
  }
}

/** Naam van een tekstblok, bijv. "Website · Bovenaan de homepage"; null als het blok niet (meer) bestaat. */
export function tekstTitel(sleutel: string): string | null {
  const gevonden = vindSectie(sleutel);
  return gevonden ? `${gevonden.groep.titel} · ${gevonden.sectie.titel}` : null;
}

const tijd = (op: string) => {
  const t = Date.parse(op);
  return Number.isFinite(t) ? t : 0;
};

/**
 * De nieuwste bewerking per onderdeel, alleen soorten die we kennen en plekken die de beheerder mag openen,
 * nieuwste eerst. Geeft er wat meer dan nodig terug: onderdelen die inmiddels weg zijn, vallen later af.
 */
export function kiesKandidaten(
  bewerkingen: readonly Bewerking[],
  magPad: (href: string) => boolean,
  max = 12,
): VerderKandidaat[] {
  const nieuwste = new Map<string, VerderKandidaat>();
  for (const b of bewerkingen) {
    if (!isVerderSoort(b.soort) || !b.id || !tijd(b.op)) continue;
    const sleutel = `${b.soort}:${b.id}`;
    const oud = nieuwste.get(sleutel);
    if (oud && tijd(oud.op) >= tijd(b.op)) continue;
    const href = oud?.href ?? verderLink(b.soort, b.id);
    if (!href || !magPad(href)) continue;
    nieuwste.set(sleutel, { soort: b.soort, id: b.id, op: b.op, href });
  }
  return [...nieuwste.values()].sort((a, b) => tijd(b.op) - tijd(a.op)).slice(0, max);
}

/** De lijst zoals hij op het overzicht staat; `titelVan` geeft null voor onderdelen die niet meer bestaan. */
export function maakVerderLijst(
  kandidaten: readonly VerderKandidaat[],
  titelVan: (soort: VerderSoort, id: string) => string | null | undefined,
  max = 5,
): VerderItem[] {
  const lijst: VerderItem[] = [];
  for (const k of kandidaten) {
    const titel = titelVan(k.soort, k.id)?.trim();
    if (!titel) continue;
    lijst.push({ ...k, titel, soortLabel: VERDER_LABEL[k.soort] });
    if (lijst.length >= max) break;
  }
  return lijst;
}

/** Wanneer, in gewone taal en Nederlandse tijd: "vandaag om 14:05", "gisteren om 09:30" of "ma 5 okt". */
export function wanneerTekst(op: string, nu: Date = new Date()): string {
  const d = new Date(op);
  const hier = naarAmsterdam(d);
  const verschil = dagenTussen(hier.datum, naarAmsterdam(nu).datum);
  if (verschil === 0) return `vandaag om ${hier.tijd}`;
  if (verschil === 1) return `gisteren om ${hier.tijd}`;
  return datumKortLabel(d);
}
