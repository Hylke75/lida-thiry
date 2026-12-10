import { NextResponse } from "next/server";
import { isGeldigeCron } from "@/lib/cron-auth";
import { foutTekst } from "@/lib/beheermelding";
import { registreerFout } from "@/lib/fouten/registreer";
import { stuurFoutenOverzicht } from "@/lib/fouten/dagmail";
import { metHartslag } from "@/lib/fouten/hartslag";
import { ruimFoutlogOp, type OpruimUitkomst } from "@/lib/fouten/opruimen";

export const runtime = "nodejs";
export const maxDuration = 60;

const PAD = "/api/onderhoud/foutenoverzicht";

// Dagelijks foutenoverzicht (Vercel-cron, vroeg in de ochtend): mailt de beheerder
// de open fouten die sinds het vorige overzicht zijn gezien, gebundeld per melding,
// met een link naar Beheer → Fouten, en de geplande taken die te lang niet zijn gelukt.
// Niets te melden: geen mail. Ruimt eerst oude browser-/CSP-meldingen en hartslagregels
// op (zie src/lib/fouten/opruimen.ts). Elke run komt als hartslag in het logboek.
// Beveiligd met CRON_SECRET (Vercel stuurt Authorization: Bearer ...).
export async function GET(request: Request) {
  const geheim = process.env.CRON_SECRET;
  if (!geheim) {
    return NextResponse.json({ fout: "CRON_SECRET niet ingesteld." }, { status: 503 });
  }
  if (!isGeldigeCron(request, geheim)) {
    return NextResponse.json({ fout: "Niet geautoriseerd." }, { status: 401 });
  }
  return metHartslag(PAD, voerUit);
}

async function voerUit(): Promise<Response> {
  // Opruimen staat los: een fout hier mag het overzicht niet tegenhouden.
  let opgeruimd: OpruimUitkomst | null = null;
  try {
    opgeruimd = await ruimFoutlogOp();
  } catch (e) {
    console.error("Foutlog opruimen mislukt", e);
    await registreerFout({ bron: "cron", fout: `Foutlog opruimen mislukt: ${foutTekst(e)}`, pad: PAD });
  }
  try {
    return NextResponse.json({ ok: true, ...(await stuurFoutenOverzicht()), opgeruimd });
  } catch (e) {
    console.error("Foutenoverzicht mislukt", e);
    await registreerFout({ bron: "cron", fout: `Foutenoverzicht mislukt: ${foutTekst(e)}`, pad: PAD });
    return NextResponse.json({ ok: false, fout: foutTekst(e), opgeruimd }, { status: 500 });
  }
}
