// Hoe compleet is een hand-out? Pure rekenregels (zonder database), zodat ze te testen zijn.
//
// Een veld telt als ingevuld als er tekst in staat of als er minstens één beeld aan hangt: precies
// dan komt het in de PDF (zie isLeeg in de editor). De velden zijn de vaste velden van het sjabloon
// (tabel advies_velden), dezelfde lijst die de editor toont.

/** De inhoud van één sectie, zoveel als nodig is om te weten of hij leeg is. */
export interface VeldInhoud {
  veld_sleutel: string | null;
  tekst: string;
  /** Aantal gekoppelde beelden. */
  beelden: number;
}

export interface Volledigheid {
  ingevuld: number;
  totaal: number;
  /** Heel getal van 0 tot en met 100. */
  procent: number;
  /** Sleutels van de lege velden, in de volgorde van de velden. */
  leeg: string[];
}

/** Komt dit veld in de PDF? Tekst of een beeld is genoeg. */
export const heeftInhoud = (s: Pick<VeldInhoud, "tekst" | "beelden">) => s.tekst.trim() !== "" || s.beelden > 0;

/** Hoeveel van de vaste velden zijn ingevuld, en welke zijn nog leeg. Secties zonder vast veld tellen niet mee. */
export function volledigheid(velden: readonly { sleutel: string }[], secties: readonly VeldInhoud[]): Volledigheid {
  const gevuld = new Set(secties.filter((s) => s.veld_sleutel && heeftInhoud(s)).map((s) => s.veld_sleutel!));
  const leeg = velden.filter((v) => !gevuld.has(v.sleutel)).map((v) => v.sleutel);
  const totaal = velden.length;
  const ingevuld = totaal - leeg.length;
  return { ingevuld, totaal, procent: totaal ? Math.floor((ingevuld / totaal) * 100) : 100, leeg };
}

/** Volledigheid van elke hand-out uit één lijst secties van alle hand-outs. */
export function volledigheidPerType(
  types: readonly string[],
  velden: readonly { sleutel: string }[],
  secties: readonly (VeldInhoud & { type_sleutel: string })[],
): Record<string, Volledigheid> {
  const perType = new Map<string, VeldInhoud[]>(types.map((t) => [t, []]));
  for (const s of secties) perType.get(s.type_sleutel)?.push(s);
  return Object.fromEntries(types.map((t) => [t, volledigheid(velden, perType.get(t)!)]));
}

/**
 * Het eerstvolgende lege veld na `huidig` (in de volgorde van de velden). Na het laatste veld
 * begint hij weer bovenaan. Zonder huidig veld: het eerste lege veld. Null als alles is ingevuld.
 */
export function volgendLeegVeld(volgorde: readonly string[], leeg: readonly string[], huidig: string | null): string | null {
  if (leeg.length === 0) return null;
  const isLeeg = new Set(leeg);
  const start = huidig ? volgorde.indexOf(huidig) : -1;
  for (let i = 1; i <= volgorde.length; i++) {
    const kandidaat = volgorde[(start + i + volgorde.length) % volgorde.length];
    if (isLeeg.has(kandidaat) && kandidaat !== huidig) return kandidaat;
  }
  // Alleen het huidige veld is nog leeg (of de lege velden staan niet in de volgorde).
  return isLeeg.has(huidig ?? "") ? huidig : (leeg[0] ?? null);
}

/** Splitst de gekozen hand-outs in die waar al iets in het veld staat (wordt overschreven) en die waar het leeg is. */
export function splitsDoelen(doelen: readonly string[], gevuld: ReadonlySet<string>): { overschrijven: string[]; leeg: string[] } {
  return { overschrijven: doelen.filter((d) => gevuld.has(d)), leeg: doelen.filter((d) => !gevuld.has(d)) };
}
