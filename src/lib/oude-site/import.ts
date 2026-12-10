import "server-only";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/supabase/admin";
import { logActie } from "@/lib/beheer-log";
import { vernieuwPubliekeData } from "@/lib/cache/vernieuw";
import { htmlNaarTekst, opslagPad, zonderDubbeleOmslag } from "@/lib/blog/wordpress";
import { registreerMedia } from "@/lib/media/beheer";
import { controleerBestand, extensieVoorMime, MEDIA_BUCKET, MEDIA_MAX_BYTES, mediaPad, schoneBestandsnaam } from "@/lib/media/regels";
import { PAGINA_VELDEN, type Pagina } from "@/lib/paginas/beheer";
import { haalPaginaBeheer, PAGINAS_PAD, vernieuwPaginas } from "@/lib/paginas/editor";
import { publiceerBestaandePagina } from "@/lib/paginas/publiceren";
import { opmaakNaarTekst } from "@/lib/inhoud/opmaak";
import { normaliseerPad } from "@/lib/doorverwijzingen/regels";
import { verwijsOudPadDoor } from "@/lib/doorverwijzingen/beheer";
import { classificeerOnderwerpen } from "@/lib/reviews/regels";
import { reviewsBlokNaam } from "@/lib/reviews/blok";
import { parseerHomepageReviews, parseerOudeReviews, parseerPaginaReacties, reviewTekstHash, type OudeReview } from "@/lib/reviews/oude-site";
import {
  beeldIdUitHash,
  controleerOudeUrl,
  herkenBeeld,
  magVolgen,
  nieuweSlugVoor,
  oudeHtmlNaarOpmaak,
  oudeLinkPaden,
  onderwerpVoorPagina,
  paginaLink,
  schoneOmschrijving,
  schoneSeoTitel,
  uitHtmlPagina,
  voegBlokVoorOproepIn,
  type PaginaLinkContext,
} from "./regels";

// Pagina's en reviews van de oude WordPress-site (lidathiry.nl) overnemen op de
// nieuwe site. Draait op de server (onderhoudsroute of beheer), want alleen daar
// zijn de service-rol en het netwerk beschikbaar.
//
// Veiligheid: we halen ALLEEN adressen op van lidathiry.nl en www.lidathiry.nl
// (exacte hostnaam, https, geen poort). Doorverwijzingen volgen we zelf, en
// alleen als ze op die hosts blijven. Elk antwoord heeft een tijdslimiet en een
// maximale grootte; afbeeldingen moeten echt JPG/PNG/GIF/WebP zijn (geen SVG).
//
// Nooit overschrijven: bestaat er al een pagina met dezelfde slug, dan slaan we
// hem over. Opnieuw draaien is dus veilig (idempotent).

export const OUDE_SITE = "https://lidathiry.nl";
const TIJDSLIMIET_MS = 20_000;
const MAX_HTML_BYTES = 3 * 1024 * 1024;
const MAX_DOORSTUREN = 3;

interface Antwoord {
  status: number;
  type: string;
  bytes: Uint8Array;
}

/** Haalt een adres van de oude site op (zie de veiligheidsregels hierboven). */
export async function haalVeilig(adres: string, maxBytes: number, accept: string): Promise<Antwoord> {
  let huidig = magVolgen(adres, OUDE_SITE);
  for (let stap = 0; huidig && stap <= MAX_DOORSTUREN; stap++) {
    const res = await fetch(huidig, {
      redirect: "manual",
      headers: { accept, "user-agent": "lida-thiry-import/1.0" },
      signal: AbortSignal.timeout(TIJDSLIMIET_MS),
      cache: "no-store",
    });
    if (res.status >= 300 && res.status < 400) {
      const volgende = res.headers.get("location");
      await res.body?.cancel();
      huidig = volgende ? magVolgen(volgende, huidig) : null;
      if (!huidig) throw new Error("De oude site stuurt door naar een adres buiten lidathiry.nl; niet gevolgd.");
      continue;
    }
    const lengte = Number(res.headers.get("content-length") ?? 0);
    if (lengte > maxBytes) {
      await res.body?.cancel();
      throw new Error(`Te groot (${Math.round(lengte / 1024)} kB).`);
    }
    const delen: Uint8Array[] = [];
    let totaal = 0;
    const lezer = res.body?.getReader();
    while (lezer) {
      const { done, value } = await lezer.read();
      if (done) break;
      totaal += value.byteLength;
      if (totaal > maxBytes) {
        await lezer.cancel();
        throw new Error(`Te groot (meer dan ${Math.round(maxBytes / 1024)} kB).`);
      }
      delen.push(value);
    }
    const bytes = new Uint8Array(totaal);
    let p = 0;
    for (const d of delen) {
      bytes.set(d, p);
      p += d.byteLength;
    }
    return { status: res.status, type: (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase(), bytes };
  }
  throw new Error(huidig ? "Te vaak doorgestuurd." : "Adres buiten lidathiry.nl; niet opgehaald.");
}

async function haalTekst(adres: string, accept = "text/html"): Promise<{ status: number; tekst: string }> {
  const a = await haalVeilig(adres, MAX_HTML_BYTES, accept);
  return { status: a.status, tekst: new TextDecoder().decode(a.bytes) };
}

export async function haalJson<T>(adres: string): Promise<T | null> {
  const a = await haalTekst(adres, "application/json");
  if (a.status !== 200) return null;
  try {
    return JSON.parse(a.tekst) as T;
  } catch {
    return null;
  }
}

// WordPress ---------------------------------------------------------------------------

interface WpItem {
  id: number;
  type: string;
  link: string;
  parent?: number;
  title?: { rendered?: string };
  content?: { rendered?: string };
  featured_media?: number;
  yoast_head_json?: { title?: string; description?: string; og_description?: string };
}

interface OudItem {
  wpId: number | null;
  soort: string;
  titel: string;
  html: string;
  seoTitel: string;
  seoOmschrijving: string;
  omslag: { url: string; alt: string } | null;
}

const padVan = (link: string) => {
  try {
    return normaliseerPad(new URL(link).pathname);
  } catch {
    return "";
  }
};

/** De pagina of het bericht op `pad`, via de REST-API (pagina's én berichten), anders uit de HTML. */
async function haalOudItem(url: string, pad: string): Promise<OudItem | null> {
  const slug = pad.split("/").filter(Boolean).pop() ?? "";
  const velden = "id,type,link,parent,title,content,featured_media,yoast_head_json";
  for (const soort of ["pages", "posts"]) {
    const lijst = await haalJson<WpItem[]>(`${OUDE_SITE}/wp-json/wp/v2/${soort}?slug=${encodeURIComponent(slug)}&_fields=${velden}`).catch(() => null);
    // Zelfde slug kan onder een andere ouder staan: alleen het item op precies dit pad.
    const item = Array.isArray(lijst) ? lijst.find((i) => padVan(i.link) === normaliseerPad(pad)) : undefined;
    if (!item?.content?.rendered) continue;
    let omslag: OudItem["omslag"] = null;
    if (item.featured_media) {
      const m = await haalJson<{ source_url?: string; alt_text?: string }>(`${OUDE_SITE}/wp-json/wp/v2/media/${item.featured_media}?_fields=source_url,alt_text`).catch(() => null);
      if (m?.source_url && magVolgen(m.source_url, OUDE_SITE)) omslag = { url: m.source_url, alt: htmlNaarTekst(m.alt_text ?? "") };
    }
    const y = item.yoast_head_json ?? {};
    return {
      wpId: item.id,
      soort: item.type === "post" ? "bericht" : "pagina",
      titel: htmlNaarTekst(item.title?.rendered ?? ""),
      html: item.content.rendered,
      seoTitel: y.title ?? "",
      seoOmschrijving: y.description || y.og_description || "",
      omslag,
    };
  }
  // Terugval: de gewone pagina.
  const pagina = await haalTekst(url).catch(() => null);
  if (!pagina || pagina.status !== 200) return null;
  const h = uitHtmlPagina(pagina.tekst);
  if (!h || !h.inhoud.trim()) return null;
  return { wpId: null, soort: "html", titel: h.titel, html: h.inhoud, seoTitel: h.seoTitel, seoOmschrijving: h.seoOmschrijving, omslag: null };
}

// Afbeeldingen ------------------------------------------------------------------------

/** Zet een afbeelding van de oude site in de mediabibliotheek (map "paginas"); geeft het nieuwe adres. */
async function bewaarAfbeelding(src: string, alt: string): Promise<{ url: string; nieuw: boolean } | { fout: string }> {
  const adres = magVolgen(src, OUDE_SITE);
  if (!adres) return { fout: `afbeelding buiten lidathiry.nl overgeslagen: ${src.slice(0, 120)}` };
  const db = adminClient();
  // Al overgenomen bij de blogimport (bucket "blog", wp/jaar/maand/naam)?
  const wpPad = opslagPad(adres);
  if (wpPad) {
    const { data } = await db.from("media").select("url").eq("bucket", "blog").eq("pad", wpPad).maybeSingle();
    if (data?.url) return { url: data.url as string, nieuw: false };
  }
  const id = beeldIdUitHash(createHash("sha256").update(adres.split(/[?#]/)[0]).digest("hex"));
  const { data: eerder } = await db.from("media").select("url").eq("bucket", MEDIA_BUCKET).like("pad", `paginas/${id}.%`).limit(1).maybeSingle();
  if (eerder?.url) return { url: eerder.url as string, nieuw: false };

  let a: Antwoord;
  try {
    a = await haalVeilig(adres, MEDIA_MAX_BYTES, "image/*");
  } catch (e) {
    return { fout: `afbeelding ${adres}: ${e instanceof Error ? e.message : "ophalen mislukt"}` };
  }
  if (a.status !== 200) return { fout: `afbeelding ${adres}: HTTP ${a.status}` };
  const mime = herkenBeeld(a.bytes);
  const probleem = mime ? controleerBestand({ type: mime, size: a.bytes.byteLength }, "foto") : "geen JPG, PNG, GIF of WebP";
  if (!mime || probleem) return { fout: `afbeelding ${adres}: ${probleem}` };
  const pad = mediaPad("paginas", id, extensieVoorMime(mime)!);
  const { error } = await db.storage.from(MEDIA_BUCKET).upload(pad, a.bytes, { contentType: mime, upsert: false, cacheControl: "31536000" });
  if (error && !/exists|duplicate/i.test(error.message)) return { fout: `afbeelding ${adres}: opslaan mislukt (${error.message})` };
  const naam = schoneBestandsnaam(decodeURIComponent(adres.split(/[?#]/)[0].split("/").pop() ?? "afbeelding"));
  const r = await registreerMedia({ bucket: MEDIA_BUCKET, pad, naam, alt, map: "paginas" }, { magSvg: false });
  if (!r.ok) return { fout: `afbeelding ${adres}: ${r.fout}` };
  return { url: r.webUrl ?? r.media.url, nieuw: true };
}

// Pagina's ----------------------------------------------------------------------------

export interface PaginaRapport {
  url: string;
  status: "aangemaakt" | "overgeslagen" | "fout";
  /** Slug op de nieuwe site (ook bij overslaan: de slug die al bestond). */
  slug: string | null;
  gepubliceerd: boolean;
  /** Pagina of bericht op de oude site (of "html" als alleen de gewone pagina te lezen was). */
  bron: string | null;
  afbeeldingen: { nieuw: number; hergebruikt: number; overgeslagen: number };
  doorverwijzing: string | null;
  reviewsBlok: string | null;
  meldingen: string[];
}

export interface ImportOpties {
  /** Direct publiceren (standaard), of alleen als concept aanmaken. */
  publiceren: boolean;
  /** De beheerder (voor logboek en versies), of null bij de onderhoudsroute. */
  gebruiker: { id: string; email?: string | null } | null;
  /** Mag deze gebruiker doorverwijzingen maken? */
  magDoorverwijzen: boolean;
  /** Stoppen na dit tijdstip (ms sinds epoch); de rest komt als fout in het rapport. */
  stopNa?: number;
}

function leegRapport(url: string): PaginaRapport {
  return { url, status: "fout", slug: null, gepubliceerd: false, bron: null, afbeeldingen: { nieuw: 0, hergebruikt: 0, overgeslagen: 0 }, doorverwijzing: null, reviewsBlok: null, meldingen: [] };
}

/** Bestaande slugs (pagina's en blogberichten) waar de oude pagina's naar linken. */
async function linkContext(htmls: string[], paden: Map<string, string>, paginaIds: Map<number, string>): Promise<PaginaLinkContext> {
  const kandidaten = [...new Set(htmls.flatMap(oudeLinkPaden).map((p) => p.split("/").filter(Boolean)).filter((d) => d.length === 1).map((d) => d[0].toLowerCase()))]
    .filter((s) => /^[a-z0-9-]{1,120}$/.test(s))
    .slice(0, 500);
  const db = adminClient();
  const [pag, blog] = kandidaten.length
    ? await Promise.all([db.from("paginas").select("slug").in("slug", kandidaten), db.from("blog_berichten").select("slug").in("slug", kandidaten)])
    : [{ data: [] }, { data: [] }];
  return {
    paden,
    paginaIds,
    paginaSlugs: new Set((pag.data ?? []).map((r) => r.slug as string)),
    blogSlugs: new Set((blog.data ?? []).map((r) => r.slug as string)),
  };
}

/** Doorverwijzing van het oude pad naar de nieuwe pagina (alleen als die online staat). */
async function regelDoorverwijzing(oudPad: string, slug: string, online: boolean, mag: boolean): Promise<{ tekst: string | null; melding?: string }> {
  const van = normaliseerPad(oudPad);
  const naar = `/${slug}`;
  if (van === naar) return { tekst: null };
  if (!online) return { tekst: null, melding: `Geen doorverwijzing ${van} → ${naar} gemaakt: de pagina is een concept. Maak hem na het publiceren onder Doorverwijzingen.` };
  if (!mag) return { tekst: null, melding: `Geen doorverwijzing ${van} → ${naar} gemaakt (daarvoor is het recht Doorverwijzingen nodig).` };
  // Gedeeld met /api/onderhoud/paginas-bijwerken: tijdelijke regels worden overschreven, permanente naar iets anders blijven staan.
  const r = await verwijsOudPadDoor(van, naar);
  if (r.status === "bestond") return { tekst: `${r.van} → ${naar} (bestond al)` };
  if (r.status === "gemaakt" || r.status === "bijgewerkt") return { tekst: r.melding };
  return { tekst: null, melding: r.melding };
}

async function laatsteVolgorde(): Promise<number> {
  const { data } = await adminClient().from("paginas").select("volgorde").order("volgorde", { ascending: false }).limit(1);
  const hoogste = Number(data?.[0]?.volgorde ?? 0);
  return (Number.isFinite(hoogste) ? hoogste : 0) + 10;
}

/**
 * Neemt een of meer pagina's van de oude site over. Per adres: ophalen (REST-API,
 * anders HTML), omzetten naar de opmaak, afbeeldingen naar de mediabibliotheek,
 * een reviewsblok vóór de afsluitende oproep, aanmaken en (standaard) publiceren
 * zoals de knop Publiceren, en een doorverwijzing als het adres verandert.
 */
export async function importeerOudePaginas(urls: readonly string[], opties: ImportOpties): Promise<PaginaRapport[]> {
  const rapporten = urls.map(leegRapport);
  const db = adminClient();

  // 1. Controleren en ophalen.
  const items: ({ pad: string; slug: string; item: OudItem } | null)[] = [];
  const gezien = new Set<string>();
  for (const [i, url] of urls.entries()) {
    const r = rapporten[i];
    items.push(null);
    if (opties.stopNa && Date.now() > opties.stopNa) {
      r.meldingen.push("Niet gedaan: de tijd was op. Probeer dit adres opnieuw.");
      continue;
    }
    const c = controleerOudeUrl(url);
    if (!c.ok) {
      r.meldingen.push(c.fout);
      continue;
    }
    r.url = c.url;
    const slug = nieuweSlugVoor(c.pad);
    if (!slug) {
      r.meldingen.push("Uit dit adres is geen geldig webadres voor de nieuwe site te maken.");
      continue;
    }
    r.slug = slug;
    if (gezien.has(slug)) {
      r.status = "overgeslagen";
      r.meldingen.push("Dubbel in de lijst.");
      continue;
    }
    gezien.add(slug);
    const { data: bestaand } = await db.from("paginas").select("id, status").eq("slug", slug).maybeSingle();
    if (bestaand) {
      r.status = "overgeslagen";
      r.gepubliceerd = bestaand.status === "gepubliceerd";
      r.meldingen.push(`Er bestaat al een pagina /${slug}; die is niet overschreven.`);
      continue;
    }
    try {
      const item = await haalOudItem(c.url, c.pad);
      if (!item) {
        r.meldingen.push("Niet gevonden op de oude site (REST-API en pagina).");
        continue;
      }
      r.bron = item.soort;
      items[i] = { pad: c.pad, slug, item };
    } catch (e) {
      r.meldingen.push(`Ophalen mislukt: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 2. Links tussen de overgenomen pagina's onderling kloppen meteen.
  const paden = new Map<string, string>();
  const paginaIds = new Map<number, string>();
  for (const x of items) {
    if (!x) continue;
    paden.set(normaliseerPad(x.pad), `/${x.slug}`);
    if (x.item.wpId) paginaIds.set(x.item.wpId, `/${x.slug}`);
  }
  const ctx = await linkContext(items.flatMap((x) => (x ? [x.item.html] : [])), paden, paginaIds);

  // 3. Per pagina omzetten, aanmaken en publiceren.
  for (const [i, x] of items.entries()) {
    if (!x) continue;
    const r = rapporten[i];
    if (opties.stopNa && Date.now() > opties.stopNa) {
      r.meldingen.push("Niet gedaan: de tijd was op. Probeer dit adres opnieuw.");
      continue;
    }
    try {
      await maakPagina(x, r, ctx, opties);
    } catch (e) {
      r.status = "fout";
      r.meldingen.push(`Mislukt: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return rapporten;
}

async function maakPagina(x: { pad: string; slug: string; item: OudItem }, r: PaginaRapport, ctx: PaginaLinkContext, opties: ImportOpties) {
  const { item, slug } = x;
  const link = (href: string) => paginaLink(href, ctx);

  // Eerst kijken welke afbeeldingen echt in de pagina komen (niet bijv. de oude nieuwsbriefbanner).
  const gebruikt: { src: string; alt: string }[] = [];
  oudeHtmlNaarOpmaak(item.html, {
    link,
    afbeelding: (src) => {
      gebruikt.push({ src, alt: "" });
      return `https://beeld.invalid/${gebruikt.length}`;
    },
  });
  const altVan = new Map<string, string>();
  for (const m of item.html.matchAll(/<img\b[^>]*>/gi)) {
    const src = /\ssrc="([^"]+)"/i.exec(m[0])?.[1];
    if (src) altVan.set(src.replace(/&amp;/g, "&"), htmlNaarTekst(/\salt="([^"]*)"/i.exec(m[0])?.[1] ?? ""));
  }
  const nieuweUrl = new Map<string, string>();
  const oorspronkelijk = new Map<string, string>();
  const bewaar = async (src: string, alt: string) => {
    if (nieuweUrl.has(src)) return;
    const b = await bewaarAfbeelding(src, alt || item.titel);
    if ("fout" in b) {
      r.afbeeldingen.overgeslagen++;
      r.meldingen.push(b.fout);
      return;
    }
    if (b.nieuw) r.afbeeldingen.nieuw++;
    else r.afbeeldingen.hergebruikt++;
    nieuweUrl.set(src, b.url);
    oorspronkelijk.set(b.url, src);
  };
  for (const g of gebruikt) await bewaar(g.src, altVan.get(g.src) ?? "");
  if (item.omslag) await bewaar(item.omslag.url, item.omslag.alt);

  const omzetting = oudeHtmlNaarOpmaak(item.html, { link, afbeelding: (src) => nieuweUrl.get(src) ?? null });
  const omslagUrl = item.omslag ? (nieuweUrl.get(item.omslag.url) ?? null) : null;
  let inhoud = zonderDubbeleOmslag(omzetting.opmaak, omslagUrl, (u) => oorspronkelijk.get(u));
  if (omzetting.hadReacties) r.meldingen.push("De reacties die onderaan de oude pagina stonden, zijn vervangen door het reviewsblok (dezelfde reviews komen uit Beheer → Reviews).");

  const onderwerp = onderwerpVoorPagina(`${item.titel} ${slug}`, opmaakNaarTekst(inhoud), classificeerOnderwerpen);
  const blok = reviewsBlokNaam({ aantal: 3, keuze: "willekeurig", onderwerp: onderwerp as Parameters<typeof reviewsBlokNaam>[0]["onderwerp"] });
  inhoud = voegBlokVoorOproepIn(inhoud, blok);
  r.reviewsBlok = `{${blok}}`;

  const velden = {
    titel: item.titel.slice(0, 200) || slug,
    slug,
    intro: "",
    inhoud,
    omslag_url: omslagUrl,
    omslag_alt: omslagUrl ? (item.omslag?.alt || item.titel).slice(0, 300) : "",
    in_menu: false,
    in_footer: false,
    menu_label: "",
    seo_titel: schoneSeoTitel(htmlNaarTekst(item.seoTitel)),
    seo_omschrijving: schoneOmschrijving(htmlNaarTekst(item.seoOmschrijving)),
    niet_indexeren: false,
  };
  const db = adminClient();
  const { data, error } = await db
    .from("paginas")
    .insert({ ...velden, status: "concept", volgorde: await laatsteVolgorde() })
    .select(PAGINA_VELDEN)
    .single();
  if (error?.code === "23505") {
    r.status = "overgeslagen";
    r.meldingen.push(`Er bestaat al een pagina /${slug}; die is niet overschreven.`);
    return;
  }
  if (error || !data) throw new Error(error?.message ?? "aanmaken mislukt");
  const pagina = data as Pagina;
  r.status = "aangemaakt";

  if (opties.publiceren) {
    const huidig = (await haalPaginaBeheer(pagina.id)) ?? pagina;
    const p = await publiceerBestaandePagina(huidig, { ...velden, volgorde: pagina.volgorde }, opties.gebruiker);
    if (p.ok) {
      r.gepubliceerd = true;
      if (p.melding !== "Gepubliceerd! De pagina staat nu online.") r.meldingen.push(p.melding);
    } else {
      r.meldingen.push(`Aangemaakt als concept, publiceren lukte niet: ${p.fouten.join(" ")}`);
    }
  }
  if (!r.gepubliceerd) vernieuwPaginas(slug);
  revalidatePath(PAGINAS_PAD);

  const dv = await regelDoorverwijzing(x.pad, slug, r.gepubliceerd, opties.magDoorverwijzen);
  r.doorverwijzing = dv.tekst;
  if (dv.melding) r.meldingen.push(dv.melding);

  // Hetzelfde stuk staat misschien al als blogbericht (de blogimport nam alle berichten over).
  const { data: blog } = await db.from("blog_berichten").select("slug").eq("slug", slug).maybeSingle();
  if (blog) r.meldingen.push(`Let op: dit stuk staat ook als blogbericht op /blog/${slug}. Overweeg dat bericht te verbergen of door te verwijzen naar /${slug}.`);

  await logActie({
    actie: "pagina.overnemen",
    onderwerpSoort: "pagina",
    onderwerpId: pagina.id,
    omschrijving: `Pagina ‘${velden.titel}’ overgenomen van de oude website (${r.url})`,
    details: { slug, gepubliceerd: r.gepubliceerd, afbeeldingen: r.afbeeldingen, doorverwijzing: r.doorverwijzing },
    gebruiker: opties.gebruiker,
  });
}

/** Eén pagina overnemen (zie importeerOudePaginas). */
export async function importeerOudePagina(url: string, opties: ImportOpties): Promise<PaginaRapport> {
  return (await importeerOudePaginas([url], opties))[0];
}

// Reviews -----------------------------------------------------------------------------

export interface ReviewsRapport {
  bronnen: { url: string; gevonden: number; fout?: string }[];
  gevonden: number;
  nieuw: number;
  alAanwezig: number;
  namen: string[];
}

async function reviewsVanReviewspagina(): Promise<OudeReview[]> {
  const lijst = await haalJson<WpItem[]>(`${OUDE_SITE}/wp-json/wp/v2/pages?slug=reviews&_fields=id,link,content`).catch(() => null);
  const item = Array.isArray(lijst) ? lijst.find((i) => padVan(i.link) === "/reviews") : undefined;
  if (item?.content?.rendered) return parseerOudeReviews(item.content.rendered);
  const pagina = await haalTekst(`${OUDE_SITE}/reviews/`);
  const h = pagina.status === 200 ? uitHtmlPagina(pagina.tekst) : null;
  if (!h) throw new Error(`reviewspagina niet te lezen (HTTP ${pagina.status})`);
  return parseerOudeReviews(h.inhoud);
}

/** Naam plus de eerste 60 tekens (zonder witruimte- en hoofdletterverschil): herkent dezelfde reactie op twee plekken. */
function reviewBegin(naam: string, tekst: string): string {
  return `${naam.toLowerCase()}|${tekst.replace(/\s+/g, " ").trim().toLowerCase().slice(0, 60)}`;
}

/** Klantreacties onderaan een dienstpagina van de oude site (bijv. /stijladvies-op-afstand/). */
async function reviewsVanDienstpagina(slug: string): Promise<OudeReview[]> {
  const lijst = await haalJson<WpItem[]>(`${OUDE_SITE}/wp-json/wp/v2/pages?slug=${encodeURIComponent(slug)}&_fields=id,link,content`).catch(() => null);
  const item = Array.isArray(lijst) ? lijst.find((i) => padVan(i.link) === `/${slug}`) : undefined;
  if (item?.content?.rendered) return parseerPaginaReacties(item.content.rendered);
  const pagina = await haalTekst(`${OUDE_SITE}/${slug}/`);
  const h = pagina.status === 200 ? uitHtmlPagina(pagina.tekst) : null;
  if (!h) throw new Error(`pagina /${slug}/ niet te lezen (HTTP ${pagina.status})`);
  return parseerPaginaReacties(h.inhoud);
}

async function reviewsVanHomepage(): Promise<OudeReview[]> {
  const pagina = await haalTekst(`${OUDE_SITE}/`);
  if (pagina.status !== 200) throw new Error(`homepage niet te lezen (HTTP ${pagina.status})`);
  return parseerHomepageReviews(pagina.tekst);
}

/**
 * Neemt de reviews van de oude site over (reviewspagina en homepage): goedgekeurd
 * en met toestemming (ze stonden al openbaar online), bron 'oude-website', zonder
 * sterren, datum of e-mailadres. Dubbele (zelfde naam en tekst) slaan we over.
 */
export async function importeerOudeReviews(gebruiker: ImportOpties["gebruiker"] = null): Promise<ReviewsRapport> {
  const rapport: ReviewsRapport = { bronnen: [], gevonden: 0, nieuw: 0, alAanwezig: 0, namen: [] };
  const alle: OudeReview[] = [];
  for (const [url, lees] of [
    [`${OUDE_SITE}/reviews/`, reviewsVanReviewspagina],
    [`${OUDE_SITE}/`, reviewsVanHomepage],
    [`${OUDE_SITE}/kleuradvies-op-afstand/`, () => reviewsVanDienstpagina("kleuradvies-op-afstand")],
    [`${OUDE_SITE}/stijladvies-op-afstand/`, () => reviewsVanDienstpagina("stijladvies-op-afstand")],
  ] as const) {
    try {
      const gevonden = await lees();
      rapport.bronnen.push({ url, gevonden: gevonden.length });
      alle.push(...gevonden);
    } catch (e) {
      rapport.bronnen.push({ url, gevonden: 0, fout: e instanceof Error ? e.message : String(e) });
    }
  }
  // Dezelfde reactie staat soms op twee plekken (reviewspagina en dienstpagina),
  // met kleine verschillen in witruimte of de laatste zin: zelfde naam en zelfde
  // begin van de tekst telt als dubbel.
  const uniek = new Map<string, OudeReview & { hash: string }>();
  const begins = new Set<string>();
  for (const r of alle) {
    const hash = reviewTekstHash(r.tekst);
    const begin = reviewBegin(r.naam, r.tekst);
    if (begins.has(begin)) continue;
    begins.add(begin);
    uniek.set(`${r.naam}|${hash}`, { ...r, hash });
  }
  rapport.gevonden = uniek.size;
  if (!uniek.size) return rapport;

  const db = adminClient();
  const { data: bestaand, error } = await db.from("beoordelingen").select("naam, tekst, tekst_hash").eq("bron", "oude-website").limit(5000);
  if (error) throw new Error(`Reviews lezen: ${error.message}`);
  const bekend = new Set((bestaand ?? []).map((b) => `${b.naam as string}|${b.tekst_hash as string}`));
  const bekendBegin = new Set((bestaand ?? []).map((b) => reviewBegin(b.naam as string, (b.tekst as string) ?? "")));
  const nu = new Date().toISOString();
  const nieuw = [...uniek.entries()].filter(([k, r]) => !bekend.has(k) && !bekendBegin.has(reviewBegin(r.naam, r.tekst))).map(([, r]) => r);
  rapport.alAanwezig = uniek.size - nieuw.length;
  if (nieuw.length) {
    const { data, error: fout } = await db
      .from("beoordelingen")
      .upsert(
        nieuw.map((r) => ({
          naam: r.naam,
          tekst: r.tekst,
          sterren: null,
          email: null,
          order_id: null,
          toestemming_publicatie: true,
          status: "goedgekeurd",
          beoordeeld_op: nu,
          bron: "oude-website",
          onderwerpen: r.onderwerpen,
          tekst_hash: r.hash,
        })),
        { onConflict: "bron,naam,tekst_hash", ignoreDuplicates: true },
      )
      .select("naam");
    if (fout) throw new Error(`Reviews opslaan: ${fout.message}`);
    rapport.nieuw = data?.length ?? 0;
    rapport.alAanwezig += nieuw.length - rapport.nieuw;
    rapport.namen = (data ?? []).map((d) => d.naam as string);
    vernieuwPubliekeData("beoordelingen");
    revalidatePath("/admin/reviews");
    await logActie({
      actie: "reviews.overnemen",
      onderwerpSoort: "review",
      omschrijving: `${rapport.nieuw} review(s) overgenomen van de oude website`,
      details: { namen: rapport.namen },
      gebruiker,
    });
  }
  return rapport;
}
