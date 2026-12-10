import { registreerFout } from "@/lib/fouten/registreer";
import { cspBericht, isCspContentType, leesCspRapport, MAX_CSP_BYTES } from "@/lib/fouten/csp-rapport";
import { leesBeperkt } from "@/lib/fouten/lees-body";
import { magDoor, magDoorOpSleutel } from "@/lib/rate-limit";

export const runtime = "nodejs";

const LEEG = () => new Response(null, { status: 204 });

/** Per IP-adres: zoveel verzoeken per 10 minuten (een pagina met een paar overtredingen past ruim). */
const MAX_PER_IP = 30;
/** Over alle bezoekers samen: zoveel verzoeken per uur (rem op een vloed van verzonnen meldingen). */
const MAX_TOTAAL = 600;

/**
 * Ontvangt CSP-overtredingen van browsers (report-uri en report-to, zie src/lib/csp.ts
 * en docs/csp.md) en zet ze in de foutlog met bron "csp". Ze staan dan in Beheer →
 * Fouten en in het dagelijkse foutenoverzicht; er gaat geen losse mail uit. Openbaar
 * endpoint: alleen de verwachte Content-Types, hooguit 64 KB, een limiet per IP-adres
 * en in totaal, en de invoer wordt nooit teruggestuurd (altijd een leeg antwoord).
 */
export async function POST(request: Request) {
  if (!isCspContentType(request.headers.get("content-type"))) return new Response(null, { status: 415 });
  const tekst = await leesBeperkt(request, MAX_CSP_BYTES);
  if (tekst === null) return new Response(null, { status: 413 });

  let json: unknown;
  try {
    json = JSON.parse(tekst);
  } catch {
    return LEEG();
  }
  const meldingen = leesCspRapport(json, new URL(request.url).host);
  if (meldingen.length === 0) return LEEG();

  if (!(await magDoor(request, "csp", MAX_PER_IP, 600))) return new Response(null, { status: 429 });
  if (!(await magDoorOpSleutel("csp:totaal", MAX_TOTAAL, 3600))) return new Response(null, { status: 429 });

  const browser = (request.headers.get("user-agent") ?? "").slice(0, 200) || null;
  for (const m of meldingen) {
    await registreerFout({
      bron: "csp",
      fout: cspBericht(m),
      pad: m.pagina,
      melden: false,
      details: {
        richtlijn: m.richtlijn,
        geblokkeerd: m.geblokkeerd,
        modus: m.modus,
        browser,
        ...(m.bronbestand ? { bronbestand: m.bronbestand } : {}),
      },
    });
  }
  return LEEG();
}
