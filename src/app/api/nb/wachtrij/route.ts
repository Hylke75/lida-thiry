import { NextResponse } from "next/server";
import { verwerkWachtrij } from "@/lib/nieuwsbrief/verzenden";
import { isGeldigeCron } from "@/lib/cron-auth";
import { isGeldigOnderhoudToken } from "@/lib/onderhoud-token";
import { registreerFout } from "@/lib/fouten/registreer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Tussentijdse verzendronde voor de nieuwsbrief, elke 10 minuten aangeroepen door
// de database (pg_cron, zie migratie nieuwsbrief_mailchimp) met een
// onderhoudssleutel voor doel "nb-wachtrij", of met CRON_SECRET. Zo gaan
// ingeplande campagnes op tijd de deur uit en wordt een A/B-winnaar op tijd
// gekozen, zoals bij Mailchimp, in plaats van één keer per dag. Geen hartslag in
// het logboek: dat doet de dagelijkse ronde (/api/nb/verwerk).
async function voerUit(request: Request): Promise<Response> {
  const mag = isGeldigeCron(request) || (await isGeldigOnderhoudToken(request, "nb-wachtrij"));
  if (!mag) return NextResponse.json({ fout: "Niet geautoriseerd." }, { status: 401 });
  try {
    const uit = await verwerkWachtrij({ max: 500 });
    return NextResponse.json({ ok: true, ...uit });
  } catch (e) {
    console.error("Nieuwsbrief: tussentijdse ronde mislukt", e);
    await registreerFout({ bron: "cron", fout: e, pad: "/api/nb/wachtrij" });
    return NextResponse.json({ fout: "Verwerken mislukt." }, { status: 500 });
  }
}

export const POST = voerUit;
export const GET = voerUit;
