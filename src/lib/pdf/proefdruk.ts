// "Alle hand-outs bekijken": namen en teksten voor het zipbestand met een voorbeeld-PDF van elke
// hand-out (om alles in één keer na te lezen). Puur, zodat het te testen is; de route staat in
// src/app/admin/types/alle-pdfs/route.ts.

/** Na zoveel seconden beginnen we niet meer aan een nieuwe PDF (de route mag 300 seconden duren). */
export const PROEFDRUK_STOP_NA_SECONDEN = 240;

const veilig = (s: string) => s.replace(/[^A-Za-z0-9_-]/g, "") || "x";

/** Pad van een PDF in het zipbestand: per figuur een map, bijv. "A/6A.pdf". */
export const proefdrukPad = (letter: string, sleutel: string) => `${veilig(letter)}/${veilig(sleutel)}.pdf`;

/** Naam van het zipbestand, bijv. "hand-outs-A-2026-12-10.zip" of "hand-outs-alle-2026-12-10.zip". */
export function proefdrukBestandsnaam(letter: string, datum: string): string {
  return `hand-outs-${letter ? veilig(letter) : "alle"}-${datum.replace(/[^0-9-]/g, "")}.zip`;
}

const handouts = (n: number) => `${n} ${n === 1 ? "hand-out" : "hand-outs"}`;

/** Uitleg die als eerste in het zipbestand staat (zo begint de download meteen). */
export function leesMijTekst(v: { aantal: number; letter: string; klantnaam: string; datum: string }): string {
  return [
    `Voorbeeld-PDF's van ${handouts(v.aantal)}${v.letter ? ` van figuur ${v.letter}` : ""}`,
    `Gemaakt op ${v.datum}.`,
    "",
    `Dit zijn voorbeelden om na te lezen. Er staat een verzonnen klantnaam in (${v.klantnaam}).`,
    "Er is niets naar klanten gestuurd.",
    "",
    "Per figuur is er een map. In elke map staat per hand-out een PDF, bijvoorbeeld 6A.pdf.",
    "Zie je een fout? Pas hem aan in het beheer onder Hand-outs. Nieuwe klanten krijgen dan de nieuwe tekst.",
    "",
    "Staat er ook een bestand NIET GELUKT.txt in? Daarin lees je welke hand-outs ontbreken.",
    "",
  ].join("\r\n");
}

/**
 * Lijst van wat niet in het zipbestand kwam: hand-outs waarvan de PDF niet lukte, en hand-outs
 * waar geen tijd meer voor was. Null als alles gelukt is.
 */
export function nietGeluktTekst(v: { mislukt: string[]; geenTijd: string[] }): string | null {
  if (v.mislukt.length === 0 && v.geenTijd.length === 0) return null;
  const regels: string[] = [];
  if (v.mislukt.length) {
    regels.push(
      `Van deze ${handouts(v.mislukt.length)} kon geen PDF worden gemaakt:`,
      v.mislukt.join(", "),
      "Open ze in het beheer en klik op 'PDF' om te zien wat er misgaat.",
      "",
    );
  }
  if (v.geenTijd.length) {
    regels.push(
      `Voor deze ${handouts(v.geenTijd.length)} was er geen tijd meer:`,
      v.geenTijd.join(", "),
      "Download ze apart: kies in het beheer bij Hand-outs eerst één figuur en klik dan op 'Alle hand-outs bekijken'.",
      "",
    );
  }
  return regels.join("\r\n");
}
