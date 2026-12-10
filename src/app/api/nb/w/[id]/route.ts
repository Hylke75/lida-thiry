import { klopt, UUID_PATROON } from "@/lib/nieuwsbrief/links";
import { renderWebversie } from "@/lib/nieuwsbrief/verzenden";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Webversie van een nieuwsbrief ("Bekijk deze mail in je browser"), zoals de
// archieflink in Mailchimp: /api/nb/w/<verzending>?s=<handtekening>. Alleen met
// een geldige handtekening, zodat niemand andermans mail kan openen.

const KOPPEN = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  // Geen scripts: de mail-HTML is opgeschoond, dit is een extra slot op de deur.
  "Content-Security-Policy": "script-src 'none'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};

function nietGevonden(): Response {
  return new Response(
    `<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Niet gevonden</title></head><body style="font-family:sans-serif;padding:40px">Deze mail is niet (meer) beschikbaar.</body></html>`,
    { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", ...KOPPEN } },
  );
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = new URL(request.url).searchParams.get("s") ?? "";
  if (!UUID_PATROON.test(id) || !s) return nietGevonden();
  try {
    if (!klopt(id, "webversie", s)) return nietGevonden();
    const html = await renderWebversie(id);
    if (!html) return nietGevonden();
    return new Response(html, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", ...KOPPEN } });
  } catch (e) {
    console.error("Webversie tonen mislukt", id, e);
    return nietGevonden();
  }
}
