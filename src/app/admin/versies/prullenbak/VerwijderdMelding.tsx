import { UUID_PATROON } from "@/lib/nieuwsbrief/links";
import { lijstVersies } from "@/lib/versies/beheer";
import { OngedaanMelding } from "./Knoppen";

/**
 * Melding na het verwijderen van een pagina of bericht (`?verwijderd=1&terug=<id>`). Zoekt de nieuwste versie
 * op (de momentopname van vlak voor het verwijderen), zodat "Ongedaan maken" die meteen kan terugzetten.
 */
export async function VerwijderdMelding({ soort, terug }: { soort: "pagina" | "blog"; terug?: string }) {
  let versieId: string | null = null;
  if (terug && UUID_PATROON.test(terug)) {
    try {
      versieId = (await lijstVersies(soort, terug))[0]?.id ?? null;
    } catch {
      // Geen versie te vinden: dan alleen de verwijzing naar de prullenbak.
    }
  }
  return <OngedaanMelding versieId={versieId} wat={soort === "pagina" ? "pagina" : "bericht"} />;
}
