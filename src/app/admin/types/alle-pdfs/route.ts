import { vereisBeheerder } from "@/lib/admin-auth";
import { adminClient } from "@/lib/supabase/admin";
import { sorteerSleutel } from "@/lib/beeldbank";
import { datumLang, vandaagAmsterdam } from "@/lib/datum";
import { genereerVoorbeeldPdf, VOORBEELD_KLANTNAAM } from "@/lib/pdf/genereer";
import {
  leesMijTekst,
  nietGeluktTekst,
  PROEFDRUK_STOP_NA_SECONDEN,
  proefdrukBestandsnaam,
  proefdrukPad,
} from "@/lib/pdf/proefdruk";
import { zipStroom, type ZipBestand } from "@/lib/pdf/zip";

export const runtime = "nodejs";
export const maxDuration = 300;

// "Alle hand-outs bekijken": een zipbestand met een voorbeeld-PDF (met verzonnen klantnaam) van elke
// hand-out, om alles in één keer na te lezen. Met ?letter=A alleen de hand-outs van dat figuur. De PDF's
// worden één voor één gemaakt en meteen doorgestuurd, zodat er nooit meer dan één tegelijk in het
// geheugen staat. Na PROEFDRUK_STOP_NA_SECONDEN beginnen we niet meer aan een nieuwe; welke ontbreken,
// staat dan in NIET GELUKT.txt.
export async function GET(request: Request) {
  await vereisBeheerder("advies");
  const letter = (new URL(request.url).searchParams.get("letter") ?? "").trim();
  let query = adminClient().from("adviestypes").select("sleutel, letter");
  if (letter) query = query.eq("letter", letter);
  const { data, error } = await query;
  if (error) {
    console.error("[alle hand-outs] types lezen", error);
    return tekst("De hand-outs konden niet worden opgehaald. Probeer het later nog een keer.", 500);
  }
  const types = ((data ?? []) as { sleutel: string; letter: string }[]).sort(
    (a, b) => a.letter.localeCompare(b.letter) || sorteerSleutel(a.sleutel) - sorteerSleutel(b.sleutel),
  );
  if (types.length === 0) return tekst("Er zijn geen hand-outs om te bekijken.", 404);

  const nu = new Date();
  const start = Date.now();
  const tekstBestand = (naam: string, inhoud: string): ZipBestand => ({ naam, data: new TextEncoder().encode(inhoud) });

  async function* bestanden(): AsyncGenerator<ZipBestand> {
    // Eerst de uitleg: zo begint de download meteen.
    yield tekstBestand(
      "LEES MIJ.txt",
      leesMijTekst({ aantal: types.length, letter, klantnaam: VOORBEELD_KLANTNAAM, datum: datumLang(nu) }),
    );
    const mislukt: string[] = [];
    const geenTijd: string[] = [];
    for (const t of types) {
      if (Date.now() - start > PROEFDRUK_STOP_NA_SECONDEN * 1000) {
        geenTijd.push(t.sleutel);
        continue;
      }
      try {
        const pdf = await genereerVoorbeeldPdf(t.sleutel, VOORBEELD_KLANTNAAM);
        if (pdf) yield { naam: proefdrukPad(t.letter, t.sleutel), data: new Uint8Array(pdf) };
        else mislukt.push(t.sleutel);
      } catch (e) {
        console.error(`[alle hand-outs] PDF van ${t.sleutel} mislukt`, e);
        mislukt.push(t.sleutel);
      }
    }
    const niet = nietGeluktTekst({ mislukt, geenTijd });
    if (niet) yield tekstBestand("NIET GELUKT.txt", niet);
  }

  return new Response(zipStroom(bestanden(), nu), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${proefdrukBestandsnaam(letter, vandaagAmsterdam(nu))}"`,
      "Cache-Control": "no-store",
      // Niet bufferen door een proxy: de browser moet de download meteen zien beginnen.
      "X-Accel-Buffering": "no",
    },
  });
}

function tekst(melding: string, status: number) {
  return new Response(melding, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
