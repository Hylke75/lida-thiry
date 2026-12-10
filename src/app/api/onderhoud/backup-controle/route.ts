import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { isGeldigeCron } from "@/lib/cron-auth";
import { foutTekst } from "@/lib/beheermelding";
import { registreerFout } from "@/lib/fouten/registreer";
import { metHartslag } from "@/lib/fouten/hartslag";
import { leesbareGrootte } from "@/lib/backup/formaat";
import { verifieerBackup } from "@/lib/backup/verifieer";

export const runtime = "nodejs";
export const maxDuration = 300;

const PAD = "/api/onderhoud/backup-controle";

// Maandelijkse controle van de back-up (Vercel-cron): maakt een volledige back-up
// in het geheugen (dezelfde code als de download in het beheer), leest hem terug en
// vergelijkt hem met de live database. Er wordt niets opgeslagen en niets
// teruggezet. De uitkomst komt in het logboek (Beheer → Logboek, actie
// "backup.controle"); problemen komen in de foutlog (Beheer → Fouten) en daarmee in
// de foutmail en het dagelijkse foutenoverzicht. Ook een te oude eigen download
// (Beheer → Back-up) wordt gemeld. Elke run komt als hartslag in het logboek (zie
// Beheer → Status). Beveiligd met CRON_SECRET.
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
  const supabase = adminClient();
  let uitkomst;
  try {
    uitkomst = await verifieerBackup(supabase);
  } catch (e) {
    console.error("Back-upcontrole mislukt", e);
    await registreerFout({ bron: "cron", fout: `Back-upcontrole mislukt: ${foutTekst(e)}`, pad: PAD });
    return NextResponse.json({ ok: false, fout: foutTekst(e) }, { status: 500 });
  }

  // Vaste meldingen (zonder getallen), zodat herhalingen op één rij in de foutlog komen;
  // de details staan bij de fout.
  if (!uitkomst.ok) {
    await registreerFout({
      bron: "cron",
      fout: "Back-upcontrole: de back-up is niet volledig of niet leesbaar",
      pad: PAD,
      details: { fouten: uitkomst.fouten.slice(0, 20), waarschuwingen: uitkomst.waarschuwingen.slice(0, 20) },
    });
  }
  if (uitkomst.download) {
    await registreerFout({
      bron: "cron",
      fout: `Back-upcontrole: ${uitkomst.download}`,
      pad: PAD,
      details: { laatste_download: uitkomst.laatsteDownload },
    });
  }

  const omschrijving = uitkomst.ok
    ? `Back-upcontrole geslaagd: ${uitkomst.tabellen} tabellen, ${uitkomst.rijen} rijen, ${leesbareGrootte(uitkomst.bytes)}`
    : `Back-upcontrole mislukt: ${uitkomst.fouten.length} probleem/problemen (zie Fouten)`;
  const { error } = await supabase.from("beheer_log").insert({
    gebruiker_id: null,
    email: null,
    actie: "backup.controle",
    onderwerp_soort: "backup",
    omschrijving,
    details: {
      ok: uitkomst.ok,
      fouten: uitkomst.fouten.slice(0, 20),
      waarschuwingen: uitkomst.waarschuwingen.slice(0, 20),
      download: uitkomst.download,
      laatste_download: uitkomst.laatsteDownload,
      bytes: uitkomst.bytes,
      rijen: uitkomst.rijen,
      duur_ms: uitkomst.duurMs,
    },
  });
  if (error) console.error("Back-upcontrole: logboek schrijven mislukt", error.message);

  return NextResponse.json(uitkomst, { status: uitkomst.ok ? 200 : 500 });
}
