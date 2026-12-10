// Pure hulpjes voor bladeren door lange lijsten in het beheer (?pagina=N). Geen
// database of Next.js hier, zodat alles los te testen is. Bij Bladeren.tsx.

/** Standaard aantal rijen per pagina. */
export const PER_BLAD = 50;

/** Leest ?pagina= (tekst of lijst) als geheel getal ≥ 1; alles wat raar is wordt 1. */
export function leesBladNummer(ruw: string | string[] | undefined): number {
  const waarde = Array.isArray(ruw) ? ruw[0] : ruw;
  if (!waarde || !/^\d{1,6}$/.test(waarde)) return 1;
  return Math.max(1, Number(waarde));
}

/** Aantal pagina's voor een totaal (minimaal 1, ook bij een lege lijst). */
export function aantalBladen(totaal: number | null | undefined, per = PER_BLAD): number {
  return Math.max(1, Math.ceil(Math.max(0, totaal ?? 0) / Math.max(1, per)));
}

/**
 * Bereik (van/tot, inclusief) voor `.range()` op pagina `pagina`, met één rij
 * extra aan beide kanten. Die buren zie je niet in de lijst, maar ze vertellen
 * of een groep (bijv. een dag) al op de vorige pagina begon of doorloopt.
 */
export function bladBereik(pagina: number, per = PER_BLAD): { van: number; tot: number } {
  const start = (Math.max(1, pagina) - 1) * per;
  return { van: Math.max(0, start - 1), tot: start + per };
}

/** Splitst het resultaat van `bladBereik` in de buur ervoor, de rijen van deze pagina en de buur erna. */
export function splitsBlad<T>(
  rijen: T[],
  pagina: number,
  per = PER_BLAD,
): { voor: T | null; rijen: T[]; na: T | null } {
  const metVoor = pagina > 1;
  const eerste = metVoor ? 1 : 0;
  const eigen = rijen.slice(eerste, eerste + per);
  return {
    voor: metVoor ? (rijen[0] ?? null) : null,
    rijen: eigen,
    na: rijen[eerste + per] ?? null,
  };
}

export interface Groep<T> {
  sleutel: string;
  rijen: T[];
  /** De groep begon al op de vorige pagina. */
  vervolg: boolean;
  /** De groep gaat verder op de volgende pagina. */
  gaatDoor: boolean;
}

/** Groepeert opeenvolgende rijen met dezelfde sleutel (de lijst is al gesorteerd), met de buren als rand. */
export function groepeer<T>(blad: { voor: T | null; rijen: T[]; na: T | null }, sleutel: (r: T) => string): Groep<T>[] {
  const uit: Groep<T>[] = [];
  for (const r of blad.rijen) {
    const s = sleutel(r);
    const laatste = uit.at(-1);
    if (laatste?.sleutel === s) laatste.rijen.push(r);
    else uit.push({ sleutel: s, rijen: [r], vervolg: false, gaatDoor: false });
  }
  const eerste = uit[0];
  const laatste = uit.at(-1);
  if (eerste && blad.voor && sleutel(blad.voor) === eerste.sleutel) eerste.vervolg = true;
  if (laatste && blad.na && sleutel(blad.na) === laatste.sleutel) laatste.gaatDoor = true;
  return uit;
}

/** Adres van een pagina met de huidige filters; lege waarden en pagina 1 worden weggelaten. */
export function bladHref(pad: string, filters: Record<string, string | undefined>, pagina: number): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) if (v && k !== "pagina") p.set(k, v);
  if (pagina > 1) p.set("pagina", String(pagina));
  const s = p.toString();
  return s ? `${pad}?${s}` : pad;
}

/** "1 resultaat" of "123 resultaten" (met punt voor duizendtallen). */
export function aantalTekst(totaal: number, enkel = "resultaat", meer = "resultaten"): string {
  return `${totaal.toLocaleString("nl-NL")} ${totaal === 1 ? enkel : meer}`;
}
