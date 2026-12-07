// Pure regels om de inhoud van hand-outs (adviestypes) met elkaar te vergelijken:
// welke types precies dezelfde tekst of dezelfde beelden in een veld hebben.
// Zonder database, zodat ze los te testen zijn.

import { sorteerWaarde } from "./lichaamstype-regels";

/** Tekst zoals hij vergeleken wordt: Windows-regeleinden gelijk, spaties aan het eind van regels en rondom weg. */
export function normaliseerTekst(tekst: string): string {
  return tekst.replace(/\r\n?/g, "\n").replace(/[ \t]+$/gm, "").trim();
}

/** Sorteert typesleutels zoals overal in het beheer (categorie, dan lichaamstype). */
export function vergelijkSleutels(a: string, b: string): number {
  return sorteerWaarde(a) - sorteerWaarde(b) || a.localeCompare(b);
}

/** Een veld van één hand-out, voor de vergelijking. */
export interface VeldInhoud {
  sectie_id: string;
  type_sleutel: string;
  tekst: string;
  /** Beeld-id's in de volgorde van de PDF. */
  beelden: string[];
}

/** Een groep hand-outs met precies dezelfde inhoud in een veld. */
export interface InhoudGroep<T extends VeldInhoud = VeldInhoud> {
  /** Genormaliseerde tekst van de groep. */
  tekst: string;
  /** Beeld-id's van de groep, in volgorde. */
  beelden: string[];
  /** De velden (één per hand-out), op volgorde van het type. */
  leden: T[];
}

const leeg = (v: VeldInhoud) => normaliseerTekst(v.tekst) === "" && v.beelden.length === 0;

/**
 * Groepeert de velden van alle hand-outs op inhoud (tekst én beelden gelijk).
 * Lege velden komen apart. Groepen met de meeste hand-outs eerst; bij een
 * gelijk aantal op het eerste type.
 */
export function groepeerOpInhoud<T extends VeldInhoud>(velden: T[]): { groepen: InhoudGroep<T>[]; leeg: T[] } {
  const perSleutel = new Map<string, InhoudGroep<T>>();
  const leegLijst: T[] = [];
  for (const v of velden) {
    if (leeg(v)) {
      leegLijst.push(v);
      continue;
    }
    const tekst = normaliseerTekst(v.tekst);
    const sleutel = `${tekst}\u0000${v.beelden.join(",")}`;
    const groep = perSleutel.get(sleutel) ?? { tekst, beelden: v.beelden, leden: [] };
    groep.leden.push(v);
    perSleutel.set(sleutel, groep);
  }
  const opType = (a: T, b: T) => vergelijkSleutels(a.type_sleutel, b.type_sleutel);
  const groepen = [...perSleutel.values()];
  for (const g of groepen) g.leden.sort(opType);
  groepen.sort((a, b) => b.leden.length - a.leden.length || opType(a.leden[0], b.leden[0]));
  return { groepen, leeg: leegLijst.sort(opType) };
}

/**
 * Per veld van één hand-out: de andere hand-outs met precies dezelfde tekst in
 * dat veld (beelden tellen hier niet mee). Lege teksten worden niet vergeleken.
 */
export function zelfdeTekstPerVeld(
  eigen: { veld_sleutel: string | null; tekst: string }[],
  anderen: { type_sleutel: string; veld_sleutel: string | null; tekst: string }[],
): Map<string, string[]> {
  const index = new Map<string, Set<string>>();
  for (const a of anderen) {
    if (!a.veld_sleutel) continue;
    const t = normaliseerTekst(a.tekst);
    if (!t) continue;
    const sleutel = `${a.veld_sleutel}\u0000${t}`;
    (index.get(sleutel) ?? index.set(sleutel, new Set()).get(sleutel)!).add(a.type_sleutel);
  }
  const uit = new Map<string, string[]>();
  for (const e of eigen) {
    if (!e.veld_sleutel) continue;
    const t = normaliseerTekst(e.tekst);
    if (!t) continue;
    const types = index.get(`${e.veld_sleutel}\u0000${t}`);
    uit.set(e.veld_sleutel, types ? [...types].sort(vergelijkSleutels) : []);
  }
  return uit;
}

/** Per beeld: de typesleutels waarin het staat, zonder dubbele en gesorteerd. */
export function typesPerBeeld(koppelingen: { beeld_id: string; type_sleutel: string }[]): Map<string, string[]> {
  const sets = new Map<string, Set<string>>();
  for (const k of koppelingen) (sets.get(k.beeld_id) ?? sets.set(k.beeld_id, new Set()).get(k.beeld_id)!).add(k.type_sleutel);
  return new Map([...sets].map(([id, s]) => [id, [...s].sort(vergelijkSleutels)]));
}

/** "1 andere hand-out" / "3 andere hand-outs". */
export function andereHandouts(aantal: number): string {
  return `${aantal} andere ${aantal === 1 ? "hand-out" : "hand-outs"}`;
}
