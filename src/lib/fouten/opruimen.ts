import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { HARTSLAG_SOORT } from "./taken";
import { OPRUIM_REGELS, opruimGrens } from "./opruimregels";

export interface OpruimUitkomst {
  /** Open meldingen uit de openbare bronnen (browser, csp) die lang niet meer zijn gezien. */
  oudeMeldingen: number;
  /** Hartslagregels van geplande taken in het logboek. */
  hartslagen: number;
}

/**
 * Ruimt op wat anders blijft groeien en niet al door de nachtelijke opschoning wordt
 * opgeruimd (die doet: opgeloste fouten > 90 dagen, rate-limits > 1 dag, logboek > 2 jaar):
 * - open fouten uit browser en CSP die al 90 dagen niet meer zijn gezien (ruis van oude
 *   browsers/extensies; komt hij terug, dan is het gewoon weer een nieuwe rij);
 * - hartslagregels van geplande taken ouder dan 90 dagen (de status kijkt hooguit 35 dagen terug).
 * Het aantal komt in het logboek (actie "fouten.opgeruimd") als er iets weg is. Gooit bij
 * een databasefout.
 */
export async function ruimFoutlogOp(nu: Date = new Date()): Promise<OpruimUitkomst> {
  const supabase = adminClient();
  const meldingen = await supabase
    .from("fouten_log")
    .delete({ count: "exact" })
    .eq("opgelost", false)
    .in("bron", [...OPRUIM_REGELS.openbareBronnen])
    .lt("laatst_op", opruimGrens(nu, OPRUIM_REGELS.openMeldingDagen).toISOString());
  if (meldingen.error) throw new Error(`Foutlog opruimen: ${meldingen.error.message}`);
  const hartslag = await supabase
    .from("beheer_log")
    .delete({ count: "exact" })
    .eq("onderwerp_soort", HARTSLAG_SOORT)
    .like("actie", "cron.%")
    .lt("op", opruimGrens(nu, OPRUIM_REGELS.hartslagDagen).toISOString());
  if (hartslag.error) throw new Error(`Hartslag opruimen: ${hartslag.error.message}`);

  const uit = { oudeMeldingen: meldingen.count ?? 0, hartslagen: hartslag.count ?? 0 };
  if (uit.oudeMeldingen + uit.hartslagen > 0) {
    const { error } = await supabase.from("beheer_log").insert({
      gebruiker_id: null,
      email: null,
      actie: "fouten.opgeruimd",
      onderwerp_soort: "fouten",
      omschrijving: `Opgeruimd: ${uit.oudeMeldingen} oude browser-/CSP-melding(en), ${uit.hartslagen} hartslagregel(s)`,
      details: { oude_meldingen: uit.oudeMeldingen, hartslagen: uit.hartslagen },
    });
    if (error) console.error("Foutlog opruimen: logboek schrijven mislukt", error.message);
  }
  return uit;
}
