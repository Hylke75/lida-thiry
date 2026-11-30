// Indeling van de hand-out (puur, ook bruikbaar in de browser voor het voorbeeld in het beheer).

/** Onderdelen over de hele breedte (vanaf de kleuren); de rest staat met beelden links. */
export const BREDE_VELDEN: ReadonlySet<string> = new Set([
  "kleuren",
  "sjaals",
  "sieraden",
  "riemen",
  "schoenen",
  "tassen",
  "broeken",
  "rokken",
  "tops",
  "jasjes",
  "jurken",
]);

/** Deze onderdelen beginnen in de PDF op een nieuwe pagina. */
export const NIEUWE_PAGINA: ReadonlySet<string> = new Set(["kleuren", "broeken", "rokken", "tops", "jasjes", "jurken"]);
