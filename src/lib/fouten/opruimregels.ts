// Bewaartermijnen voor het opruimen in ./opruimen.ts (puur, zodat ze te testen zijn).

export const OPRUIM_REGELS = {
  /** Open meldingen uit deze bronnen verdwijnen als ze zo lang niet meer zijn gezien. */
  openbareBronnen: ["browser", "csp"] as readonly string[],
  openMeldingDagen: 90,
  /** Hartslagregels van geplande taken (de status kijkt hooguit 35 dagen terug). */
  hartslagDagen: 90,
} as const;

/** Het tijdstip `dagen` dagen vóór `nu`. */
export function opruimGrens(nu: Date, dagen: number): Date {
  return new Date(nu.getTime() - dagen * 24 * 60 * 60 * 1000);
}
