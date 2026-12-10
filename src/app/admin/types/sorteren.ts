// Sorteren van de lijst met hand-outs door op een kolomkop te klikken (zonder React, zodat het te testen is).

export type SorteerKolom = "type" | "titel" | "ingevuld" | "beelden" | "bewerkt";
export type Richting = "op" | "af";

export const SORTEER_KOLOMMEN: readonly SorteerKolom[] = ["type", "titel", "ingevuld", "beelden", "bewerkt"];

/** Leest ?sorteer= en ?richting= uit de adresbalk; onbekende waarden worden de standaard (type, oplopend). */
export function leesSortering(sorteer?: string, richting?: string): { kolom: SorteerKolom; richting: Richting } {
  const kolom = SORTEER_KOLOMMEN.includes(sorteer as SorteerKolom) ? (sorteer as SorteerKolom) : "type";
  return { kolom, richting: richting === "af" ? "af" : "op" };
}

/**
 * De richting na een klik op een kolomkop: dezelfde kolom nog eens = omdraaien. Een nieuwe kolom begint met
 * wat je meestal wilt zien: tekst en code van A naar Z, getallen en datums met de hoogste/nieuwste bovenaan.
 */
export function volgendeRichting(huidig: { kolom: SorteerKolom; richting: Richting }, kolom: SorteerKolom): Richting {
  if (huidig.kolom === kolom) return huidig.richting === "op" ? "af" : "op";
  return kolom === "type" || kolom === "titel" ? "op" : "af";
}

export interface SorteerRij {
  sleutel: string;
  titel: string;
  /** Volgorde van de code (bijv. 1X vóór 2A), zoals sorteerSleutel die geeft. */
  volgorde: number;
  procent: number;
  beelden: number;
  /** ISO-datum of null (nooit bewerkt). */
  bewerkt: string | null;
}

/** Sorteert een kopie. Bij gelijke waarden blijft de volgorde van de code; nooit bewerkt staat altijd onderaan. */
export function sorteerRijen<T extends SorteerRij>(rijen: readonly T[], kolom: SorteerKolom, richting: Richting): T[] {
  const teken = richting === "op" ? 1 : -1;
  const vergelijk = (a: T, b: T): number => {
    switch (kolom) {
      case "type":
        return teken * (a.volgorde - b.volgorde);
      case "titel":
        return teken * a.titel.localeCompare(b.titel, "nl", { numeric: true, sensitivity: "base" });
      case "ingevuld":
        return teken * (a.procent - b.procent);
      case "beelden":
        return teken * (a.beelden - b.beelden);
      case "bewerkt":
        if (!a.bewerkt || !b.bewerkt) return a.bewerkt === b.bewerkt ? 0 : a.bewerkt ? -1 : 1;
        return teken * (Date.parse(a.bewerkt) - Date.parse(b.bewerkt));
    }
  };
  return [...rijen].sort((a, b) => vergelijk(a, b) || a.volgorde - b.volgorde);
}
