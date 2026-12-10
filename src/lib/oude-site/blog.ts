import "server-only";
import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/supabase/admin";
import { logActie } from "@/lib/beheer-log";
import { BLOG } from "@/lib/opslag";
import { BLOG_AFBEELDING_MAX_BYTES } from "@/lib/blog/beheer";
import { vernieuwBlog } from "@/lib/blog/editor";
import { oudeCategoriePaden, type BlogCategorie } from "@/lib/blog/categorieen";
import {
  bepaalLink,
  htmlNaarOpmaak,
  htmlNaarTekst,
  isOudeSite,
  normaliseerOudeUrl,
  opslagPad,
  zonderDubbeleOmslag,
  type LinkContext,
  type LinkKeuze,
  type WpTerm,
} from "@/lib/blog/wordpress";
import { registreerMedia } from "@/lib/media/beheer";
import { controleerBestand } from "@/lib/media/regels";
import { GERESERVEERDE_SLUGS } from "@/lib/paginas/regels";
import { werkDoorverwijzingenBij } from "@/lib/doorverwijzingen/beheer";
import { legeDoorverwijzingCache } from "@/lib/doorverwijzingen/cache";
import { haalJson, haalVeilig, OUDE_SITE } from "./import";
import { herkenBeeld, magVolgen } from "./regels";
import {
  bepaalSyncWijziging,
  berichtIdsInLinks,
  blogRij,
  blogSlugVoorOudAdres,
  controleerOudeBlogUrl,
  exacteTermen,
  importGrens,
  lijktVanOudeSite,
  omslagVan,
  oudeSlugUitPad,
  publicatieMoment,
  suggereerBlogSlug,
  teVolgenPad,
  vindVermoedelijkDubbel,
  type SyncRij,
  type WpLijstBericht,
  type BestaandBericht,
  type WpBlogBericht,
} from "./blog-regels";

// Blogberichten die na de oorspronkelijke blogimport (supabase/functions/blog-import)
// op de oude WordPress-site zijn verschenen of een nieuwe slug kregen, alsnog
// overnemen, en tijdelijke doorverwijzingen naar /blog laten wijzen naar het
// juiste bericht. Dezelfde veiligheidsregels als import.ts: alleen https op
// lidathiry.nl/www.lidathiry.nl, doorverwijzingen alleen binnen die hosts,
// tijdslimieten en maximale groottes. Bestaande berichten worden nooit
// overschreven; opnieuw draaien is veilig.

const WP = `${OUDE_SITE}/wp-json/wp/v2`;
const TIJDSLIMIET_MS = 15_000;
const MAX_STAPPEN = 4;
const DOORVERWIJZINGEN_PAD = "/admin/doorverwijzingen";

// Oude site ------------------------------------------------------------------------------

/**
 * Volgt een adres op de oude site zelf (zonder de inhoud op te halen) zolang de
 * doorverwijzingen op de oude site blijven. Geeft het laatste adres en de status
 * daarvan, of null als het adres niet te bereiken was.
 */
async function volgOudAdres(adres: string): Promise<{ url: string; status: number; doorgestuurd: boolean } | null> {
  let huidig = magVolgen(adres, OUDE_SITE);
  let doorgestuurd = false;
  for (let stap = 0; huidig && stap <= MAX_STAPPEN; stap++) {
    let res: Response;
    try {
      res = await fetch(huidig, {
        method: "HEAD",
        redirect: "manual",
        headers: { "user-agent": "lida-thiry-import/1.0" },
        signal: AbortSignal.timeout(TIJDSLIMIET_MS),
        cache: "no-store",
      });
    } catch {
      return null;
    }
    const locatie = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && locatie) {
      const volgende = magVolgen(locatie, huidig);
      if (!volgende) return { url: locatie, status: res.status, doorgestuurd: true };
      // http → https of zonder → met / is geen echte verhuizing.
      doorgestuurd ||= new URL(volgende).pathname.replace(/\/$/, "") !== new URL(huidig).pathname.replace(/\/$/, "");
      huidig = volgende;
      continue;
    }
    return { url: huidig, status: res.status, doorgestuurd };
  }
  return null;
}

/** Het (gepubliceerde) bericht met deze slug op de oude site, met omslag en termen. */
async function haalWpBericht(slug: string): Promise<WpBlogBericht | null> {
  const lijst = await haalJson<WpBlogBericht[]>(`${WP}/posts?slug=${encodeURIComponent(slug)}&_embed=wp:featuredmedia,wp:term`);
  return Array.isArray(lijst) ? (lijst.find((p) => p.slug === slug) ?? null) : null;
}

let categorieCache: { tot: number; lijst: (WpTerm & { parent: number })[] } | null = null;

async function wpCategorieen(): Promise<(WpTerm & { parent: number })[]> {
  if (categorieCache && categorieCache.tot > Date.now()) return categorieCache.lijst;
  const lijst = (await haalJson<(WpTerm & { parent: number })[]>(`${WP}/categories?per_page=100&_fields=id,name,slug,parent,taxonomy`).catch(() => null)) ?? [];
  categorieCache = { tot: Date.now() + 10 * 60_000, lijst };
  return lijst;
}

// Nieuwe site ----------------------------------------------------------------------------

async function bestaandeBerichten(): Promise<BestaandBericht[]> {
  const { data, error } = await adminClient().from("blog_berichten").select("slug, titel, samenvatting, omslag_url").limit(5000);
  if (error) throw new Error(`Blogberichten lezen: ${error.message}`);
  return (data ?? []) as BestaandBericht[];
}

/** Zet een afbeelding van de oude site in de bucket "blog" (wp/jaar/maand/naam) en de mediabibliotheek, zoals de blogimport. */
async function bewaarBlogAfbeelding(
  bron: string,
  alt: string,
  maat: { breedte?: number; hoogte?: number },
): Promise<{ url: string; nieuw: boolean } | { fout: string }> {
  const adres = magVolgen(bron, OUDE_SITE);
  const pad = adres ? opslagPad(adres) : null;
  if (!adres || !pad) return { fout: `afbeelding overgeslagen (geen upload van lidathiry.nl): ${bron.slice(0, 120)}` };
  const db = adminClient();
  const { data: bestaand } = await db.from("media").select("url").eq("bucket", BLOG).eq("pad", pad).maybeSingle();
  if (bestaand?.url) return { url: bestaand.url as string, nieuw: false };

  let a: Awaited<ReturnType<typeof haalVeilig>>;
  try {
    a = await haalVeilig(adres, BLOG_AFBEELDING_MAX_BYTES, "image/*");
  } catch (e) {
    return { fout: `afbeelding ${adres}: ${e instanceof Error ? e.message : "ophalen mislukt"}` };
  }
  if (a.status !== 200) return { fout: `afbeelding ${adres}: HTTP ${a.status}` };
  const mime = herkenBeeld(a.bytes);
  const probleem = mime ? controleerBestand({ type: mime, size: a.bytes.byteLength }, "foto") : "geen JPG, PNG, GIF of WebP";
  if (!mime || probleem) return { fout: `afbeelding ${adres}: ${probleem}` };
  const { error } = await db.storage.from(BLOG).upload(pad, a.bytes, { contentType: mime, upsert: false, cacheControl: "31536000" });
  if (error && !/exists|duplicate/i.test(error.message)) return { fout: `afbeelding ${adres}: opslaan mislukt (${error.message})` };
  const r = await registreerMedia({ bucket: BLOG, pad, naam: pad.split("/").pop(), alt, map: "blog", ...maat }, { magSvg: false });
  if (!r.ok) return { fout: `afbeelding ${adres}: ${r.fout}` };
  return { url: r.webUrl ?? r.media.url, nieuw: true };
}

/**
 * Het oude adres /<oudeSlug> verwijst (permanent) naar /blog/<slug>, zoals bij de
 * oorspronkelijke import. Een tijdelijke doorverwijzing of een naar /blog wordt
 * vervangen; een bewuste permanente naar iets anders blijft staan.
 */
async function regelOudAdres(oudeSlug: string, slug: string, paginaSlugs: ReadonlySet<string>): Promise<{ tekst: string | null; melding?: string }> {
  const van = `/${oudeSlug}`;
  const naar = `/blog/${slug}`;
  if (GERESERVEERDE_SLUGS.has(oudeSlug)) return { tekst: null, melding: `Geen doorverwijzing vanaf ${van}: dat adres is een vaste route van de site.` };
  if (paginaSlugs.has(oudeSlug)) return { tekst: null, melding: `Geen doorverwijzing vanaf ${van}: daar staat een pagina van de nieuwe site.` };
  const db = adminClient();
  const { data } = await db.from("doorverwijzingen").select("id, naar, permanent").eq("van", van).maybeSingle();
  if (data && data.naar === naar && data.permanent) return { tekst: `${van} → ${naar} (bestond al)` };
  if (data && data.permanent && data.naar !== "/blog" && data.naar !== naar) {
    return { tekst: null, melding: `Er staat al een permanente doorverwijzing ${van} → ${String(data.naar)}; niet aangepast.` };
  }
  const { error } = data
    ? await db.from("doorverwijzingen").update({ naar, permanent: true }).eq("id", data.id as string)
    : await db.from("doorverwijzingen").insert({ van, naar, permanent: true });
  if (error) return { tekst: null, melding: `De doorverwijzing ${van} → ${naar} kon niet worden gemaakt (${error.message}).` };
  return { tekst: `${van} → ${naar}${data ? ` (was ${data.permanent ? "" : "tijdelijk "}naar ${String(data.naar)})` : ""}` };
}

// Berichten overnemen --------------------------------------------------------------------

export interface BlogImportRapport {
  url: string;
  status: "aangemaakt" | "zou-worden-aangemaakt" | "overgeslagen" | "vermoedelijk-dubbel" | "fout" | "niet-gedaan";
  slug: string | null;
  titel: string | null;
  /** Publicatiedatum op de oude site (ISO). */
  datum: string | null;
  categorie: string | null;
  categorieen: string[];
  /** Bij een vermoedelijk dubbel bericht: welk bericht op de nieuwe site, en waarom. */
  dubbelVan: { slug: string; titel: string; reden: string } | null;
  afbeeldingen: { nieuw: number; hergebruikt: number; overgeslagen: number };
  doorverwijzing: string | null;
  onbekendeLinks: string[];
  meldingen: string[];
}

export interface BlogImportOpties {
  /** Alleen kijken wat er zou gebeuren (niets ophalen aan afbeeldingen, niets opslaan). */
  proef: boolean;
  /** Slugs die toch worden overgenomen, ook als ze op een bestaand bericht lijken. */
  forceer?: readonly string[];
  /** Stoppen met nieuwe berichten na dit tijdstip (ms sinds epoch). */
  stopNa?: number;
}

function leegRapport(url: string): BlogImportRapport {
  return {
    url,
    status: "fout",
    slug: null,
    titel: null,
    datum: null,
    categorie: null,
    categorieen: [],
    dubbelVan: null,
    afbeeldingen: { nieuw: 0, hergebruikt: 0, overgeslagen: 0 },
    doorverwijzing: null,
    onbekendeLinks: [],
    meldingen: [],
  };
}

interface Opgehaald {
  wp: WpBlogBericht;
  slug: string;
  /** Oude paden die naar dit bericht moeten doorverwijzen (de gevraagde slug als die anders was). */
  oudeSlugs: string[];
}

/**
 * Neemt berichten van de oude site over als blogbericht, op dezelfde manier als
 * de oorspronkelijke blogimport: tekst en links omgezet, afbeeldingen in de
 * bucket "blog" en de mediabibliotheek, omslag, samenvatting, categorie en tags,
 * Yoast-SEO, publicatiedatum van de oude site en direct gepubliceerd. Bestaat de
 * slug al, of lijkt het bericht op een bestaand bericht (titel, omslagfoto of
 * samenvatting), dan wordt het overgeslagen en gemeld.
 */
export async function importeerOudeBlogberichten(urls: readonly string[], opties: BlogImportOpties): Promise<BlogImportRapport[]> {
  const rapporten = urls.map(leegRapport);
  const forceer = new Set(opties.forceer ?? []);
  const bestaande = await bestaandeBerichten();
  const blogSlugs = new Set(bestaande.map((b) => b.slug));
  const teLaat = () => Boolean(opties.stopNa && Date.now() > opties.stopNa);

  // 1. Controleren en ophalen.
  const opgehaald: (Opgehaald | null)[] = [];
  const gezien = new Set<string>();
  for (const [i, url] of urls.entries()) {
    const r = rapporten[i];
    opgehaald.push(null);
    if (teLaat()) {
      r.status = "niet-gedaan";
      r.meldingen.push("Niet gedaan: de tijd was op. Probeer dit adres opnieuw.");
      continue;
    }
    const c = controleerOudeBlogUrl(url);
    if (!c.ok) {
      r.meldingen.push(c.fout);
      continue;
    }
    r.url = c.url;
    r.slug = c.slug;
    if (gezien.has(c.slug)) {
      r.status = "overgeslagen";
      r.meldingen.push("Dubbel in de lijst.");
      continue;
    }
    gezien.add(c.slug);
    if (blogSlugs.has(c.slug)) {
      r.status = "overgeslagen";
      r.meldingen.push(`Er bestaat al een blogbericht /blog/${c.slug}; dat is niet overschreven.`);
      continue;
    }
    try {
      let wp = await haalWpBericht(c.slug);
      const oudeSlugs: string[] = [];
      if (!wp) {
        // Misschien kreeg het bericht een nieuwe slug: WordPress stuurt het oude adres dan door.
        const v = await volgOudAdres(c.url);
        const nieuw = v?.doorgestuurd ? oudeSlugUitPad(new URL(v.url).pathname) : null;
        if (nieuw && nieuw !== c.slug) {
          wp = await haalWpBericht(nieuw);
          if (wp) {
            oudeSlugs.push(c.slug);
            r.meldingen.push(`Het bericht heet op de oude site nu ${nieuw}.`);
          }
        }
      }
      if (!wp) {
        r.meldingen.push("Geen (gepubliceerd) bericht met dit adres gevonden op de oude site.");
        continue;
      }
      r.slug = wp.slug;
      r.titel = htmlNaarTekst(wp.title.rendered);
      r.datum = publicatieMoment(wp.date_gmt);
      if (wp.slug !== c.slug && (blogSlugs.has(wp.slug) || gezien.has(wp.slug))) {
        r.status = "overgeslagen";
        r.meldingen.push(`Er bestaat al een blogbericht /blog/${wp.slug} (of het staat al in de lijst).`);
        continue;
      }
      gezien.add(wp.slug);
      if (!r.datum) {
        r.meldingen.push(`Onbekende publicatiedatum op de oude site (${String(wp.date_gmt)}).`);
        continue;
      }
      const omslag = omslagVan(wp, r.titel);
      const dubbel = vindVermoedelijkDubbel({ titel: r.titel, samenvatting: wp.excerpt.rendered, omslagBron: omslag?.bron ?? null }, bestaande);
      if (dubbel && !forceer.has(wp.slug)) {
        r.status = "vermoedelijk-dubbel";
        r.dubbelVan = dubbel;
        r.meldingen.push(
          `Lijkt al op de nieuwe site te staan als /blog/${dubbel.slug} (‘${dubbel.titel}’, ${dubbel.reden}); niet overgenomen. Toch overnemen: zet "${wp.slug}" in forceer.`,
        );
        continue;
      }
      if (dubbel) r.meldingen.push(`Lijkt op /blog/${dubbel.slug} (${dubbel.reden}), maar toch overgenomen (forceer).`);
      opgehaald[i] = { wp, slug: wp.slug, oudeSlugs };
    } catch (e) {
      r.meldingen.push(`Ophalen mislukt: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 2. Context voor links: bestaande berichten plus wat nu wordt overgenomen.
  const items = opgehaald.filter((x): x is Opgehaald => x !== null);
  if (!items.length) return rapporten;
  const slugs = new Set([...blogSlugs, ...items.map((x) => x.slug)]);
  const slugVanId = new Map(items.map((x) => [x.wp.id, x.slug]));
  for (const id of new Set(items.flatMap((x) => berichtIdsInLinks(x.wp.content.rendered)))) {
    if (slugVanId.has(id)) continue;
    const p = await haalJson<{ slug?: string }>(`${WP}/posts/${id}?_fields=slug`).catch(() => null);
    if (p?.slug && slugs.has(p.slug)) slugVanId.set(id, p.slug);
  }
  const categorieen = await wpCategorieen();
  const ctx: LinkContext = { slugVanId, slugs, categorieen: new Map(categorieen.map((c) => [c.slug, htmlNaarTekst(c.name)])) };
  const ouderVan = new Map(categorieen.map((c) => [c.id, c.parent]));
  const { data: paginas } = await adminClient().from("paginas").select("slug");
  const paginaSlugs = new Set(((paginas ?? []) as { slug: string }[]).map((p) => p.slug));
  const gevolgd = new Map<string, string | null>(); // oud pad → /blog/slug of null

  // 3. Per bericht omzetten en opslaan.
  for (const [i, x] of opgehaald.entries()) {
    if (!x) continue;
    const r = rapporten[i];
    if (teLaat()) {
      r.status = "niet-gedaan";
      r.meldingen.push("Niet gedaan: de tijd was op. Probeer dit adres opnieuw.");
      continue;
    }
    try {
      await maakBericht(x, r, { ctx, ouderVan, gevolgd, paginaSlugs, proef: opties.proef });
      if (r.status === "aangemaakt") blogSlugs.add(x.slug);
    } catch (e) {
      r.status = "fout";
      r.meldingen.push(`Mislukt: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return rapporten;
}

async function maakBericht(
  x: Opgehaald,
  r: BlogImportRapport,
  o: { ctx: LinkContext; ouderVan: Map<number, number>; gevolgd: Map<string, string | null>; paginaSlugs: ReadonlySet<string>; proef: boolean },
) {
  const { wp, slug } = x;
  const titel = r.titel ?? slug;
  const html = wp.content.rendered;

  const termen = wp._embedded?.["wp:term"]?.flat() ?? [];
  // Alle categorieën en precies de tags van de oude site.
  const { categorie, categorieen, tags } = exacteTermen(
    termen.filter((t) => t.taxonomy === "category"),
    termen.filter((t) => t.taxonomy === "post_tag"),
    (id) => o.ouderVan.get(id),
  );
  r.categorie = categorie;
  r.categorieen = categorieen;

  // Links: eerst bepalen (en oude adressen op de oude site nalopen), dan omzetten.
  const links = new Map<string, LinkKeuze>();
  for (const m of html.matchAll(/<a\b[^>]*\shref="([^"]*)"/gi)) {
    const href = htmlNaarTekst(m[1]);
    if (links.has(href)) continue;
    let keuze = bepaalLink(href, o.ctx);
    const pad = teVolgenPad(keuze);
    if (pad) {
      if (!o.gevolgd.has(pad)) {
        const v = await volgOudAdres(`${OUDE_SITE}${pad}/`);
        o.gevolgd.set(pad, v && v.status === 200 ? blogSlugVoorOudAdres(v.url, o.ctx.slugs) : null);
      }
      const nieuw = o.gevolgd.get(pad);
      if (nieuw) keuze = `/blog/${nieuw}`;
      else r.onbekendeLinks.push(pad);
    }
    links.set(href, keuze);
  }
  r.onbekendeLinks = [...new Set(r.onbekendeLinks)];

  // Afbeeldingen: omslag + alle afbeeldingen van de oude site in de tekst.
  const omslag = omslagVan(wp, titel);
  const bronnen = new Map<string, { alt: string; maat: { breedte?: number; hoogte?: number } }>();
  const omslagBron = omslag ? normaliseerOudeUrl(omslag.bron) : null;
  if (omslag && omslagBron) bronnen.set(omslagBron, { alt: omslag.alt, maat: { breedte: omslag.breedte, hoogte: omslag.hoogte } });
  for (const m of html.matchAll(/<img\b([^>]*)>/gi)) {
    const src = /\ssrc="([^"]+)"/i.exec(m[1])?.[1];
    if (!src) continue;
    const ruw = htmlNaarTekst(src);
    if (!isOudeSite(ruw)) continue;
    const bron = normaliseerOudeUrl(ruw);
    if (!bronnen.has(bron)) {
      bronnen.set(bron, {
        alt: htmlNaarTekst(/\salt="([^"]*)"/i.exec(m[1])?.[1] ?? ""),
        maat: { breedte: Number(/\swidth="(\d+)"/i.exec(m[1])?.[1]) || undefined, hoogte: Number(/\sheight="(\d+)"/i.exec(m[1])?.[1]) || undefined },
      });
    }
  }
  const beelden = new Map<string, string>(); // oude bron → nieuw adres
  const herkomst = new Map<string, string>(); // nieuw adres → oude bron
  if (o.proef) {
    // Geen downloads: een plaatshouder per afbeelding, zodat de omzetting klopt.
    for (const bron of bronnen.keys()) {
      const nep = `https://proef.invalid/${beelden.size + 1}`;
      beelden.set(bron, nep);
      herkomst.set(nep, bron);
    }
  } else {
    for (const [bron, info] of bronnen) {
      const b = await bewaarBlogAfbeelding(bron, info.alt || titel, info.maat);
      if ("fout" in b) {
        r.afbeeldingen.overgeslagen++;
        r.meldingen.push(b.fout);
        continue;
      }
      if (b.nieuw) r.afbeeldingen.nieuw++;
      else r.afbeeldingen.hergebruikt++;
      beelden.set(bron, b.url);
      herkomst.set(b.url, bron);
    }
  }

  const opmaak = htmlNaarOpmaak(html, {
    afbeelding: (src) => {
      const ruw = src.trim();
      if (!isOudeSite(ruw)) return null; // emoji en externe afbeeldingen vallen weg
      return beelden.get(normaliseerOudeUrl(ruw)) ?? null;
    },
    link: (href) => links.get(href.trim()) ?? links.get(href) ?? bepaalLink(href, o.ctx),
  });
  const omslagUrl = omslagBron ? (beelden.get(omslagBron) ?? null) : null;
  const inhoud = zonderDubbeleOmslag(opmaak, omslagUrl, (u) => herkomst.get(u));
  const rij = blogRij(wp, { slug, inhoud, omslagUrl, omslagAlt: omslag?.alt ?? "", categorie, categorieen, tags, gepubliceerdOp: r.datum! });

  if (o.proef) {
    r.status = "zou-worden-aangemaakt";
    r.afbeeldingen.nieuw = bronnen.size;
    r.doorverwijzing = `/${slug} → /blog/${slug} (permanent)`;
    return;
  }

  const db = adminClient();
  const { data, error } = await db.from("blog_berichten").insert(rij).select("id").single();
  if (error?.code === "23505") {
    r.status = "overgeslagen";
    r.meldingen.push(`Er bestaat al een blogbericht /blog/${slug}; dat is niet overschreven.`);
    return;
  }
  if (error || !data) throw new Error(error?.message ?? "aanmaken mislukt");
  r.status = "aangemaakt";

  // Zoals bij publiceren in het beheer: een doorverwijzing vanaf /blog/<slug> zou het bericht verbergen.
  const waarschuwing = await werkDoorverwijzingenBij(`/blog/${slug}`);
  if (waarschuwing) r.meldingen.push(waarschuwing);
  const teksten: string[] = [];
  for (const s of [slug, ...x.oudeSlugs]) {
    const dv = await regelOudAdres(s, slug, o.paginaSlugs);
    if (dv.tekst) teksten.push(dv.tekst);
    if (dv.melding) r.meldingen.push(dv.melding);
  }
  r.doorverwijzing = teksten.join("; ") || null;
  legeDoorverwijzingCache();
  vernieuwBlog(slug);
  revalidatePath(DOORVERWIJZINGEN_PAD);

  await logActie({
    actie: "blog.overnemen",
    onderwerpSoort: "blog",
    onderwerpId: data.id as string,
    omschrijving: `Blogbericht ‘${rij.titel}’ overgenomen van de oude website (${r.url})`,
    details: { slug, gepubliceerd_op: rij.gepubliceerd_op, afbeeldingen: r.afbeeldingen, doorverwijzing: r.doorverwijzing },
    gebruiker: null,
  });
}

// Doorverwijzingen herstellen -------------------------------------------------------------

export interface DoorverwijzingHerstel {
  van: string;
  oudNaar: string;
  nieuwNaar: string | null;
  /** Hoe het nieuwe adres is gevonden, of waarom er niets is veranderd. */
  reden: string;
  /** Alleen ter informatie (niet toegepast): een bericht waarvan de slug erop lijkt. */
  suggestie?: string;
}

export interface HerstelRapport {
  proef: boolean;
  bekeken: number;
  aangepast: number;
  items: DoorverwijzingHerstel[];
  nietGedaan: string[];
}

/**
 * Tijdelijke doorverwijzingen naar precies /blog (oude blogadressen waarvan de
 * slug op de oude site veranderde) laten wijzen naar het juiste bericht: als het
 * oude adres zelf een blogslug is, of als de oude site het doorstuurt naar een
 * bericht dat op de nieuwe site staat. Die worden permanent. Met `proef` wordt
 * niets opgeslagen.
 */
export async function herstelBlogDoorverwijzingen(opties: { proef: boolean; stopNa?: number }): Promise<HerstelRapport> {
  const db = adminClient();
  const { data, error } = await db.from("doorverwijzingen").select("id, van, naar, permanent").eq("naar", "/blog").eq("permanent", false).limit(1000);
  if (error) throw new Error(`Doorverwijzingen lezen: ${error.message}`);
  const rijen = (data ?? []) as { id: string; van: string; naar: string }[];
  const blogSlugs = new Set((await bestaandeBerichten()).map((b) => b.slug));
  const rapport: HerstelRapport = { proef: opties.proef, bekeken: rijen.length, aangepast: 0, items: [], nietGedaan: [] };

  for (const rij of rijen) {
    if (opties.stopNa && Date.now() > opties.stopNa) {
      rapport.nietGedaan.push(rij.van);
      continue;
    }
    const item: DoorverwijzingHerstel = { van: rij.van, oudNaar: rij.naar, nieuwNaar: null, reden: "" };
    rapport.items.push(item);
    const oudeSlug = oudeSlugUitPad(rij.van);
    let slug: string | null = oudeSlug && blogSlugs.has(oudeSlug) ? oudeSlug : null;
    if (slug) item.reden = "het oude adres is zelf een blogbericht";
    else {
      const pad = rij.van.startsWith("/blog/") && oudeSlug ? `/${oudeSlug}` : rij.van;
      const v = /^\/[A-Za-z0-9/_-]*$/.test(pad) ? await volgOudAdres(`${OUDE_SITE}${pad.replace(/\/?$/, "/")}`) : null;
      if (!v) item.reden = "de oude site gaf geen antwoord (of het adres is daar niet op te vragen)";
      else if (v.doorgestuurd) {
        slug = blogSlugVoorOudAdres(v.url, blogSlugs);
        const doel = (() => {
          try {
            return new URL(v.url).pathname;
          } catch {
            return v.url;
          }
        })();
        if (slug) item.reden = `de oude site stuurt door naar ${doel}`;
        else {
          const elders = oudeSlugUitPad(doel);
          item.reden = elders
            ? `de oude site stuurt door naar ${doel}, maar /blog/${elders} bestaat niet op de nieuwe site (eerst overnemen?)`
            : `de oude site stuurt door naar ${doel} (geen blogbericht)`;
        }
      } else if (v.status === 200 && oudeSlug) {
        const wp = await haalWpBericht(oudeSlug).catch(() => null);
        item.reden = wp ? `staat op de oude site als bericht, maar niet in de nieuwe blog (eerst overnemen?)` : `de oude site toont hier een pagina, geen bericht`;
      } else item.reden = `onbekend op de oude site (HTTP ${v.status})`;
    }
    if (!slug) {
      if (oudeSlug) {
        const s = suggereerBlogSlug(oudeSlug, blogSlugs);
        if (s) item.suggestie = `/blog/${s}`;
      }
      continue;
    }
    const naar = `/blog/${slug}`;
    if (naar === rij.van) {
      item.reden = "zou naar zichzelf verwijzen; niet aangepast";
      continue;
    }
    item.nieuwNaar = naar;
    if (opties.proef) continue;
    const { error: fout } = await db.from("doorverwijzingen").update({ naar, permanent: true }).eq("id", rij.id).eq("naar", "/blog");
    if (fout) {
      item.nieuwNaar = null;
      item.reden = `opslaan mislukt: ${fout.message}`;
      continue;
    }
    rapport.aangepast++;
  }
  if (rapport.aangepast) {
    legeDoorverwijzingCache();
    revalidatePath(DOORVERWIJZINGEN_PAD);
    await logActie({
      actie: "doorverwijzingen.herstellen",
      onderwerpSoort: "doorverwijzing",
      omschrijving: `${rapport.aangepast} tijdelijke doorverwijzing(en) naar /blog verwezen naar het juiste blogbericht`,
      details: { items: rapport.items.filter((i) => i.nieuwNaar).map((i) => `${i.van} → ${i.nieuwNaar}`) },
      gebruiker: null,
    });
  }
  return rapport;
}

// Synchroniseren met de oude site ---------------------------------------------------------

/** Voert taken uit met hooguit `n` tegelijk. */
async function beperkt<T, U>(items: readonly T[], n: number, f: (x: T) => Promise<U>): Promise<U[]> {
  const uit: U[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        uit[k] = await f(items[k]);
      }
    }),
  );
  return uit;
}

/** Alle pagina's van een lijst uit de REST-API (100 per keer), tot een pagina niet vol is. */
async function alleWp<T>(pad: string): Promise<T[]> {
  const uit: T[] = [];
  for (let start = 1; start < 100; start += 4) {
    const paginas = await Promise.all(
      [0, 1, 2, 3].map((d) => haalJson<T[]>(`${WP}${pad}${pad.includes("?") ? "&" : "?"}per_page=100&page=${start + d}`).catch(() => null)),
    );
    for (const p of paginas) if (Array.isArray(p)) uit.push(...p);
    if (paginas.some((p) => !Array.isArray(p) || p.length < 100)) return uit;
  }
  return uit;
}

/** Namen van tags per id (alleen de gevraagde id's, 100 per verzoek). */
async function wpTagNamen(ids: readonly number[]): Promise<Map<number, WpTerm>> {
  const groepen: number[][] = [];
  for (let i = 0; i < ids.length; i += 100) groepen.push(ids.slice(i, i + 100));
  const lijsten = await beperkt(groepen, 5, async (g) => {
    const l = await haalJson<WpTerm[]>(`${WP}/tags?include=${g.join(",")}&per_page=100&_fields=id,name,slug,taxonomy`);
    if (!Array.isArray(l)) throw new Error("De tags van de oude site konden niet worden gelezen.");
    return l;
  });
  return new Map(lijsten.flat().map((t) => [t.id, { ...t, taxonomy: "post_tag" }]));
}

export interface SyncRapport {
  proef: boolean;
  verbergenOntbrekend: boolean;
  /** De tijd was op voordat alle berichten gekoppeld waren: dan wordt niets verborgen. */
  onvolledig: boolean;
  oudeSite: { berichten: number; categorieen: number; tags: number };
  nieuweSite: { berichten: number };
  aantallen: {
    gekoppeld: number;
    viaOudeSlug: number;
    opInhoudGekoppeld: number;
    bijgewerkt: number;
    categorieen: number;
    tags: number;
    datums: number;
    titelsAangepast: number;
    titelsAlleenGemeld: number;
    ontbrekendOpOudeSite: number;
    verborgen: number;
    alleenOpOudeSite: number;
    categorielijst: number;
    categorieDoorverwijzingen: number;
  };
  viaOudeSlug: { slug: string; oudeSite: string }[];
  /**
   * Gekoppeld op inhoud (zelfde omslagfoto of samenvatting): de oude site gaf het
   * bericht een nieuwe slug zonder doorverwijzing. Het oude adres op de oude site
   * (/<oudeSite>) verwijst voortaan naar dit bericht.
   */
  opInhoudGekoppeld: { slug: string; oudeSite: string; reden: string }[];
  categorieen: { slug: string; van: string[]; naar: string[]; hoofdVan: string | null; hoofdNaar: string | null }[];
  tags: { slug: string; erbij: string[]; eraf: string[] }[];
  datums: { slug: string; van: string | null; naar: string }[];
  titels: { slug: string; nieuweSite: string; oudeSite: string; aangepast: boolean }[];
  /** Gepubliceerd op de nieuwe site, maar niet (meer) op de oude site. */
  ontbrekendOpOudeSite: { slug: string; titel: string; lijktVanOudeSite: boolean; verborgen: boolean; reden: string }[];
  /** Op de oude site, niet op de nieuwe (over te nemen met "urls"). */
  alleenOpOudeSite: { url: string; titel: string; datum: string | null }[];
  /** Concept op de nieuwe site, maar online op de oude. */
  conceptOpNieuweSite: string[];
  /** Twee berichten op de nieuwe site die bij hetzelfde bericht op de oude site horen. */
  dubbelGekoppeld: { oudeSite: string; nieuweSite: string[] }[];
  fouten: string[];
}

/**
 * Maakt de blog gelijk aan die van de oude site: per bericht dat op beide staat
 * (zelfde slug, of de oude site stuurt de slug van de nieuwe site door) worden de
 * hoofdcategorie, alle categorieën en de tags precies die van de oude site en de
 * publicatiedatum die van de oude site. Titels worden gelijkgetrokken als ze in
 * het beheer niet zijn bewerkt (anders alleen gemeld). Berichten die niet op de
 * oude site staan worden gemeld en met `verbergenOntbrekend` concept (nooit
 * verwijderd); alleen berichten die zelf van de oude site lijken te komen. Ook de
 * categorielijst (met hoofd- en subcategorieën) en de oude categorieadressen
 * worden bijgewerkt. Met `proef` wordt niets opgeslagen.
 */
export async function synchroniseerBlogMetOudeSite(opties: { proef: boolean; verbergenOntbrekend?: boolean; stopNa?: number }): Promise<SyncRapport> {
  const db = adminClient();
  const rapport: SyncRapport = {
    proef: opties.proef,
    verbergenOntbrekend: Boolean(opties.verbergenOntbrekend),
    onvolledig: false,
    oudeSite: { berichten: 0, categorieen: 0, tags: 0 },
    nieuweSite: { berichten: 0 },
    aantallen: {
      gekoppeld: 0,
      viaOudeSlug: 0,
      opInhoudGekoppeld: 0,
      bijgewerkt: 0,
      categorieen: 0,
      tags: 0,
      datums: 0,
      titelsAangepast: 0,
      titelsAlleenGemeld: 0,
      ontbrekendOpOudeSite: 0,
      verborgen: 0,
      alleenOpOudeSite: 0,
      categorielijst: 0,
      categorieDoorverwijzingen: 0,
    },
    viaOudeSlug: [],
    opInhoudGekoppeld: [],
    categorieen: [],
    tags: [],
    datums: [],
    titels: [],
    ontbrekendOpOudeSite: [],
    alleenOpOudeSite: [],
    conceptOpNieuweSite: [],
    dubbelGekoppeld: [],
    fouten: [],
  };

  // 1. De oude site: berichten, categorieën en de gebruikte tags.
  const [wpBerichten, wpCats] = await Promise.all([
    alleWp<WpLijstBericht>("/posts?status=publish&_fields=id,slug,date_gmt,title,categories,tags"),
    alleWp<WpTerm & { parent: number }>("/categories?_fields=id,name,slug,parent,taxonomy"),
  ]);
  if (!wpBerichten.length || !wpCats.length) throw new Error("De berichten of categorieën van de oude site konden niet worden gelezen.");
  const wpTags = await wpTagNamen([...new Set(wpBerichten.flatMap((p) => p.tags))]);
  rapport.oudeSite = { berichten: wpBerichten.length, categorieen: wpCats.length, tags: wpTags.size };
  const catVan = new Map(wpCats.map((c) => [c.id, { ...c, taxonomy: "category" }]));
  const ouderVan = (id: number) => catVan.get(id)?.parent;
  const wpVanSlug = new Map(wpBerichten.map((p) => [p.slug, p]));

  // 2. De nieuwe site.
  const [{ data: rijenData, error }, { data: versieData }, { data: oudeBeeldData }] = await Promise.all([
    db.from("blog_berichten").select("id, slug, titel, samenvatting, categorie, categorieen, tags, status, gepubliceerd_op, aangemaakt_op, ai_gegenereerd, omslag_url").limit(5000),
    db.from("versies").select("ref").eq("soort", "blog").limit(20000),
    db.from("blog_berichten").select("id").like("inhoud", "%/public/blog/wp/%").limit(5000),
  ]);
  if (error) throw new Error(`Blogberichten lezen: ${error.message}`);
  type Rij = SyncRij & { samenvatting: string; aangemaakt_op: string; ai_gegenereerd: boolean; omslag_url: string | null };
  const rijen = (rijenData ?? []) as Rij[];
  rapport.nieuweSite.berichten = rijen.length;
  // Een versie bestaat alleen als het bericht ooit in het beheer is opgeslagen.
  const bewerkt = new Set(((versieData ?? []) as { ref: string }[]).map((v) => v.ref));
  const metOudeBeelden = new Set(((oudeBeeldData ?? []) as { id: string }[]).map((r) => r.id));

  // 3. Koppelen: zelfde slug, anders via de doorverwijzing op de oude site.
  const koppeling = new Map<string, WpLijstBericht>(); // rij-id → bericht op de oude site
  const zonder: Rij[] = [];
  for (const r of rijen) {
    const wp = wpVanSlug.get(r.slug);
    if (wp) koppeling.set(r.id, wp);
    else zonder.push(r);
  }
  const teLaat = () => {
    if (opties.stopNa && Date.now() > opties.stopNa) rapport.onvolledig = true;
    return rapport.onvolledig;
  };
  await beperkt(zonder, 6, async (r) => {
    if (teLaat()) return;
    const v = await volgOudAdres(`${OUDE_SITE}/${r.slug}/`);
    const nieuw = v?.doorgestuurd ? oudeSlugUitPad(new URL(v.url).pathname) : null;
    const wp = nieuw ? wpVanSlug.get(nieuw) : undefined;
    if (!wp) return;
    koppeling.set(r.id, wp);
    rapport.viaOudeSlug.push({ slug: r.slug, oudeSite: wp.slug });
  });
  const perWp = new Map<number, Rij[]>();
  for (const r of rijen) {
    const wp = koppeling.get(r.id);
    if (wp) perWp.set(wp.id, [...(perWp.get(wp.id) ?? []), r]);
  }
  for (const [wpId, lijst] of perWp) {
    if (lijst.length < 2) continue;
    const wp = wpBerichten.find((p) => p.id === wpId)!;
    rapport.dubbelGekoppeld.push({ oudeSite: wp.slug, nieuweSite: lijst.map((r) => r.slug) });
    // Alleen het bericht met dezelfde slug wordt bijgewerkt; de andere worden gemeld.
    for (const r of lijst) if (r.slug !== wp.slug) koppeling.delete(r.id);
  }
  // Berichten die op de oude site een nieuwe slug en titel kregen zonder doorverwijzing:
  // herkennen aan dezelfde omslagfoto of samenvatting (zie vindVermoedelijkDubbel).
  const losseRijen = rijen.filter((r) => !koppeling.has(r.id) && r.status === "gepubliceerd");
  const gekoppeld0 = new Set([...perWp.keys()]);
  const losseWp = wpBerichten.filter((p) => !gekoppeld0.has(p.id)).slice(0, 40);
  if (losseRijen.length && losseWp.length) {
    await beperkt(losseWp, 5, async (p) => {
      if (teLaat()) return;
      const volledig = await haalWpBericht(p.slug).catch(() => null);
      if (!volledig) return;
      const vrij = losseRijen.filter((r) => !koppeling.has(r.id));
      const d = vindVermoedelijkDubbel(
        { titel: htmlNaarTekst(p.title.rendered), samenvatting: volledig.excerpt.rendered, omslagBron: omslagVan(volledig, "")?.bron ?? null },
        vrij,
      );
      const r = d ? vrij.find((x) => x.slug === d.slug) : undefined;
      if (!r) return;
      koppeling.set(r.id, p);
      perWp.set(p.id, [r]);
      rapport.opInhoudGekoppeld.push({ slug: r.slug, oudeSite: p.slug, reden: d!.reden });
    });
  }
  rapport.aantallen.gekoppeld = koppeling.size;
  rapport.aantallen.viaOudeSlug = rapport.viaOudeSlug.length;
  rapport.aantallen.opInhoudGekoppeld = rapport.opInhoudGekoppeld.length;
  const gekoppeldeWp = new Set([...koppeling.values()].map((p) => p.id));
  for (const p of wpBerichten) {
    if (!gekoppeldeWp.has(p.id) && ![...perWp.keys()].includes(p.id)) {
      rapport.alleenOpOudeSite.push({ url: `${OUDE_SITE}/${p.slug}/`, titel: htmlNaarTekst(p.title.rendered), datum: publicatieMoment(p.date_gmt) });
    }
  }
  rapport.aantallen.alleenOpOudeSite = rapport.alleenOpOudeSite.length;

  // 4. Per gekoppeld bericht bepalen wat er verandert.
  const updates: { id: string; slug: string; velden: Record<string, unknown> }[] = [];
  for (const r of rijen) {
    const wp = koppeling.get(r.id);
    if (!wp) continue;
    const termen = exacteTermen(
      wp.categories.map((id) => catVan.get(id)).filter((c): c is NonNullable<typeof c> => Boolean(c)),
      wp.tags.map((id) => wpTags.get(id)).filter((t): t is WpTerm => Boolean(t)),
      ouderVan,
      r.categorie,
    );
    const w = bepaalSyncWijziging(r, wp, termen, bewerkt.has(r.id));
    if (w.categorieen) rapport.categorieen.push({ slug: r.slug, ...w.categorieen });
    if (w.tags) rapport.tags.push({ slug: r.slug, ...w.tags });
    if (w.datum) rapport.datums.push({ slug: r.slug, ...w.datum });
    if (w.titel) rapport.titels.push({ slug: r.slug, ...w.titel });
    if (w.concept) rapport.conceptOpNieuweSite.push(r.slug);
    if (Object.keys(w.velden).length) updates.push({ id: r.id, slug: r.slug, velden: w.velden });
  }
  rapport.aantallen.categorieen = rapport.categorieen.length;
  rapport.aantallen.tags = rapport.tags.length;
  rapport.aantallen.datums = rapport.datums.length;
  rapport.aantallen.titelsAangepast = rapport.titels.filter((t) => t.aangepast).length;
  rapport.aantallen.titelsAlleenGemeld = rapport.titels.length - rapport.aantallen.titelsAangepast;

  // 5. Gepubliceerd op de nieuwe site, niet op de oude.
  const grens = importGrens(rijen.filter((r) => koppeling.has(r.id)).map((r) => r.aangemaakt_op));
  const verbergen: Rij[] = [];
  for (const r of rijen) {
    if (koppeling.has(r.id) || r.status !== "gepubliceerd" || rapport.dubbelGekoppeld.some((d) => d.nieuweSite.includes(r.slug))) continue;
    const oud = lijktVanOudeSite(r, grens, metOudeBeelden.has(r.id));
    const reden = r.ai_gegenereerd
      ? "door AI geschreven op de nieuwe site; blijft staan"
      : oud
        ? "komt van de oude site maar staat daar niet meer online"
        : "lijkt op de nieuwe site geschreven (na de import); blijft staan";
    // Niet verbergen als de koppeling niet af is: dan staat het bericht misschien wél op de oude site.
    const verborgen = Boolean(opties.verbergenOntbrekend && oud && !rapport.onvolledig);
    rapport.ontbrekendOpOudeSite.push({ slug: r.slug, titel: r.titel, lijktVanOudeSite: oud, verborgen: verborgen && !opties.proef, reden });
    if (verborgen) verbergen.push(r);
  }
  rapport.aantallen.ontbrekendOpOudeSite = rapport.ontbrekendOpOudeSite.length;

  // 6. Categorielijst en oude categorieadressen.
  const naamVan = (id: number) => htmlNaarTekst(catVan.get(id)?.name ?? "").slice(0, 60);
  const lijst: BlogCategorie[] = wpCats
    .filter((c) => c.slug !== "uncategorized")
    .map((c) => ({ naam: naamVan(c.id), wp_slug: c.slug, ouder: c.parent ? naamVan(c.parent) || null : null, volgorde: 0 }))
    .filter((c) => c.naam);
  rapport.aantallen.categorielijst = lijst.length;
  const paden = oudeCategoriePaden(lijst);

  if (opties.proef) {
    rapport.aantallen.bijgewerkt = updates.length;
    rapport.aantallen.verborgen = verbergen.length;
    rapport.aantallen.categorieDoorverwijzingen = paden.length;
    return rapport;
  }

  // 7. Opslaan: eerst de categorielijst (hoofdcategorieën vóór subcategorieën).
  for (const groep of [lijst.filter((c) => !c.ouder), lijst.filter((c) => c.ouder)]) {
    if (!groep.length) continue;
    const { error: fout } = await db.from("blog_categorieen").upsert(
      groep.map((c) => ({ naam: c.naam, wp_slug: c.wp_slug, ouder: c.ouder })),
      { onConflict: "naam" },
    );
    if (fout) rapport.fouten.push(`Categorielijst bijwerken: ${fout.message}`);
  }
  {
    const { data: dv, error: fout } = await db
      .from("doorverwijzingen")
      .upsert(paden.map((p) => ({ ...p, permanent: true })), { onConflict: "van", ignoreDuplicates: true })
      .select("van");
    if (fout) rapport.fouten.push(`Categorieadressen: ${fout.message}`);
    rapport.aantallen.categorieDoorverwijzingen = dv?.length ?? 0;
  }

  // Het adres van de oude site (/<slug daar>) naar het gekoppelde bericht (zoals bij overnemen).
  if (rapport.opInhoudGekoppeld.length) {
    const { data: paginas } = await db.from("paginas").select("slug");
    const paginaSlugs = new Set(((paginas ?? []) as { slug: string }[]).map((p) => p.slug));
    for (const k of rapport.opInhoudGekoppeld) {
      const dv = await regelOudAdres(k.oudeSite, k.slug, paginaSlugs);
      if (dv.melding) rapport.fouten.push(dv.melding);
    }
    legeDoorverwijzingCache();
  }

  const gewijzigd = new Set<string>();
  await beperkt(updates, 8, async (u) => {
    const { error: fout } = await db.from("blog_berichten").update(u.velden).eq("id", u.id);
    if (fout) rapport.fouten.push(`${u.slug}: ${fout.message}`);
    else gewijzigd.add(u.slug);
  });
  rapport.aantallen.bijgewerkt = gewijzigd.size;
  if (verbergen.length) {
    const { data: weg, error: fout } = await db
      .from("blog_berichten")
      .update({ status: "concept", gepubliceerd_op: null })
      .in("id", verbergen.map((r) => r.id))
      .select("slug");
    if (fout) rapport.fouten.push(`Verbergen: ${fout.message}`);
    for (const w of (weg ?? []) as { slug: string }[]) gewijzigd.add(w.slug);
    rapport.aantallen.verborgen = weg?.length ?? 0;
    const echt = new Set(((weg ?? []) as { slug: string }[]).map((w) => w.slug));
    for (const o of rapport.ontbrekendOpOudeSite) o.verborgen = echt.has(o.slug);
  }

  // 8. Eén keer vernieuwen.
  vernieuwBlog(...gewijzigd);
  if (rapport.aantallen.categorieDoorverwijzingen) {
    legeDoorverwijzingCache();
    revalidatePath(DOORVERWIJZINGEN_PAD);
  }
  await logActie({
    actie: "blog.synchroniseren",
    onderwerpSoort: "blog",
    omschrijving: `Blog gelijkgetrokken met de oude website: ${rapport.aantallen.bijgewerkt} bericht(en) bijgewerkt, ${rapport.aantallen.verborgen} verborgen`,
    details: { aantallen: rapport.aantallen, verborgen: rapport.ontbrekendOpOudeSite.filter((o) => o.verborgen).map((o) => o.slug), fouten: rapport.fouten.slice(0, 20) },
    gebruiker: null,
  });
  return rapport;
}
