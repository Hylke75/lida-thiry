import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { verwijsOudPadDoor, type OudPadUitkomst } from "@/lib/doorverwijzingen/beheer";
import { vriendelijkeFout } from "@/components/admin/editor/foutmelding";
import { PAGINA_VELDEN, type Pagina } from "./beheer";
import { samengevoegdeInvoer, type GelezenPagina } from "./bijwerk-regels";
import { publiceerBestaandePagina, slaBestaandePaginaOp } from "./publiceren";

// Bestaande pagina's in één keer bijwerken (onderhoudsroute
// /api/onderhoud/paginas-bijwerken), bijv. na het overzetten van de oude website:
// tekst, hoofdpagina, menu, SEO, publiceren en doorverwijzingen van oude adressen.
// Opslaan en publiceren gaan via precies dezelfde weg als de knoppen in het
// beheer (lib/paginas/publiceren.ts); doorverwijzingen via verwijsOudPadDoor.

export interface PaginaBijwerkRapport {
  slug: string | null;
  status: "bijgewerkt" | "gepubliceerd" | "ongewijzigd" | "fout";
  /** De status van de pagina na afloop ("concept" of "gepubliceerd"), of null bij een fout. */
  paginaStatus: Pagina["status"] | null;
  hoofdpagina: string | null;
  meldingen: string[];
  fouten: string[];
  doorverwijzingen: OudPadUitkomst[];
}

const leeg = (slug: string | null): PaginaBijwerkRapport => ({
  slug,
  status: "fout",
  paginaStatus: null,
  hoofdpagina: null,
  meldingen: [],
  fouten: [],
  doorverwijzingen: [],
});

/**
 * Werkt de pagina's één voor één bij (in de volgorde van het verzoek, zodat een
 * hoofdpagina die eerder in de lijst wordt aangepast al klopt). Na `stopNa`
 * (tijdstip in ms) begint er geen nieuwe pagina meer; die krijgen een foutregel.
 */
export async function werkPaginasBij(paginas: readonly GelezenPagina[], stopNa: number): Promise<PaginaBijwerkRapport[]> {
  const uit: PaginaBijwerkRapport[] = [];
  for (const p of paginas) {
    if (!p.ok) {
      uit.push({ ...leeg(p.slug), fouten: p.fouten });
      continue;
    }
    if (Date.now() > stopNa) {
      uit.push({ ...leeg(p.waarde.slug), fouten: ["Niet meer aan toegekomen (tijdslimiet). Stuur deze pagina opnieuw."] });
      continue;
    }
    try {
      uit.push(await werkPaginaBij(p.waarde));
    } catch (e) {
      uit.push({ ...leeg(p.waarde.slug), fouten: [vriendelijkeFout("Bijwerken", e)] });
    }
  }
  return uit;
}

async function werkPaginaBij(w: Extract<GelezenPagina, { ok: true }>["waarde"]): Promise<PaginaBijwerkRapport> {
  const r = leeg(w.slug);
  const db = adminClient();
  const { data: rij, error } = await db.from("paginas").select(PAGINA_VELDEN).eq("slug", w.slug).maybeSingle();
  if (error) return { ...r, fouten: [vriendelijkeFout("Pagina lezen", error)] };
  if (!rij) return { ...r, fouten: [`Er is geen pagina met het webadres /${w.slug}.`] };
  let pagina = rij as Pagina;

  // De hoofdpagina op slug opzoeken.
  let hoofdpaginaId: string | null | undefined;
  if (w.hoofdpagina !== undefined) {
    if (w.hoofdpagina === null) hoofdpaginaId = null;
    else {
      const { data: ouder, error: fout } = await db.from("paginas").select("id").eq("slug", w.hoofdpagina).maybeSingle();
      if (fout) return { ...r, fouten: [vriendelijkeFout("Hoofdpagina opzoeken", fout)] };
      if (!ouder) return { ...r, fouten: [`De hoofdpagina /${w.hoofdpagina} bestaat niet.`] };
      hoofdpaginaId = ouder.id as string;
    }
  }

  const wijzigt = Object.keys(w.velden).length > 0 || hoofdpaginaId !== undefined;
  if (w.publiceren || wijzigt) {
    const ruw = samengevoegdeInvoer(pagina, w.velden, hoofdpaginaId);
    const uitkomst = w.publiceren ? await publiceerBestaandePagina(pagina, ruw, null) : await slaBestaandePaginaOp(pagina, ruw, null);
    if (!uitkomst.ok) return { ...r, paginaStatus: pagina.status, fouten: uitkomst.fouten };
    pagina = uitkomst.pagina;
    r.meldingen.push(uitkomst.melding);
    r.status = w.publiceren ? "gepubliceerd" : "bijgewerkt";
  } else {
    r.status = "ongewijzigd";
  }
  r.paginaStatus = pagina.status;
  r.hoofdpagina = w.hoofdpagina !== undefined ? w.hoofdpagina : await slugVan(pagina.hoofdpagina_id);

  // Oude adressen: alleen naar een pagina die online staat (anders komen bezoekers op een 404).
  if (w.oude_paden.length) {
    if (pagina.status !== "gepubliceerd") {
      r.meldingen.push("Geen doorverwijzingen gemaakt: de pagina is een concept. Stuur publiceren: true mee, of maak ze na het publiceren.");
    } else {
      for (const pad of w.oude_paden) r.doorverwijzingen.push(await verwijsOudPadDoor(pad, `/${pagina.slug}`));
      const conflicten = r.doorverwijzingen.filter((d) => d.status === "conflict" || d.status === "fout").length;
      if (conflicten) r.meldingen.push(`${conflicten} oud adres${conflicten === 1 ? "" : "sen"} niet doorverwezen (zie doorverwijzingen).`);
    }
  }
  return r;
}

async function slugVan(id: string | null): Promise<string | null> {
  if (!id) return null;
  const { data } = await adminClient().from("paginas").select("slug").eq("id", id).maybeSingle();
  return (data?.slug as string | undefined) ?? null;
}
