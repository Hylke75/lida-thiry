import "server-only";
import { logActie } from "@/lib/beheer-log";
import { adminClient } from "@/lib/supabase/admin";
import { bewaarVersie } from "@/lib/versies/beheer";
import { omschrijvingVoor, paginaSnapshot } from "@/lib/versies/regels";
import { metWaarschuwing } from "@/lib/doorverwijzingen/beheer";
import { vriendelijkeFout } from "@/components/admin/editor/foutmelding";
import { PAGINA_VELDEN, publicatieProblemen, valideerPagina, type Pagina, type PaginaInvoer } from "./beheer";
import { hoofdpaginaFout } from "./boom";
import { doorverwijzingenNaOpslaan, isDubbel, SLUG_BEZET, vernieuwPaginas } from "./editor";

// Opslaan en publiceren van een bestaande pagina, gedeeld door de knoppen Opslaan
// en Publiceren in het beheer, het overnemen van pagina's van de oude website en
// de onderhoudsroute /api/onderhoud/paginas-bijwerken (die twee zonder ingelogde
// beheerder). Zo gaan validatie, de controle op de hoofdpagina,
// versiegeschiedenis, doorverwijzingen, logboek, sitemap en het verversen van de
// site altijd op dezelfde manier.

export type PubliceerUitkomst = { ok: true; pagina: Pagina; melding: string } | { ok: false; fouten: string[] };

type Gebruiker = { id: string; email?: string | null } | null;

/**
 * Controleert de gekozen hoofdpagina tegen alle pagina's (geen kringloop, bestaat).
 * Geen hoofdpagina of ongewijzigd veld: niets te controleren.
 */
async function hoofdpaginaProbleem(id: string, waarde: PaginaInvoer): Promise<string | null> {
  if (!waarde.hoofdpagina_id) return null;
  const { data, error } = await adminClient().from("paginas").select("id, titel, hoofdpagina_id").limit(2000);
  if (error) return vriendelijkeFout("De hoofdpagina controleren", error);
  return hoofdpaginaFout(id, waarde.hoofdpagina_id, (data ?? []) as { id: string; titel: string; hoofdpagina_id: string | null }[]);
}

/** Bewaart de inhoud zoals die nu is opgeslagen in de geschiedenis (vóór het overschrijven). */
function bewaarHuidig(huidig: Pagina, gebruiker: Gebruiker) {
  const inhoud = paginaSnapshot(huidig);
  return bewaarVersie({ soort: "pagina", ref: huidig.id, inhoud, omschrijving: omschrijvingVoor(inhoud), door: gebruiker?.email ?? null });
}

/**
 * Slaat `ruw` op voor de bestaande pagina `huidig` (de status blijft gelijk). Een
 * gepubliceerde pagina moet daarbij publiceerbaar blijven. `gebruiker` is de
 * beheerder (voor de versiegeschiedenis), of null bij een onderhoudstaak.
 */
export async function slaBestaandePaginaOp(huidig: Pagina, ruw: unknown, gebruiker: Gebruiker): Promise<PubliceerUitkomst> {
  const v = valideerPagina(ruw);
  if (!v.ok) return { ok: false, fouten: v.fouten };
  if (huidig.status === "gepubliceerd") {
    const problemen = publicatieProblemen(v.waarde);
    if (problemen.length) {
      return {
        ok: false,
        fouten: ["Deze pagina staat online, dus hij moet compleet blijven. Los dit eerst op, of zet de pagina terug naar concept:", ...problemen],
      };
    }
  }
  const hoofd = await hoofdpaginaProbleem(huidig.id, v.waarde);
  if (hoofd) return { ok: false, fouten: [hoofd] };
  await bewaarHuidig(huidig, gebruiker);
  const { data, error } = await adminClient().from("paginas").update(v.waarde).eq("id", huidig.id).select(PAGINA_VELDEN).single();
  if (isDubbel(error)) return { ok: false, fouten: [SLUG_BEZET] };
  if (error || !data) return { ok: false, fouten: [vriendelijkeFout("Opslaan", error)] };
  const waarschuwing = await doorverwijzingenNaOpslaan(huidig, data as Pagina);
  vernieuwPaginas(huidig.slug, v.waarde.slug);
  return { ok: true, pagina: data as Pagina, melding: metWaarschuwing("Opgeslagen.", waarschuwing) };
}

/**
 * Slaat `ruw` op voor de bestaande pagina `huidig` en zet hem online. `gebruiker`
 * is de beheerder (voor versie en logboek), of null bij een onderhoudstaak.
 */
export async function publiceerBestaandePagina(
  huidig: Pagina,
  ruw: unknown,
  gebruiker: Gebruiker,
): Promise<PubliceerUitkomst> {
  const v = valideerPagina(ruw);
  if (!v.ok) return { ok: false, fouten: v.fouten };
  const problemen = publicatieProblemen(v.waarde);
  if (problemen.length) return { ok: false, fouten: ["De pagina is nog niet klaar om te publiceren:", ...problemen] };
  const hoofd = await hoofdpaginaProbleem(huidig.id, v.waarde);
  if (hoofd) return { ok: false, fouten: [hoofd] };
  await bewaarHuidig(huidig, gebruiker);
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
