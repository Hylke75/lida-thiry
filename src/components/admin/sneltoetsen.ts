// Pure regels voor de sneltoetsen in het beheer (zonder React of DOM), zodat ze te testen zijn.

type Toets = { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean };

/** Of de toets "?" is (zonder Ctrl, ⌘ of Alt): opent het overzicht met sneltoetsen. */
export const isHulpToets = (e: Toets) => e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey;

/** Attribuut voor een formulier dat met Ctrl+S / ⌘S verstuurd mag worden. */
export const OPSLAAN_ATTRIBUUT = "data-sneltoets-opslaan";

/**
 * Welk formulier Ctrl+S opslaat, als er meerdere op de pagina staan (bijv. de blokken bij Teksten):
 * het formulier waarin de cursor staat; anders het enige formulier met wijzigingen; anders het enige
 * formulier. Geeft -1 als niet duidelijk is welk formulier bedoeld is.
 */
export function kiesOpslaanFormulier(lijst: readonly { focus: boolean; gewijzigd: boolean }[]): number {
  const metFocus = lijst.findIndex((f) => f.focus);
  if (metFocus !== -1) return metFocus;
  const gewijzigd = lijst.flatMap((f, i) => (f.gewijzigd ? [i] : []));
  if (gewijzigd.length === 1) return gewijzigd[0];
  return lijst.length === 1 ? 0 : -1;
}

/** De sneltoetsen zoals ze in het overzicht staan. */
export const SNELTOETSEN: readonly { toetsen: string[]; wat: string; uitleg: string }[] = [
  { toetsen: ["/", "Ctrl+K"], wat: "Zoeken", uitleg: "Zet de cursor in het zoekvak bovenaan." },
  {
    toetsen: ["Ctrl+S", "⌘S"],
    wat: "Opslaan",
    uitleg: "Bewaart je werk in de blog, bij pagina's, bij teksten, in de hand-outs en in de nieuwsbrief.",
  },
  { toetsen: ["Esc"], wat: "Sluiten", uitleg: "Doet een venster of uitleg weer dicht." },
  { toetsen: ["←", "→"], wat: "Vorige / volgende", uitleg: "Bladert door de stappen van de rondleiding." },
  { toetsen: ["?"], wat: "Dit overzicht", uitleg: "Laat deze lijst met sneltoetsen zien." },
];
