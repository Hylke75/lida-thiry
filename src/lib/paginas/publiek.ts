import "server-only";
import { cache } from "react";
import { publiekClient, publiekGecached } from "../cache/publiek";
import { bouwMenu, PAGINA_VELDEN, type MenuItem, type MenuRij, type Pagina } from "./beheer";
import { kaartFoto, kaartTekst, kinderen, verwantePaginas, voorouders } from "./boom";
import { geldigePaginaSlug } from "./regels";

// Gepubliceerde pagina's lezen voor de publieke site (pagina, menu, footer, sitemap).
// Gecachet onder de tag "paginas" (opslaan in Beheer → Pagina's vernieuwt direct),
// met een tijdslimiet op de database. Alles faalt zacht: is de database niet
// bereikbaar (of ontbreken de sleutels, bijv. tijdens de build), dan loggen we de
// fout en geven we een leeg resultaat.

function meld(wat: string, e: unknown) {
  console.error(`Pagina's: ${wat} mislukt; leeg resultaat gebruikt.`, e);
}

/**
 * Een pagina voor bezoekers. Zonder hoofdpagina_id: de plek in de structuur komt
 * uit haalPlek, zodat een pagina ook zonder die kolom (migratie nog niet
 * uitgevoerd) gewoon te zien is.
 */
export type PubliekePagina = Omit<Pagina, "hoofdpagina_id">;

const PUBLIEKE_VELDEN = PAGINA_VELDEN.replace(", hoofdpagina_id", "");

const leesPagina = publiekGecached("pagina", ["paginas"], async (slug: string): Promise<PubliekePagina | null> => {
  const { data, error } = await publiekClient()
    .from("paginas")
    .select(PUBLIEKE_VELDEN)
    .eq("slug", slug)
    .eq("status", "gepubliceerd")
    .maybeSingle();
  if (error) throw error;
  return (data as PubliekePagina | null) ?? null;
});

/** Eén gepubliceerde pagina, of null (ook voor concepten en gereserveerde slugs). */
export const haalPagina = cache(async (slug: string): Promise<PubliekePagina | null> => {
  if (!geldigePaginaSlug(slug)) return null;
  try {
    return await leesPagina(slug);
  } catch (e) {
    meld(`pagina ${slug} lezen`, e);
    return null;
  }
});

type IndexRij = MenuRij & Pick<Pagina, "niet_indexeren" | "bijgewerkt_op">;

const leesIndex = publiekGecached("paginas-index", ["paginas"], async (): Promise<IndexRij[]> => {
  const { data, error } = await publiekClient()
    .from("paginas")
    .select("slug, titel, menu_label, volgorde, in_menu, in_footer, status, niet_indexeren, bijgewerkt_op")
    .eq("status", "gepubliceerd")
    .order("volgorde")
    .limit(500);
  if (error) throw error;
  return (data ?? []) as IndexRij[];
});

/** Lichte lijst van alle gepubliceerde pagina's (voor menu, footer en sitemap). */
const haalIndex = cache(async (): Promise<IndexRij[]> => {
  try {
    return await leesIndex();
  } catch (e) {
    meld("menu lezen", e);
    return [];
  }
});

/** Links voor het menu bovenaan en de footer. */
export async function haalMenu(): Promise<{ menu: MenuItem[]; footer: MenuItem[] }> {
  return bouwMenu(await haalIndex());
}

/** Gepubliceerde, indexeerbare pagina's voor de sitemap. */
export async function haalSitemapPaginas(): Promise<{ slug: string; bijgewerkt_op: string }[]> {
  return (await haalIndex())
    .filter((p) => !p.niet_indexeren && geldigePaginaSlug(p.slug))
    .map((p) => ({ slug: p.slug, bijgewerkt_op: p.bijgewerkt_op }));
}

// Structuur (kennisbank) -----------------------------------------------------------------

/** Een gepubliceerde pagina zoals in kruimelpad, kaarten en "Meer over …". */
export type StructuurPagina = Pick<Pagina, "id" | "slug" | "titel" | "menu_label" | "intro" | "omslag_url" | "omslag_alt" | "volgorde" | "hoofdpagina_id"> & {
  /** Foto voor kaarten: de omslag of anders de eerste foto in de tekst (zie kaartFoto). */
  kaart_foto?: string | null;
  /** Tekst voor kaarten: de intro of anders de eerste alinea (zie kaartTekst). */
  kaart_tekst?: string;
};

// Los van de index hierboven: lukt dit niet (bijv. omdat de kolom hoofdpagina_id
// nog niet bestaat), dan blijven menu, footer en sitemap gewoon werken.
const leesStructuur = publiekGecached("paginas-structuur", ["paginas"], async (): Promise<StructuurPagina[]> => {
  const { data, error } = await publiekClient()
    .from("paginas")
    .select("id, slug, titel, menu_label, intro, omslag_url, omslag_alt, volgorde, hoofdpagina_id, inhoud")
    .eq("status", "gepubliceerd")
    .limit(1000);
  if (error) throw error;
  // De tekst alleen voor de kaart (foto en korte tekst als omslag of intro ontbreekt); niet bewaren in de cache.
  return ((data ?? []) as (StructuurPagina & { inhoud: string | null })[])
    .filter((p) => geldigePaginaSlug(p.slug))
    .map(({ inhoud, ...p }) => ({ ...p, kaart_foto: kaartFoto(p.omslag_url, inhoud), kaart_tekst: kaartTekst(p.intro, inhoud) }));
});

const haalStructuur = cache(async (): Promise<StructuurPagina[]> => {
  try {
    return await leesStructuur();
  } catch (e) {
    meld("structuur lezen", e);
    return [];
  }
});

/** De plek van een pagina in de structuur: gepubliceerde hoofdpagina's (boven → beneden), kinderen en verwante pagina's. */
export async function haalPlek(id: string): Promise<{ voorouders: StructuurPagina[]; kinderen: StructuurPagina[]; verwant: StructuurPagina[] }> {
  const rijen = await haalStructuur();
  return { voorouders: voorouders(id, rijen), kinderen: kinderen(id, rijen), verwant: verwantePaginas(id, rijen) };
}
