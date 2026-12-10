// Dagelijks foutenoverzicht: pure regels (groeperen en de tekst van de mail), zodat
// ze los te testen zijn. Het ophalen en versturen staat in ./dagmail.ts.

import { BRON_LABEL, type FoutBron } from "./regels";

/** De velden uit fouten_log die het overzicht nodig heeft. */
export interface OverzichtRij {
  id: string;
  bron: string;
  bericht: string;
  pad: string | null;
  aantal: number;
  eerst_op: string;
  laatst_op: string;
}

export interface FoutGroep {
  bericht: string;
  bronnen: string[];
  paden: string[];
  /** Ids van de rijen in de foutlog (de eerste is de meest recente). */
  ids: string[];
  /** Totaal aantal keer gezien (opgeteld over de rijen; dus ook van vóór het venster). */
  aantal: number;
  eerst_op: string;
  laatst_op: string;
  /** true als de fout voor het eerst binnen het venster is gezien. */
  nieuw: boolean;
}

/** Hoeveel groepen er hooguit in de mail staan (de rest staat in het beheer). */
export const MAX_GROEPEN_IN_MAIL = 25;
/** Venster als er nog nooit een overzicht is verstuurd: de afgelopen dag (één cron-interval). */
export const STANDAARD_VENSTER_MS = 24 * 60 * 60 * 1000;
/** Nooit verder terugkijken dan dit, ook als de laatste mail lang geleden is. */
export const MAX_VENSTER_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Vanaf wanneer we fouten meenemen: het einde van het vorige overzicht ("tot" in
 * het logboek), anders 24 uur terug; nooit verder dan 14 dagen en nooit in de toekomst.
 */
export function vensterStart(vorigeTot: string | null | undefined, nu: Date): Date {
  const ondergrens = nu.getTime() - MAX_VENSTER_MS;
  const vorige = vorigeTot ? new Date(vorigeTot).getTime() : NaN;
  const start = Number.isFinite(vorige) ? vorige : nu.getTime() - STANDAARD_VENSTER_MS;
  return new Date(Math.min(nu.getTime(), Math.max(ondergrens, start)));
}

/** Sleutel om op te groeperen: dezelfde melding (spaties genormaliseerd, hoofdletterongevoelig). */
function groepSleutel(bericht: string): string {
  return bericht.replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * Groepeert de fouten die sinds `sinds` (opnieuw) zijn gezien op melding. Rijen
 * met een laatst_op van vóór het venster vallen af. Sortering: nieuwe fouten
 * eerst, dan het meest voorkomend, dan het meest recent.
 */
export function groepeerFouten(rijen: readonly OverzichtRij[], sinds: Date): FoutGroep[] {
  const grens = sinds.getTime();
  const groepen = new Map<string, FoutGroep>();
  const recentste = [...rijen]
    .filter((r) => new Date(r.laatst_op).getTime() > grens)
    .sort((a, b) => b.laatst_op.localeCompare(a.laatst_op));
  for (const r of recentste) {
    const sleutel = groepSleutel(r.bericht);
    const g = groepen.get(sleutel);
    const nieuw = new Date(r.eerst_op).getTime() > grens;
    if (!g) {
      groepen.set(sleutel, {
        bericht: r.bericht.trim(),
        bronnen: [r.bron],
        paden: r.pad ? [r.pad] : [],
        ids: [r.id],
        aantal: r.aantal,
        eerst_op: r.eerst_op,
        laatst_op: r.laatst_op,
        nieuw,
      });
      continue;
    }
    if (!g.bronnen.includes(r.bron)) g.bronnen.push(r.bron);
    if (r.pad && !g.paden.includes(r.pad)) g.paden.push(r.pad);
    g.ids.push(r.id);
    g.aantal += r.aantal;
    if (r.eerst_op < g.eerst_op) g.eerst_op = r.eerst_op;
    if (r.laatst_op > g.laatst_op) g.laatst_op = r.laatst_op;
    // Pas "nieuw" als geen enkele rij van deze melding al van vóór het venster is.
    g.nieuw = g.nieuw && nieuw;
  }
  return [...groepen.values()].sort(
    (a, b) => Number(b.nieuw) - Number(a.nieuw) || b.aantal - a.aantal || b.laatst_op.localeCompare(a.laatst_op),
  );
}

function bronTekst(bronnen: readonly string[]): string {
  return bronnen.map((b) => BRON_LABEL[b as FoutBron] ?? b).join(", ");
}

/**
 * Onderwerp en platte tekst van de mail (voor stuurBeheerMail, die de tekst in de huisstijl zet).
 * `achterstallig`: regels over geplande taken die al te lang niet zijn gelukt (zie ./taken.ts);
 * die staan bovenaan, ook als er geen fouten zijn.
 */
export function maakOverzichtMail(
  groepen: readonly FoutGroep[],
  o: { sinds: Date; basisUrl: string; datumTijd: (iso: string) => string; achterstallig?: readonly string[] },
): { onderwerp: string; details: string } {
  const nieuw = groepen.filter((g) => g.nieuw).length;
  const taken = o.achterstallig ?? [];
  const delen: string[] = [];
  if (groepen.length > 0) {
    const soorten = `${groepen.length} ${groepen.length === 1 ? "soort fout" : "soorten fouten"}`;
    delen.push(soorten + (nieuw ? ` (${nieuw} nieuw)` : ""));
  }
  if (taken.length > 0) {
    delen.push(`${taken.length} geplande ${taken.length === 1 ? "taak" : "taken"} te lang niet gelukt`);
  }
  const onderwerp = `Foutenoverzicht: ${delen.join(", ") || "geen nieuwe fouten"}`;
  const regels: string[] = [];
  if (taken.length > 0) {
    regels.push("Geplande taken die al te lang niet zijn gelukt:", ...taken, "");
    regels.push(`Bekijk de status: ${o.basisUrl}/admin/status`, "");
  }
  if (groepen.length === 0) {
    regels.push(`Geen nieuwe open fouten sinds ${o.datumTijd(o.sinds.toISOString())}.`);
    return { onderwerp, details: regels.join("\n") };
  }
  regels.push(
    `Fouten die sinds ${o.datumTijd(o.sinds.toISOString())} zijn gezien en nog open staan, gebundeld per melding.`,
    "",
  );
  for (const [i, g] of groepen.slice(0, MAX_GROEPEN_IN_MAIL).entries()) {
    regels.push(`${i + 1}. ${g.nieuw ? "[NIEUW] " : ""}${g.bericht.slice(0, 300)}`);
    regels.push(`   ${g.aantal}× · ${bronTekst(g.bronnen)}${g.paden.length ? ` · ${g.paden.slice(0, 3).join(", ")}` : ""}`);
    regels.push(`   Eerst gezien ${o.datumTijd(g.eerst_op)} · laatst ${o.datumTijd(g.laatst_op)}`);
    regels.push(`   ${o.basisUrl}/admin/fouten/${g.ids[0]}`);
    regels.push("");
  }
  if (groepen.length > MAX_GROEPEN_IN_MAIL) {
    regels.push(`En nog ${groepen.length - MAX_GROEPEN_IN_MAIL} andere soort(en).`, "");
  }
  regels.push(`Alle open fouten: ${o.basisUrl}/admin/fouten`);
  return { onderwerp, details: regels.join("\n") };
}
