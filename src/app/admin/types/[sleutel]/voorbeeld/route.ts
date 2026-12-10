import { vereisBeheerder } from "@/lib/admin-auth";
import { genereerVoorbeeldPdf, VOORBEELD_KLANTNAAM } from "@/lib/pdf/genereer";

export const runtime = "nodejs";
export const maxDuration = 60;

// Voorbeeld-PDF van een adviestype (met voorbeeldmaten), direct in de browser. Met ?klant=1
// ("Bekijk als klant") staat er een verzonnen klantnaam in, zodat de aanhef eruitziet als bij een klant.
export async function GET(request: Request, { params }: { params: Promise<{ sleutel: string }> }) {
  await vereisBeheerder("advies");
  const { sleutel } = await params;
  const zoek = new URL(request.url).searchParams;
  const pdf = await genereerVoorbeeldPdf(sleutel, zoek.has("klant") ? VOORBEELD_KLANTNAAM : undefined);
  if (!pdf) {
    return new Response("Dit adviestype bestaat niet.", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="voorbeeld-${sleutel.replace(/[^A-Za-z0-9]/g, "")}.pdf"`,
      // Met een versie (?v=…, vanuit de editor) mag de browser hem even bewaren: zo
      // springt het voorbeeld snel naar een ander onderwerp. Een nieuwe versie na
      // opslaan heeft een andere URL. Zonder versie altijd vers.
      "Cache-Control": zoek.has("v") ? "private, max-age=600" : "no-store",
    },
  });
}
