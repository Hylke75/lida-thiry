// Begrijpelijke foutmeldingen voor het beheer, in plaats van de technische (Engelse) tekst van de database.
// De technische fout gaat naar de serverlog, zodat een ontwikkelaar hem wel kan terugvinden.

import { vriendelijkeFout } from "./editor/foutmelding";

/**
 * Zet een databasefout om in een korte Nederlandse melding met wat je kunt doen (zelfde teksten als elders in
 * het beheer). `wat` is de handeling met een hoofdletter, bijvoorbeeld "Opslaan", "Verwijderen" of "Laden".
 */
export function databaseFoutTekst(wat: string, error?: { message?: string; code?: string } | null): string {
  return vriendelijkeFout(wat, error);
}

/**
 * Tekst voor een fout die uit een hulpfunctie komt (bijv. een mail versturen). Is het al een nette Nederlandse
 * zin (zoals "Deze review is al ingevuld."), dan blijft die staan; technische tekst wordt vervangen door
 * `standaard`, en gaat naar de serverlog.
 */
export function leesbareFoutTekst(e: unknown, standaard: string): string {
  const bericht = (e instanceof Error ? e.message : typeof e === "string" ? e : "").trim();
  const technisch =
    !bericht || /^Resend|RESEND_|mislukt: |fetch failed|ECONN|ENOTFOUND|timeout|[{}<>]/i.test(bericht) || !/[.!?]$/.test(bericht);
  if (technisch) {
    console.error(standaard, e);
    return standaard;
  }
  return bericht;
}
