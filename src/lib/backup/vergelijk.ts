// Controle van een back-up tegen de live database: puur (geen server-API's), zodat
// de regels los te testen zijn. Het maken en inlezen staat in ./verifieer.ts.
//
// Een back-up is in orde als hij leesbaar is (controleerBackup), recent is, elke
// tabel uit BACKUP_TABELLEN bevat en per tabel ongeveer evenveel rijen heeft als de
// database nu. Kleine verschillen zijn normaal: tussen het maken en het tellen kan
// er een bestelling of foutmelding bijkomen.

import type { BackupControle } from "./formaat";
import { BACKUP_TABELLEN } from "./tabellen";

export interface Vergelijking {
  fouten: string[];
  waarschuwingen: string[];
}

/** Toegestaan verschil in rijen tussen back-up en database: 5 rijen of 2%, wat groter is. */
export function toegestaanVerschil(live: number): number {
  return Math.max(5, Math.ceil(live * 0.02));
}

/** Tijd die een back-up mag afwijken naar de toekomst (klokverschil). */
const KLOK_MARGE_MS = 5 * 60 * 1000;

/**
 * Vergelijkt een gecontroleerde back-up met de aantallen in de live database.
 * - fouten: onleesbaar, te oud, een tabel ontbreekt of kon niet gelezen worden,
 *   0 rijen terwijl de database er heeft, of duidelijk minder rijen dan nu;
 * - waarschuwingen: een tabel die live niet te tellen is, of meer rijen in de
 *   back-up dan nu (er is sindsdien iets verwijderd), plus die van controleerBackup.
 */
export function vergelijkMetLive(
  controle: BackupControle,
  live: Readonly<Record<string, number | null>>,
  o: { nu: Date; maxLeeftijdMs: number },
): Vergelijking {
  if (!controle.ok) return { fouten: [...controle.fouten], waarschuwingen: [] };
  const fouten: string[] = [];
  const waarschuwingen = [...controle.waarschuwingen.filter((w) => !/kon bij het maken niet worden gelezen/.test(w))];

  const gemaakt = new Date(controle.gemaakt_op).getTime();
  if (!Number.isFinite(gemaakt)) fouten.push("De back-up heeft geen geldig tijdstip.");
  else if (o.nu.getTime() - gemaakt > o.maxLeeftijdMs) {
    fouten.push(`De back-up is te oud (gemaakt op ${controle.gemaakt_op}).`);
  } else if (gemaakt - o.nu.getTime() > KLOK_MARGE_MS) {
    fouten.push(`De back-up is gemaakt in de toekomst (${controle.gemaakt_op}).`);
  }

  const perNaam = new Map(controle.tabellen.map((t) => [t.naam, t]));
  for (const { naam } of BACKUP_TABELLEN) {
    const t = perNaam.get(naam);
    if (!t) {
      fouten.push(`Tabel ${naam} ontbreekt in de back-up.`);
      continue;
    }
    if (t.leesfout) fouten.push(`Tabel ${naam} kon bij het maken niet worden gelezen: ${t.leesfout}`);
    const n = live[naam];
    if (n === null || n === undefined) {
      waarschuwingen.push(`Tabel ${naam}: het aantal rijen in de database is niet te tellen.`);
      continue;
    }
    const marge = toegestaanVerschil(n);
    if (t.inBestand === 0 && n > 0) {
      fouten.push(`Tabel ${naam} is leeg in de back-up, maar heeft ${n} rij(en) in de database.`);
    } else if (n - t.inBestand > marge) {
      fouten.push(`Tabel ${naam}: ${t.inBestand} rij(en) in de back-up, maar ${n} in de database.`);
    } else if (t.inBestand - n > marge) {
      waarschuwingen.push(`Tabel ${naam}: ${t.inBestand} rij(en) in de back-up, maar nu ${n} in de database.`);
    }
  }
  return { fouten, waarschuwingen };
}

/**
 * Waarschuwing als de laatste eigen download (Beheer → Back-up) te lang geleden
 * is of nooit is gedaan; null als het recent genoeg is.
 */
export function downloadWaarschuwing(laatste: string | null, nu: Date, maxDagen: number): string | null {
  if (!laatste) return `Er is nog nooit een eigen back-up gedownload (Beheer → Back-up).`;
  const t = new Date(laatste).getTime();
  if (!Number.isFinite(t)) return null;
  const dagen = Math.floor((nu.getTime() - t) / (24 * 60 * 60 * 1000));
  return dagen > maxDagen
    ? `De laatste eigen back-up-download is meer dan ${maxDagen} dagen oud (Beheer → Back-up).`
    : null;
}
