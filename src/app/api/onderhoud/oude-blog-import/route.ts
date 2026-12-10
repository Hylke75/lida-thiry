import { NextResponse } from "next/server";
import { isGeldigeCron } from "@/lib/cron-auth";
import { isGeldigOnderhoudToken } from "@/lib/onderhoud-token";
import {
  herstelBlogDoorverwijzingen,
  importeerOudeBlogberichten,
  synchroniseerBlogMetOudeSite,
  type HerstelRapport,
  type SyncRapport,
} from "@/lib/oude-site/blog";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Na deze tijd geen nieuwe berichten of doorverwijzingen meer beginnen, zodat het antwoord nog binnen maxDuration past. */
const STOP_NA_MS = 240_000;
const MAX_URLS = 40;

/**
 * Neemt blogberichten van de oude WordPress-site over die na de oorspronkelijke
 * blogimport zijn verschenen (of een nieuwe slug kregen), trekt de blog gelijk
 * met de oude site en/of herstelt tijdelijke doorverwijzingen naar /blog.
 * Body: { "urls": ["https://lidathiry.nl/ik-wil-breien/", …] (max. 40),
 * "synchroniseren": true, "verbergen_ontbrekend": true,
 * "doorverwijzingen_herstellen": true, "proef": true, "forceer": ["slug"] }.
 * Met "proef" wordt niets opgeslagen (alleen een rapport). Bestaande berichten
 * worden bij het overnemen nooit overschreven; berichten die op een bestaand
 * bericht lijken worden overgeslagen, tenzij hun slug in "forceer" staat.
 * "synchroniseren" zet categorieën, tags, publicatiedatum en (onbewerkte) titels
 * gelijk aan de oude site en meldt berichten die daar niet (meer) staan; met
 * "verbergen_ontbrekend" worden die concept (nooit verwijderd). Volgorde: eerst
 * overnemen, dan synchroniseren, dan de doorverwijzingen herstellen.
 * Beveiligd met CRON_SECRET of een onderhoudssleutel (doel 'oude-blog-import',
 * header x-onderhoud-token). Antwoordt met een rapport.
 */
export async function POST(request: Request) {
  if (!isGeldigeCron(request) && !(await isGeldigOnderhoudToken(request, "oude-blog-import"))) {
    return NextResponse.json({ fout: "Niet geautoriseerd." }, { status: 401 });
  }
  const start = Date.now();
  let body: {
    urls?: unknown;
    synchroniseren?: unknown;
    verbergen_ontbrekend?: unknown;
    doorverwijzingen_herstellen?: unknown;
    proef?: unknown;
    forceer?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ fout: 'Stuur JSON mee: { "urls": [...], "synchroniseren": true, "doorverwijzingen_herstellen": true, "proef": true }.' }, { status: 400 });
  }
  const urls = Array.isArray(body?.urls) ? body.urls.filter((u): u is string => typeof u === "string") : [];
  if (urls.length > MAX_URLS) {
    return NextResponse.json({ fout: `Hooguit ${MAX_URLS} adressen per keer (nu ${urls.length}); verdeel ze over meerdere aanroepen.` }, { status: 400 });
  }
  const herstellen = body?.doorverwijzingen_herstellen === true;
  const synchroniseren = body?.synchroniseren === true;
  const verbergenOntbrekend = body?.verbergen_ontbrekend === true;
  if (verbergenOntbrekend && !synchroniseren) {
    return NextResponse.json({ fout: '"verbergen_ontbrekend" werkt alleen samen met "synchroniseren": true.' }, { status: 400 });
  }
  if (!urls.length && !herstellen && !synchroniseren) {
    return NextResponse.json(
      { fout: 'Geef "urls" (adressen van berichten op lidathiry.nl), "synchroniseren": true en/of "doorverwijzingen_herstellen": true.' },
      { status: 400 },
    );
  }
  const proef = body?.proef === true;
  const forceer = Array.isArray(body?.forceer) ? body.forceer.filter((s): s is string => typeof s === "string").slice(0, MAX_URLS) : [];
  const stopNa = start + STOP_NA_MS;

  let berichten: Awaited<ReturnType<typeof importeerOudeBlogberichten>> | { fout: string } = [];
  if (urls.length) {
    try {
      berichten = await importeerOudeBlogberichten(urls, { proef, forceer, stopNa });
    } catch (e) {
      berichten = { fout: e instanceof Error ? e.message : String(e) };
    }
  }
  let synchronisatie: SyncRapport | { fout: string } | null = null;
  if (synchroniseren) {
    try {
      synchronisatie = await synchroniseerBlogMetOudeSite({ proef, verbergenOntbrekend, stopNa });
    } catch (e) {
      synchronisatie = { fout: e instanceof Error ? e.message : String(e) };
    }
  }
  let doorverwijzingen: HerstelRapport | { fout: string } | null = null;
  if (herstellen) {
    try {
      doorverwijzingen = await herstelBlogDoorverwijzingen({ proef, stopNa });
    } catch (e) {
      doorverwijzingen = { fout: e instanceof Error ? e.message : String(e) };
    }
  }
  const nietGedaan = [
    ...(Array.isArray(berichten) ? berichten.filter((b) => b.status === "niet-gedaan").map((b) => b.url) : []),
    ...(doorverwijzingen && "nietGedaan" in doorverwijzingen ? doorverwijzingen.nietGedaan : []),
  ];
  return NextResponse.json({ proef, berichten, synchronisatie, doorverwijzingen, niet_gedaan: nietGedaan, duur_ms: Date.now() - start });
}
