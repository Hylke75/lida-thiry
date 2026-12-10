// Pure regels voor de structuur van pagina's (kennisbank): een pagina kan een
// hoofdpagina hebben. Het webadres blijft één segment (/<slug>); de hoofdpagina
// bepaalt het kruimelpad, het blok {onderliggende_paginas} en "Meer over …".
// Geen database of netwerk: bruikbaar in de browser, op de server en in tests.

/** Hoe diep het kruimelpad hooguit teruggaat (Home › … › pagina). */
export const KRUIMEL_NIVEAUS = 3;

/** Hoeveel verwante pagina's "Meer over …" onderaan een pagina toont. */
export const MEER_OVER_MAX = 6;

export interface BoomKnoop {
  id: string;
  titel: string;
  volgorde: number;
  hoofdpagina_id: string | null;
}

/** Volgorde, dan titel (zoals in het blok {onderliggende_paginas}). */
export function opBoomVolgorde(a: Pick<BoomKnoop, "volgorde" | "titel">, b: Pick<BoomKnoop, "volgorde" | "titel">): number {
  return a.volgorde - b.volgorde || a.titel.localeCompare(b.titel, "nl");
}

/** Alle pagina's onder `id` (kinderen, kleinkinderen, …), zonder `id` zelf. Bestand tegen kringlopen. */
export function nakomelingen(id: string, rijen: readonly Pick<BoomKnoop, "id" | "hoofdpagina_id">[]): Set<string> {
  const kinderenVan = new Map<string, string[]>();
  for (const r of rijen) {
    if (!r.hoofdpagina_id) continue;
    kinderenVan.set(r.hoofdpagina_id, [...(kinderenVan.get(r.hoofdpagina_id) ?? []), r.id]);
  }
  const uit = new Set<string>();
  const te = [...(kinderenVan.get(id) ?? [])];
  while (te.length) {
    const k = te.pop()!;
    if (k === id || uit.has(k)) continue;
    uit.add(k);
    te.push(...(kinderenVan.get(k) ?? []));
  }
  return uit;
}

/**
 * Foutmelding als pagina `id` niet onder `hoofdpaginaId` mag staan, anders null:
 * niet onder zichzelf, de hoofdpagina moet bestaan en mag niet onder deze pagina
 * hangen (dat zou een kringloop geven: A onder B onder A).
 */
export function hoofdpaginaFout(
  id: string,
  hoofdpaginaId: string | null,
  rijen: readonly Pick<BoomKnoop, "id" | "hoofdpagina_id" | "titel">[],
): string | null {
  if (!hoofdpaginaId) return null;
  if (hoofdpaginaId === id) return "Een pagina kan niet onder zichzelf staan. Kies een andere hoofdpagina.";
  const ouder = rijen.find((r) => r.id === hoofdpaginaId);
  if (!ouder) return "De gekozen hoofdpagina bestaat niet (meer). Kies een andere hoofdpagina.";
  if (nakomelingen(id, rijen).has(hoofdpaginaId)) {
    return `‘${ouder.titel}’ staat zelf al onder deze pagina, dus hij kan niet de hoofdpagina zijn. Kies een andere hoofdpagina.`;
  }
  return null;
}

/**
 * De keten van hoofdpagina's boven `id`, van boven naar beneden (zonder de pagina
 * zelf), hooguit `max` niveaus. Ontbreekt een hoofdpagina in `rijen` (bijv. omdat
 * hij een concept is), dan stopt de keten daar.
 */
export function voorouders<T extends Pick<BoomKnoop, "id" | "hoofdpagina_id">>(id: string, rijen: readonly T[], max = KRUIMEL_NIVEAUS): T[] {
  const perId = new Map(rijen.map((r) => [r.id, r]));
  const uit: T[] = [];
  const gezien = new Set([id]);
  let ouderId = perId.get(id)?.hoofdpagina_id ?? null;
  while (ouderId && uit.length < max && !gezien.has(ouderId)) {
    const ouder = perId.get(ouderId);
    if (!ouder) break;
    uit.unshift(ouder);
    gezien.add(ouderId);
    ouderId = ouder.hoofdpagina_id;
  }
  return uit;
}

/** De pagina's direct onder `id`, op volgorde (dan titel). */
export function kinderen<T extends BoomKnoop>(id: string, rijen: readonly T[]): T[] {
  return rijen.filter((r) => r.hoofdpagina_id === id && r.id !== id).sort(opBoomVolgorde);
}

/** Andere pagina's onder dezelfde hoofdpagina (zonder `id` zelf), hooguit `max`. */
export function verwantePaginas<T extends BoomKnoop>(id: string, rijen: readonly T[], max = MEER_OVER_MAX): T[] {
  const zelf = rijen.find((r) => r.id === id);
  if (!zelf?.hoofdpagina_id) return [];
  return kinderen(zelf.hoofdpagina_id, rijen)
    .filter((r) => r.id !== id)
    .slice(0, max);
}

/**
 * Alle pagina's als boom, diepte-eerst: elke pagina direct gevolgd door de
 * pagina's eronder (ingesprongen met `diepte`). Pagina's waarvan de hoofdpagina
 * ontbreekt staan op het hoogste niveau; een kringloop breekt veilig af.
 */
export function alsBoom<T extends BoomKnoop>(rijen: readonly T[], vergelijk: (a: T, b: T) => number = opBoomVolgorde): { pagina: T; diepte: number }[] {
  const ids = new Set(rijen.map((r) => r.id));
  const kinderenVan = new Map<string | null, T[]>();
  for (const r of rijen) {
    const ouder = r.hoofdpagina_id && ids.has(r.hoofdpagina_id) && r.hoofdpagina_id !== r.id ? r.hoofdpagina_id : null;
    kinderenVan.set(ouder, [...(kinderenVan.get(ouder) ?? []), r]);
  }
  for (const lijst of kinderenVan.values()) lijst.sort(vergelijk);
  const uit: { pagina: T; diepte: number }[] = [];
  const gezien = new Set<string>();
  const loop = (ouder: string | null, diepte: number) => {
    for (const r of kinderenVan.get(ouder) ?? []) {
      if (gezien.has(r.id)) continue;
      gezien.add(r.id);
      uit.push({ pagina: r, diepte });
      loop(r.id, diepte + 1);
    }
  };
  loop(null, 0);
  // Wat in een kringloop zat (en dus nergens onder het hoogste niveau hing): achteraan.
  for (const r of [...rijen].sort(vergelijk)) {
    if (gezien.has(r.id)) continue;
    gezien.add(r.id);
    uit.push({ pagina: r, diepte: 0 });
    loop(r.id, 1);
  }
  return uit;
}

/** De pagina's die als hoofdpagina van `id` gekozen kunnen worden: alles behalve de pagina zelf en wat eronder staat. */
export function hoofdpaginaKeuzes<T extends BoomKnoop>(id: string, rijen: readonly T[]): { pagina: T; diepte: number }[] {
  const uitgesloten = nakomelingen(id, rijen);
  uitgesloten.add(id);
  return alsBoom(rijen.filter((r) => !uitgesloten.has(r.id)));
}

/**
 * De foto voor een paginakaart: de omslag, of anders de eerste foto in de tekst
 * (`![…](https://…)`). Zo krijgt een kaart een beeld zonder dat de pagina zelf
 * een grote omslag bovenaan krijgt. Geen foto: null (de kaart toont een rustig vlak).
 */
export function kaartFoto(omslag: string | null | undefined, inhoud: string | null | undefined): string | null {
  const eigen = omslag?.trim();
  if (eigen) return eigen;
  const m = /!\[[^\]\n]*\]\((https:\/\/[^)\s]+)\)/.exec(inhoud ?? "");
  return m ? m[1] : null;
}

/**
 * De korte tekst voor een paginakaart: de intro, of anders de eerste gewone
 * alinea van de tekst (geen kop, lijst, citaat, foto of blok), zonder opmaak.
 * De kaart kort hem zelf in tot drie regels.
 */
export function kaartTekst(intro: string | null | undefined, inhoud: string | null | undefined): string {
  const eigen = (intro ?? "").replace(/\s+/g, " ").trim();
  if (eigen) return eigen;
  for (const alinea of (inhoud ?? "").split(/\n\s*\n/)) {
    const t = alinea.trim();
    if (!t || /^(#|-\s|\d+\.\s|>|!\[|\{)/.test(t)) continue;
    const kaal = t
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\*\*?|__/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (kaal) return kaal.length > 320 ? `${kaal.slice(0, 317).replace(/\s+\S*$/, "")}…` : kaal;
  }
  return "";
}
