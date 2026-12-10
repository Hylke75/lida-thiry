// Pure regels voor de blogcategorieën: de boom (hoofd- en subcategorieën, zoals
// op de oude WordPress-site), filteren (een hoofdcategorie toont ook de
// berichten van haar subcategorieën) en tellen (alleen berichten die de
// categorie zelf hebben, zoals WordPress telt). Geen database of Next.js.

export interface BlogCategorie {
  naam: string;
  /** Slug op de oude site (lidathiry.nl/categorie/<wp_slug>/), of null. */
  wp_slug: string | null;
  /** Naam van de hoofdcategorie, of null. */
  ouder: string | null;
  volgorde: number;
}

export interface CategorieTelling {
  naam: string;
  aantal: number;
  kinderen: { naam: string; aantal: number }[];
}

const sleutel = (s: string) => s.trim().toLowerCase();
const sorteer = (a: Pick<BlogCategorie, "naam" | "volgorde">, b: Pick<BlogCategorie, "naam" | "volgorde">) =>
  a.volgorde - b.volgorde || a.naam.localeCompare(b.naam, "nl");

/**
 * De categorienamen waarop gefilterd wordt voor `naam`: de categorie zelf en al
 * haar subcategorieën (ook dieper), met de schrijfwijze uit de lijst. Een
 * onbekende categorie filtert alleen op zichzelf.
 */
export function categorieFilter(naam: string, categorieen: readonly BlogCategorie[]): string[] {
  const gevonden = categorieen.find((c) => sleutel(c.naam) === sleutel(naam));
  if (!gevonden) return [naam.trim()];
  const uit = [gevonden.naam];
  for (let i = 0; i < uit.length && uit.length <= categorieen.length; i++) {
    for (const c of categorieen) {
      if (c.ouder && sleutel(c.ouder) === sleutel(uit[i]) && !uit.includes(c.naam)) uit.push(c.naam);
    }
  }
  return uit;
}

/** De categorie zoals ze in de lijst staat (andere hoofdletters in de URL mogen), of de invoer zelf. */
export function canoniekeCategorie(naam: string, categorieen: readonly BlogCategorie[]): string {
  return categorieen.find((c) => sleutel(c.naam) === sleutel(naam))?.naam ?? naam.trim();
}

/**
 * Het categorieoverzicht van de blog: hoofdcategorieën met daaronder hun
 * subcategorieën, elk met het aantal berichten dat die categorie zelf heeft (zoals
 * WordPress telt). Lege categorieën vallen weg (een hoofdcategorie blijft staan
 * als een subcategorie berichten heeft). Categorieën die in berichten voorkomen
 * maar niet in de lijst staan, worden hoofdcategorieën.
 */
export function telCategorieen(categorieen: readonly BlogCategorie[], perBericht: readonly (readonly string[])[]): CategorieTelling[] {
  const aantal = new Map<string, number>();
  const naamVan = new Map<string, string>();
  for (const c of categorieen) naamVan.set(sleutel(c.naam), c.naam);
  for (const lijst of perBericht) {
    for (const k of new Set(lijst.map(sleutel).filter(Boolean))) aantal.set(k, (aantal.get(k) ?? 0) + 1);
  }
  const alle: BlogCategorie[] = [...categorieen];
  for (const k of aantal.keys()) {
    if (naamVan.has(k)) continue;
    const naam = perBericht.flat().find((n) => sleutel(n) === k)!.trim();
    naamVan.set(k, naam);
    alle.push({ naam, wp_slug: null, ouder: null, volgorde: 0 });
  }
  const bestaat = new Set(alle.map((c) => sleutel(c.naam)));
  const isHoofd = (c: BlogCategorie) => !c.ouder || !bestaat.has(sleutel(c.ouder)) || sleutel(c.ouder) === sleutel(c.naam);
  const tel = (c: BlogCategorie) => aantal.get(sleutel(c.naam)) ?? 0;
  return alle
    .filter(isHoofd)
    .sort(sorteer)
    .map((h) => ({
      naam: h.naam,
      aantal: tel(h),
      // Eén niveau diep, zoals op de oude site; diepere categorieën staan onder hun eigen ouder niet apart.
      kinderen: alle
        .filter((c) => !isHoofd(c) && sleutel(c.ouder!) === sleutel(h.naam))
        .sort(sorteer)
        .map((c) => ({ naam: c.naam, aantal: tel(c) }))
        .filter((c) => c.aantal > 0),
    }))
    .filter((h) => h.aantal > 0 || h.kinderen.length > 0);
}

/**
 * De oude adressen van de categorieën op de WordPress-site en hun nieuwe adres:
 * /categorie/<slug> en voor een subcategorie ook /categorie/<ouder>/<slug>.
 */
export function oudeCategoriePaden(categorieen: readonly BlogCategorie[]): { van: string; naar: string }[] {
  const uit: { van: string; naar: string }[] = [];
  for (const c of categorieen) {
    if (!c.wp_slug) continue;
    const naar = `/blog?categorie=${encodeURIComponent(c.naam)}`;
    uit.push({ van: `/categorie/${c.wp_slug}`, naar });
    const ouder = c.ouder ? categorieen.find((o) => sleutel(o.naam) === sleutel(c.ouder!)) : undefined;
    if (ouder?.wp_slug) uit.push({ van: `/categorie/${ouder.wp_slug}/${c.wp_slug}`, naar });
  }
  return uit;
}

/**
 * Keuzelijst voor het beheer: de categorieën uit de lijst plus categorieën die in
 * berichten voorkomen maar niet in de lijst staan, hoofdcategorieën gesorteerd met
 * elk hun subcategorieën erachter.
 */
export function categorieOpties(lijst: readonly BlogCategorie[], gebruikt: readonly (string | null | undefined)[]): { naam: string; ouder: string | null }[] {
  const bekend = new Set(lijst.map((c) => sleutel(c.naam)));
  const extra = new Map<string, string>();
  for (const g of gebruikt) {
    const naam = g?.trim();
    if (naam && !bekend.has(sleutel(naam)) && !extra.has(sleutel(naam))) extra.set(sleutel(naam), naam);
  }
  const alle: BlogCategorie[] = [...lijst, ...[...extra.values()].map((naam) => ({ naam, wp_slug: null, ouder: null, volgorde: 0 }))];
  const namen = new Set(alle.map((c) => c.naam));
  const hoofden = alle.filter((c) => !c.ouder || !namen.has(c.ouder)).sort(sorteer);
  return hoofden.flatMap((h) => [
    { naam: h.naam, ouder: null },
    ...alle.filter((c) => c.ouder === h.naam && c !== h).sort(sorteer).map((c) => ({ naam: c.naam, ouder: h.naam })),
  ]);
}
