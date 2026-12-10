// Regels van de beeldbank: verhouding, minimaal formaat en naamgeving.
// Puur (geen server- of browserafhankelijkheden), dus bruikbaar bij de upload in
// de browser én bij de controle op de server.

import { ADVIES_BEELDEN } from "./opslag";

export const BEELD_BUCKET = ADVIES_BEELDEN;

/** Kortste zijde die een (nieuw) beeld minimaal moet hebben, in pixels. */
const MIN_KORTE_ZIJDE = 600;

/**
 * Standaardverhouding van alle beelden: 2:3 staand. Gekozen na analyse van de
 * 864 bronbeelden (beste vulling van het kader, 75% gemiddeld). Elk beeld wordt
 * zonder bijsnijden gecentreerd op een wit kader van deze verhouding gezet, zodat
 * alle beelden in de PDF even groot in een strak raster staan.
 */
const STANDAARD_VERHOUDING: [number, number] = [2, 3];
export const IDEAAL_FORMAAT = { breedte: 1000, hoogte: 1500 } as const;

/** Maximale bestandsgrootte van een upload (15 MB). */
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export const TOEGESTANE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

/** Onderdelen (gelijk aan de hoofdstukken van de hand-outs). */
export const ONDERDELEN = [
  "tops",
  "broeken",
  "rokken",
  "jurken",
  "jasjes-en-mantels",
  "schoenen",
  "tassen",
  "sieraden",
  "sjaals",
  "riemen-en-ceintuurs",
  "kleuren-en-dessins",
  "schouders",
  "bovenlichaam",
  "taille-en-middenrif",
  "onderlichaam",
  "outfits",
  "silhouetten",
  "overig",
] as const;

export const ADVIEZEN = ["goed", "vermijd"] as const;

export interface Eisen {
  verhouding_b: number;
  verhouding_h: number;
  min_breedte: number;
  min_hoogte: number;
}

/** Minimaal formaat bij een verhouding: de kortste zijde is MIN_KORTE_ZIJDE. */
export function minFormaat(vb: number, vh: number): { min_breedte: number; min_hoogte: number } {
  if (vb >= vh) {
    return { min_breedte: Math.round((MIN_KORTE_ZIJDE * vb) / vh), min_hoogte: MIN_KORTE_ZIJDE };
  }
  return { min_breedte: MIN_KORTE_ZIJDE, min_hoogte: Math.round((MIN_KORTE_ZIJDE * vh) / vb) };
}

/** De vaste eisen van de beeldbank: 2:3, minimaal 600 × 900 px. */
export const STANDAARD_EISEN: Eisen = {
  verhouding_b: STANDAARD_VERHOUDING[0],
  verhouding_h: STANDAARD_VERHOUDING[1],
  ...minFormaat(STANDAARD_VERHOUDING[0], STANDAARD_VERHOUDING[1]),
};

/**
 * Afmetingen van het witte kader waarop een beeld zonder bijsnijden past
 * (het beeld wordt in de breedte of hoogte aangevuld tot de verhouding).
 */
export function kaderAfmetingen(
  breedte: number,
  hoogte: number,
  [vb, vh]: [number, number] = STANDAARD_VERHOUDING,
): { breedte: number; hoogte: number; aangevuld: boolean } {
  if (breedte * vh > hoogte * vb) {
    const h = Math.round((breedte * vh) / vb);
    return { breedte, hoogte: h, aangevuld: h !== hoogte };
  }
  const b = Math.round((hoogte * vb) / vh);
  return { breedte: b, hoogte, aangevuld: b !== breedte };
}

/**
 * Controle bij uploaden: het beeld wordt op het standaardkader gezet; alleen
 * als dat kader kleiner is dan het minimum wordt het geweigerd.
 */
export function controleerUpload(breedte: number, hoogte: number): { fouten: string[]; melding: string | null } {
  const k = kaderAfmetingen(breedte, hoogte);
  const fouten: string[] = [];
  if (k.breedte < STANDAARD_EISEN.min_breedte || k.hoogte < STANDAARD_EISEN.min_hoogte) {
    fouten.push(
      `Het beeld is te klein (${breedte} × ${hoogte} px). Op het 2:3-kader wordt het ${k.breedte} × ${k.hoogte} px; minimaal ${STANDAARD_EISEN.min_breedte} × ${STANDAARD_EISEN.min_hoogte} px is nodig voor een scherpe PDF (ideaal ${IDEAAL_FORMAAT.breedte} × ${IDEAAL_FORMAAT.hoogte} px).`,
    );
  }
  const melding = k.aangevuld
    ? `Het beeld is niet precies 2:3; het wordt zonder bijsnijden aangevuld met wit tot ${k.breedte} × ${k.hoogte} px.`
    : null;
  return { fouten, melding };
}

export function verhoudingLabel(vb: number, vh: number): string {
  const vorm = vb === vh ? "vierkant" : vb > vh ? "liggend" : "staand";
  return `${vb}:${vh} (${vorm})`;
}

/** Is het huidige beeld kleiner dan het vereiste minimum? */
export function isTeKlein(
  b: { breedte: number | null; hoogte: number | null; min_breedte: number | null; min_hoogte: number | null },
): boolean {
  if (!b.breedte || !b.hoogte || !b.min_breedte || !b.min_hoogte) return false;
  return b.breedte < b.min_breedte || b.hoogte < b.min_hoogte;
}

/** Maakt een veilige bestandsnaam-slug: kleine letters, cijfers en streepjes. */
export function slug(tekst: string): string {
  return tekst
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const NAAM_PATROON = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Naamvoorstel volgens de conventie onderdeel-omschrijving[-figuur]-advies. */
export function naamSuggestie(b: {
  onderdeel?: string | null;
  omschrijving?: string | null;
  figuur?: string | null;
  advies?: string | null;
}): string {
  return [b.onderdeel, b.omschrijving, b.figuur, b.advies]
    .filter((d): d is string => Boolean(d && d.trim()))
    .map(slug)
    .filter(Boolean)
    .join("-");
}

/**
 * Doelformaat om een te klein beeld te vergroten: het 2:3-kader van het bronbeeld,
 * zo weinig mogelijk vergroot dat het aan het minimum voldoet (600 × 900 px).
 * `factor` is 1 als het kader al groot genoeg is (dan wordt er niet vergroot).
 */
export function vergrotingDoel(
  breedte: number,
  hoogte: number,
  eisen: Pick<Eisen, "min_breedte" | "min_hoogte"> = STANDAARD_EISEN,
): { breedte: number; hoogte: number; factor: number } {
  const k = kaderAfmetingen(breedte, hoogte);
  const factor = Math.max(1, eisen.min_breedte / k.breedte, eisen.min_hoogte / k.hoogte);
  // De hoogte volgt uit de breedte, zodat het resultaat precies 2:3 is (geen afrondingspixel extra).
  const doelBreedte = Math.max(eisen.min_breedte, Math.round(k.breedte * factor));
  const doelHoogte = Math.max(
    eisen.min_hoogte,
    Math.round((doelBreedte * STANDAARD_VERHOUDING[1]) / STANDAARD_VERHOUDING[0]),
  );
  return { breedte: doelBreedte, hoogte: doelHoogte, factor };
}

/** De factor zoals die bij een vergroting wordt bewaard: afgerond op drie decimalen. */
export function rondFactor(factor: number): number {
  return Math.round(factor * 1000) / 1000;
}

/**
 * Breedte en hoogte zoals het beeld getoond wordt, uit de metadata van sharp: bij een EXIF-rotatie van 90° of
 * 270° (orientation 5 t/m 8, foto's van een telefoon) zijn breedte en hoogte omgewisseld. Null als onbekend.
 */
export function getoondeAfmetingen(m: {
  width?: number;
  height?: number;
  orientation?: number;
}): { breedte: number; hoogte: number } | null {
  if (!m.width || !m.height) return null;
  return (m.orientation ?? 1) >= 5 ? { breedte: m.height, hoogte: m.width } : { breedte: m.width, hoogte: m.height };
}

/** De grootste bron (meeste pixels); bij gelijke grootte de eerste. Null als er geen enkele bekend is. */
export function grootsteBron<T extends { breedte: number; hoogte: number }>(bronnen: (T | null)[]): T | null {
  let beste: T | null = null;
  for (const b of bronnen) {
    if (b && (!beste || b.breedte * b.hoogte > beste.breedte * beste.hoogte)) beste = b;
  }
  return beste;
}

/**
 * Rekent de vergrotingsfactor achteraf na, precies zoals vergrootBeeld hem bepaalt: de grootste bron (het
 * origineel of de versie van vóór de vergroting), op het 2:3-kader, tegen de minimummaat van het beeld.
 */
export function factorNagemeten(
  bronnen: ({ breedte: number; hoogte: number } | null)[],
  eisen: { min_breedte: number | null; min_hoogte: number | null },
): number | null {
  const bron = grootsteBron(bronnen);
  if (!bron) return null;
  const doel = vergrotingDoel(bron.breedte, bron.hoogte, {
    min_breedte: eisen.min_breedte ?? STANDAARD_EISEN.min_breedte,
    min_hoogte: eisen.min_hoogte ?? STANDAARD_EISEN.min_hoogte,
  });
  return rondFactor(doel.factor);
}

/**
 * Een vergroot beeld waarvan de factor nog niet bekend is (vergroot vóór de kolom vergroot_factor bestond) en
 * waarvan de oude versie nog bewaard is, zodat de factor achteraf na te meten is.
 */
export function isFactorTeMeten(b: {
  pad: string | null | undefined;
  vorige_pad: string | null | undefined;
  vergroot_factor: number | string | null | undefined;
}): boolean {
  return isVergroot(b.pad) && Boolean(b.vorige_pad) && (b.vergroot_factor == null || b.vergroot_factor === "");
}

/** Herkent een beeld dat automatisch is vergroot (aan de bestandsnaam). */
export function isVergroot(pad: string | null | undefined): boolean {
  return /-vergroot\.jpg$/.test(pad ?? "");
}

/**
 * Is een automatische vergroting met "Vorige versie terugzetten" ongedaan gemaakt?
 * Dan is de vergrote versie de vorige versie en de huidige niet vergroot. Zo'n beeld
 * slaat het automatisch vergroten over, anders zou het onderhoud het elke nacht opnieuw doen.
 */
export function isVergrotingTeruggezet(b: { pad: string | null; vorige_pad: string | null }): boolean {
  return isVergroot(b.vorige_pad) && !isVergroot(b.pad);
}

/**
 * Een vergroting heet "sterk" als het bronbeeld (op het 2:3-kader) kleiner was dan dit deel van het
 * doelformaat. Dan is er meer dan ~1,7 keer vergroot en oogt het beeld in de PDF vaak wat wazig.
 */
export const STERK_VERGROOT_BRON_PROCENT = 60;

/**
 * Hoe groot de bron was, in procenten van het formaat waarnaar vergroot is (factor 2 → 50%).
 * Null als de factor onbekend is (beelden die vergroot zijn voordat de factor werd bewaard).
 */
export function bronProcent(factor: number | string | null | undefined): number | null {
  const f = Number(factor);
  if (factor == null || factor === "" || !Number.isFinite(f) || f <= 0) return null;
  return Math.round(100 / f);
}

/**
 * Is het huidige beeld automatisch en flink vergroot? Alleen als het huidige bestand een vergroting
 * is én de factor bekend is (die wordt sinds de kolom vergroot_factor bij elke vergroting bewaard).
 */
export function isSterkVergroot(b: {
  pad: string | null | undefined;
  vergroot_factor: number | string | null | undefined;
}): boolean {
  if (!isVergroot(b.pad)) return false;
  const procent = bronProcent(b.vergroot_factor);
  return procent != null && procent < STERK_VERGROOT_BRON_PROCENT;
}
