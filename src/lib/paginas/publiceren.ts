import "server-only";
import { logActie } from "@/lib/beheer-log";
import { adminClient } from "@/lib/supabase/admin";
import { bewaarVersie } from "@/lib/versies/beheer";
import { omschrijvingVoor, paginaSnapshot } from "@/lib/versies/regels";
import { metWaarschuwing } from "@/lib/doorverwijzingen/beheer";
import { vriendelijkeFout } from "@/components/admin/editor/foutmelding";
import { PAGINA_VELDEN, publicatieProblemen, valideerPagina, type Pagina } from "./beheer";
import { doorverwijzingenNaOpslaan, isDubbel, SLUG_BEZET, vernieuwPaginas } from "./editor";

// Het publiceren van een pagina, gedeeld door de knop Publiceren in het beheer
// en het overnemen van pagina's van de oude website (ook via de onderhoudsroute,
// zonder ingelogde beheerder). Zo gaan versiegeschiedenis, doorverwijzingen,
// logboek, sitemap en het verversen van de site altijd op dezelfde manier.

export type PubliceerUitkomst = { ok: true; pagina: Pagina; melding: string } | { ok: false; fouten: string[] };

/**
 * Slaat `ruw` op voor de bestaande pagina `huidig` en zet hem online. `gebruiker`
 * is de beheerder (voor versie en logboek), of null bij een onderhoudstaak.
 */
export async function publiceerBestaandePagina(
  huidig: Pagina,
  ruw: unknown,
  gebruiker: { id: string; email?: string | null } | null,
): Promise<PubliceerUitkomst> {
  const v = valideerPagina(ruw);
  if (!v.ok) return { ok: false, fouten: v.fouten };
  const problemen = publicatieProblemen(v.waarde);
  if (problemen.length) return { ok: false, fouten: ["De pagina is nog niet klaar om te publiceren:", ...problemen] };
  const inhoud = paginaSnapshot(huidig);
  await bewaarVersie({ soort: "pagina", ref: huidig.id, inhoud, omschrijving: omschrijvingVoor(inhoud), door: gebruiker?.email ?? null });
  const { data, error } = await adminClient()
    .from("paginas")
    .update({ ...v.waarde, status: "gepubliceerd" })
    .eq("id", huidig.id)
    .select(PAGINA_VELDEN)
    .single();
  if (isDubbel(error)) return { ok: false, fouten: [SLUG_BEZET] };
  if (error || !data) return { ok: false, fouten: [vriendelijkeFout("Publiceren", error)] };
  const waarschuwing = await doorverwijzingenNaOpslaan(huidig, data as Pagina);
  await logActie({
    actie: "pagina.publiceren",
    onderwerpSoort: "pagina",
    onderwerpId: huidig.id,
    omschrijving: `Pagina ‘${v.waarde.titel}’ gepubliceerd (/${v.waarde.slug})`,
    details: { slug: v.waarde.slug, was: huidig.status },
    gebruiker,
  });
  vernieuwPaginas(huidig.slug, v.waarde.slug);
  return { ok: true, pagina: data as Pagina, melding: metWaarschuwing("Gepubliceerd! De pagina staat nu online.", waarschuwing) };
}
