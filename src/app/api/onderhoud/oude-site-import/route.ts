import { NextResponse } from "next/server";
import { isGeldigeCron } from "@/lib/cron-auth";
import { isGeldigOnderhoudToken } from "@/lib/onderhoud-token";
import { importeerOudePaginas, importeerOudeReviews, type ReviewsRapport } from "@/lib/oude-site/import";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Na deze tijd geen nieuwe pagina's meer beginnen, zodat het antwoord nog binnen maxDuration past. */
const STOP_NA_MS = 240_000;
const MAX_URLS = 20;

/**
 * Neemt pagina's (en desgewenst de reviews) van de oude WordPress-site over.
 * Body: { "urls": ["https://lidathiry.nl/kleuradvies/", …], "reviews": true,
 * "concept": false }. Pagina's worden direct gepubliceerd (zoals de knop
 * Publiceren), tenzij "concept": true. Bestaande pagina's worden nooit
 * overschreven. Reviews komen van /reviews/ en de homepage van de oude site.
 * Beveiligd met CRON_SECRET of een eenmalige onderhoudssleutel (doel
 * 'oude-site-import', header x-onderhoud-token). Antwoordt met een rapport.
 */
export async function POST(request: Request) {
  if (!isGeldigeCron(request) && !(await isGeldigOnderhoudToken(request, "oude-site-import"))) {
    return NextResponse.json({ fout: "Niet geautoriseerd." }, { status: 401 });
  }
  const start = Date.now();
  let body: { urls?: unknown; reviews?: unknown; concept?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ fout: "Stuur JSON mee: { urls: [...], reviews: true }." }, { status: 400 });
  }
  const urls = Array.isArray(body?.urls) ? body.urls.filter((u): u is string => typeof u === "string").slice(0, MAX_URLS) : [];
  const metReviews = body?.reviews === true;
  if (!urls.length && !metReviews) {
    return NextResponse.json({ fout: "Geef urls (een lijst met adressen van lidathiry.nl) en/of reviews: true." }, { status: 400 });
  }

  // Eerst de reviews, zodat de reviewsblokken op de nieuwe pagina's meteen iets tonen.
  let reviews: ReviewsRapport | { fout: string } | null = null;
  if (metReviews) {
    try {
      reviews = await importeerOudeReviews(null);
    } catch (e) {
      reviews = { fout: e instanceof Error ? e.message : String(e) };
    }
  }
  const paginas = urls.length
    ? await importeerOudePaginas(urls, { publiceren: body?.concept !== true, gebruiker: null, magDoorverwijzen: true, stopNa: start + STOP_NA_MS })
    : [];
  return NextResponse.json({ paginas, reviews, duur_ms: Date.now() - start });
}
