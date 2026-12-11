// De drie onderwerpen van het artikelfilter op de homepage (Pasvorm, Kleur,
// Stijl) afgeleid uit de blogcategorieën. Puur: bruikbaar in tests en overal.

export type Onderwerp = "pasvorm" | "kleur" | "stijl";

export const ONDERWERP_NAMEN: Record<Onderwerp, string> = { pasvorm: "Pasvorm", kleur: "Kleur", stijl: "Stijl" };

/** Woorden in een categorienaam per onderwerp (kleine letters, deel van de naam volstaat). */
const SLEUTELS: readonly [Onderwerp, readonly string[]][] = [
  // Eerst de specifieke onderwerpen: een bericht in "Garderobemanagement" én
  // "Kleuren dragen" gaat over kleur.
  ["kleur", ["kleur", "make-up", "beauty"]],
  ["pasvorm", ["bodytype", "figuur", "gezichtsvorm", "silhouet", "pasvorm"]],
  [
    "stijl",
    ["stijl", "garderobe", "mode", "winkel", "accessoire", "kledingcode", "imago", "stof", "lezersvra"],
  ],
];

/** Het onderwerp van een bericht op grond van zijn categorieën, of null als er geen past. */
export function onderwerpVan(categorieen: readonly (string | null | undefined)[]): Onderwerp | null {
  const namen = categorieen.map((c) => (c ?? "").toLowerCase()).filter(Boolean);
  for (const [onderwerp, woorden] of SLEUTELS) {
    if (namen.some((n) => woorden.some((w) => n.includes(w)))) return onderwerp;
  }
  return null;
}

/**
 * Kies per onderwerp de `perOnderwerp` nieuwste berichten (de invoer is al
 * nieuwste eerst) en geef ze terug in de volgorde van de invoer.
 */
export function kiesPerOnderwerp<T extends { categorie?: string | null; categorieen?: readonly string[] | null }>(
  berichten: readonly T[],
  perOnderwerp: number,
): { bericht: T; onderwerp: Onderwerp }[] {
  const tel: Record<Onderwerp, number> = { pasvorm: 0, kleur: 0, stijl: 0 };
  const uit: { bericht: T; onderwerp: Onderwerp }[] = [];
  for (const b of berichten) {
    const lijst = b.categorieen?.length ? b.categorieen : [b.categorie];
    const o = onderwerpVan(lijst);
    if (!o || tel[o] >= perOnderwerp) continue;
    tel[o] += 1;
    uit.push({ bericht: b, onderwerp: o });
  }
  return uit;
}
