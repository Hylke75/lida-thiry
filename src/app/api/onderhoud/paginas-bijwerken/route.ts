import { NextResponse } from "next/server";
import { isGeldigeCron } from "@/lib/cron-auth";
import { isGeldigOnderhoudToken } from "@/lib/onderhoud-token";
import { leesBijwerkVerzoek } from "@/lib/paginas/bijwerk-regels";
import { werkPaginasBij } from "@/lib/paginas/bijwerken";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Na deze tijd geen nieuwe pagina's meer beginnen, zodat het antwoord nog binnen maxDuration past. */
const STOP_NA_MS = 240_000;

/**
 * Werkt bestaande pagina's bij (bijv. na het overzetten van de oude website).
 * Body: { "paginas": [ { "slug": "kleuradvies", "titel"?, "intro"?, "inhoud"?,
 * "hoofdpagina"?: "<slug>" | null, "in_menu"?, "in_footer"?, "menu_label"?,
 * "volgorde"?, "seo_titel"?, "seo_omschrijving"?, "omslag_url"?, "omslag_alt"?,
 * "publiceren"?: true, "oude_paden"?: ["/oud/pad/"] } ] } — hooguit 40 per keer.
 * Alleen meegestuurde velden veranderen. Opslaan en publiceren gaan zoals in het
 * beheer (validatie, controle op de hoofdpagina, versiegeschiedenis,
 * doorverwijzingen, verversen van de site). Elk oud pad wordt een permanente
 * doorverwijzing naar /<slug> (een tijdelijke of al naar /<slug> wijzende wordt
 * overschreven; een permanente naar iets anders is een conflict). Een onbekende
 * slug of ongeldige pagina geeft een foutregel; de rest gaat door.
 * Beveiligd met CRON_SECRET of een onderhoudssleutel (doel 'paginas-bijwerken',
 * header x-onderhoud-token). Antwoordt met een rapport per pagina.
 */
export async function POST(request: Request) {
  if (!isGeldigeCron(request) && !(await isGeldigOnderhoudToken(request, "paginas-bijwerken"))) {
    return NextResponse.json({ fout: "Niet geautoriseerd." }, { status: 401 });
  }
  const start = Date.now();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ fout: "Stuur JSON mee: { \"paginas\": [ { \"slug\": \"…\", … } ] }." }, { status: 400 });
  }
  const verzoek = leesBijwerkVerzoek(body);
  if (!verzoek.ok) return NextResponse.json({ fout: verzoek.fout }, { status: 400 });
  const paginas = await werkPaginasBij(verzoek.paginas, start + STOP_NA_MS);
  const telling = {
    totaal: paginas.length,
    gelukt: paginas.filter((p) => p.status !== "fout").length,
    fouten: paginas.filter((p) => p.status === "fout").length,
    conflicten: paginas.reduce((n, p) => n + p.doorverwijzingen.filter((d) => d.status === "conflict").length, 0),
  };
  return NextResponse.json({ telling, paginas, duur_ms: Date.now() - start });
}
