// Eerdere versies van een veld van een hand-out: pure regels (zonder database), zodat ze te testen zijn.
// De database-kant staat in handout-versies-db.ts; de tabel in migratie 20261210143000.

/** Hoeveel versies we per veld (type + veld) bewaren. Oudere worden opgeruimd. */
export const MAX_VERSIES_PER_VELD = 10;

/** Waardoor het veld werd overschreven (de versie is de inhoud van vóór die handeling). */
export type VersieOorzaak = "opslaan" | "meerdere" | "kopie" | "leegmaken" | "terugzetten";

/** Inhoud van een veld zoals we die bewaren. */
export interface VeldMomentopname {
  kop: string;
  tekst: string;
  /** Beeld-id's in volgorde. */
  beeld_ids: string[];
}

/** Een bewaarde versie zoals de editor hem toont. */
export interface HandoutVersie extends VeldMomentopname {
  id: string;
  veld_sleutel: string;
  met_beelden: boolean;
  oorzaak: VersieOorzaak;
  gemaakt_door: string | null;
  op: string;
}

/** Korte omschrijving van de oorzaak, in eenvoudige taal ("Zo stond het er vóór …"). */
export const OORZAAK_TEKST: Record<VersieOorzaak, string> = {
  opslaan: "vóór opslaan",
  meerdere: "vóór opslaan in meerdere hand-outs",
  kopie: "vóór kopiëren vanuit een andere hand-out",
  leegmaken: "vóór leegmaken",
  terugzetten: "vóór terugzetten van een eerdere versie",
};

const gelijkeLijst = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Is een momentopname leeg (geen tekst en geen beelden)? Een lege versie heeft geen zin om te bewaren. */
export const isLeegMoment = (m: VeldMomentopname) => m.tekst.trim() === "" && m.beeld_ids.length === 0;

/**
 * Moet de huidige inhoud als versie bewaard worden voordat hij overschreven wordt? Niet als hij leeg
 * is, niet als er niets verandert (zelfde kop, tekst en, bij `metBeelden`, beelden), en niet als
 * precies dit al de nieuwste versie is.
 */
export function moetBewaren(
  huidig: VeldMomentopname,
  nieuw: Partial<VeldMomentopname>,
  metBeelden: boolean,
  laatste: VeldMomentopname | null,
): boolean {
  if (isLeegMoment(huidig)) return false;
  const verandert =
    (nieuw.kop !== undefined && nieuw.kop !== huidig.kop) ||
    (nieuw.tekst !== undefined && nieuw.tekst !== huidig.tekst) ||
    (metBeelden && nieuw.beeld_ids !== undefined && !gelijkeLijst(nieuw.beeld_ids, huidig.beeld_ids));
  if (!verandert) return false;
  const zelfdeAlsLaatste =
    laatste !== null &&
    laatste.kop === huidig.kop &&
    laatste.tekst === huidig.tekst &&
    gelijkeLijst(laatste.beeld_ids, huidig.beeld_ids);
  return !zelfdeAlsLaatste;
}

/**
 * Welke versies weg mogen: per veld (type + veld) alles na de nieuwste `max`. `rijen` mogen in
 * willekeurige volgorde staan.
 */
export function teVerwijderen(
  rijen: readonly { id: string; type_sleutel: string; veld_sleutel: string; op: string }[],
  max = MAX_VERSIES_PER_VELD,
): string[] {
  const per = new Map<string, { id: string; op: string }[]>();
  for (const r of rijen) {
    const k = `${r.type_sleutel}\u0000${r.veld_sleutel}`;
    const lijst = per.get(k) ?? [];
    lijst.push(r);
    per.set(k, lijst);
  }
  return [...per.values()].flatMap((lijst) =>
    lijst
      .sort((a, b) => (a.op < b.op ? 1 : a.op > b.op ? -1 : 0))
      .slice(max)
      .map((r) => r.id),
  );
}

/** De beelden die nog in de beeldbank staan, in de volgorde van de versie (dubbele eruit). */
export function bestaandeBeelden(beeldIds: readonly string[], bestaand: ReadonlySet<string>): string[] {
  return [...new Set(beeldIds)].filter((id) => bestaand.has(id));
}

/** Eerste stuk van de tekst als voorproefje in de lijst. */
export function voorproefje(tekst: string, max = 160): string {
  const plat = tekst.replace(/\s+/g, " ").trim();
  if (!plat) return "(geen tekst)";
  return plat.length > max ? `${plat.slice(0, max - 1).trimEnd()}…` : plat;
}
