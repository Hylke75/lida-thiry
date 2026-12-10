// Pure regels voor de onderhoudsroute POST /api/onderhoud/paginas-bijwerken:
// het verzoek controleren voordat er iets in de database verandert. Geen
// database of Next.js hier, zodat alles los te testen is.

/** Hooguit zoveel pagina's per verzoek (de route mag 300 s duren). */
export const MAX_PAGINAS_PER_VERZOEK = 40;
/** Hooguit zoveel oude adressen per pagina. */
export const MAX_OUDE_PADEN = 20;

/** Tekstvelden die een verzoek mag wijzigen (lengtes en inhoud controleert valideerPagina daarna). */
const TEKSTVELDEN = ["titel", "intro", "inhoud", "menu_label", "seo_titel", "seo_omschrijving", "omslag_alt"] as const;
const JA_NEE_VELDEN = ["in_menu", "in_footer"] as const;
const TOEGESTAAN = new Set<string>([
  "slug",
  ...TEKSTVELDEN,
  ...JA_NEE_VELDEN,
  "volgorde",
  "omslag_url",
  "hoofdpagina",
  "publiceren",
  "oude_paden",
]);

export type PaginaVeldWijziging = Partial<
  Record<(typeof TEKSTVELDEN)[number], string> &
    Record<(typeof JA_NEE_VELDEN)[number], boolean> & { volgorde: number; omslag_url: string | null }
>;

export interface PaginaBijwerking {
  slug: string;
  /** Alleen de meegestuurde velden; de rest blijft zoals hij is. */
  velden: PaginaVeldWijziging;
  /** Slug van de hoofdpagina, null = geen hoofdpagina, undefined = niet wijzigen. */
  hoofdpagina?: string | null;
  publiceren: boolean;
  oude_paden: string[];
}

/** Eén pagina uit het verzoek: goed (om uit te voeren) of fout (komt zo in het rapport). */
export type GelezenPagina = { ok: true; waarde: PaginaBijwerking } | { ok: false; slug: string | null; fouten: string[] };

export type GelezenVerzoek = { ok: true; paginas: GelezenPagina[] } | { ok: false; fout: string };

/** Leest één pagina uit het verzoek; onbekende velden en verkeerde soorten zijn fouten (tikfouten vallen zo op). */
export function leesPaginaBijwerking(ruw: unknown): GelezenPagina {
  if (!ruw || typeof ruw !== "object" || Array.isArray(ruw)) return { ok: false, slug: null, fouten: ["Elke pagina moet een object zijn, bijv. { \"slug\": \"kleuradvies\" }."] };
  const o = ruw as Record<string, unknown>;
  const slug = typeof o.slug === "string" ? o.slug.trim() : "";
  const fouten: string[] = [];
  if (!slug) fouten.push("slug ontbreekt (het webadres van een bestaande pagina, bijv. \"kleuradvies\").");
  for (const k of Object.keys(o)) if (!TOEGESTAAN.has(k)) fouten.push(`Onbekend veld "${k}".`);

  const velden: PaginaVeldWijziging = {};
  for (const k of TEKSTVELDEN) {
    if (o[k] === undefined) continue;
    if (typeof o[k] === "string") velden[k] = o[k] as string;
    else fouten.push(`${k} moet tekst zijn.`);
  }
  for (const k of JA_NEE_VELDEN) {
    if (o[k] === undefined) continue;
    if (typeof o[k] === "boolean") velden[k] = o[k] as boolean;
    else fouten.push(`${k} moet true of false zijn.`);
  }
  if (o.volgorde !== undefined) {
    if (typeof o.volgorde === "number" && Number.isInteger(o.volgorde) && Math.abs(o.volgorde) <= 9999) velden.volgorde = o.volgorde;
    else fouten.push("volgorde moet een geheel getal zijn (-9999 tot 9999).");
  }
  if (o.omslag_url !== undefined) {
    if (o.omslag_url === null || typeof o.omslag_url === "string") velden.omslag_url = (o.omslag_url as string | null)?.trim() || null;
    else fouten.push("omslag_url moet een https-adres of null zijn.");
  }

  let hoofdpagina: string | null | undefined;
  if (o.hoofdpagina !== undefined) {
    if (o.hoofdpagina === null || o.hoofdpagina === "") hoofdpagina = null;
    else if (typeof o.hoofdpagina === "string") {
      hoofdpagina = o.hoofdpagina.trim().replace(/^\/+|\/+$/g, "");
      if (hoofdpagina === slug) fouten.push("Een pagina kan niet zijn eigen hoofdpagina zijn.");
    } else fouten.push("hoofdpagina moet de slug van een pagina zijn, of null.");
  }

  let publiceren = false;
  if (o.publiceren !== undefined) {
    if (typeof o.publiceren === "boolean") publiceren = o.publiceren;
    else fouten.push("publiceren moet true of false zijn.");
  }

  let oudePaden: string[] = [];
  if (o.oude_paden !== undefined) {
    if (!Array.isArray(o.oude_paden) || o.oude_paden.some((p) => typeof p !== "string")) fouten.push("oude_paden moet een lijst met adressen zijn, bijv. [\"/kleuren/herfst/\"].");
    else if (o.oude_paden.length > MAX_OUDE_PADEN) fouten.push(`Hooguit ${MAX_OUDE_PADEN} oude_paden per pagina.`);
    else oudePaden = [...new Set((o.oude_paden as string[]).map((p) => p.trim()).filter(Boolean))];
  }

  if (fouten.length) return { ok: false, slug: slug || null, fouten };
  return { ok: true, waarde: { slug, velden, ...(hoofdpagina !== undefined ? { hoofdpagina } : {}), publiceren, oude_paden: oudePaden } };
}

/**
 * Leest het hele verzoek: { "paginas": [ … ] } met 1 tot 40 pagina's. Een fout in
 * de vorm van het verzoek is fataal (400); een fout in één pagina niet: die komt
 * als foutregel in het rapport en de andere pagina's gaan gewoon door. Een slug
 * die twee keer voorkomt, geeft bij de tweede keer een foutregel.
 */
export function leesBijwerkVerzoek(body: unknown): GelezenVerzoek {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, fout: "Stuur JSON mee: { \"paginas\": [ { \"slug\": \"…\", … } ] }." };
  const lijst = (body as Record<string, unknown>).paginas;
  if (!Array.isArray(lijst) || lijst.length === 0) return { ok: false, fout: "Geef paginas: een lijst met minstens één pagina." };
  if (lijst.length > MAX_PAGINAS_PER_VERZOEK) return { ok: false, fout: `Hooguit ${MAX_PAGINAS_PER_VERZOEK} pagina's per verzoek (nu ${lijst.length}). Verdeel ze over meerdere verzoeken.` };
  const gezien = new Set<string>();
  const paginas = lijst.map((ruw): GelezenPagina => {
    const p = leesPaginaBijwerking(ruw);
    if (!p.ok) return p;
    if (gezien.has(p.waarde.slug)) return { ok: false, slug: p.waarde.slug, fouten: ["Deze pagina staat al eerder in het verzoek."] };
    gezien.add(p.waarde.slug);
    return p;
  });
  return { ok: true, paginas };
}

/**
 * De invoer voor valideerPagina: de huidige waarden van de pagina met de
 * meegestuurde velden eroverheen (het webadres blijft gelijk).
 */
export function samengevoegdeInvoer(
  huidig: {
    titel: string;
    slug: string;
    intro: string;
    inhoud: string;
    omslag_url: string | null;
    omslag_alt: string;
    in_menu: boolean;
    in_footer: boolean;
    menu_label: string;
    volgorde: number;
    seo_titel: string;
    seo_omschrijving: string;
    niet_indexeren: boolean;
  },
  velden: PaginaVeldWijziging,
  hoofdpaginaId?: string | null,
): Record<string, unknown> {
  return {
    titel: huidig.titel,
    slug: huidig.slug,
    intro: huidig.intro,
    inhoud: huidig.inhoud,
    omslag_url: huidig.omslag_url,
    omslag_alt: huidig.omslag_alt,
    in_menu: huidig.in_menu,
    in_footer: huidig.in_footer,
    menu_label: huidig.menu_label,
    volgorde: huidig.volgorde,
    seo_titel: huidig.seo_titel,
    seo_omschrijving: huidig.seo_omschrijving,
    niet_indexeren: huidig.niet_indexeren,
    ...velden,
    ...(hoofdpaginaId !== undefined ? { hoofdpagina_id: hoofdpaginaId } : {}),
  };
}
