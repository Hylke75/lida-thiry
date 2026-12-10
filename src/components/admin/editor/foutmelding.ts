// Vriendelijke foutmeldingen voor het beheer.
//
// Fouten van de database of de opslag zijn technisch en meestal Engels ("duplicate key value…", "fetch failed").
// Die tonen we niet aan de beheerder: zij krijgt een korte Nederlandse zin met wat ze kan doen. De technische
// fout gaat naar de console (en zo naar de serverlogs), zodat we hem later nog kunnen terugvinden.
//
// Gewone module zonder "use client"/"use server": bruikbaar in serveracties én in de browser.

/** Alles wat we van een fout willen weten; Supabase-fouten hebben `message` en soms `code`. */
type Fout = { message?: string; code?: string; statusCode?: string | number } | Error | null | undefined | unknown;

/** Leest de technische tekst en code uit een fout, zonder te gooien. */
function ontleed(fout: Fout): { tekst: string; code: string } {
  if (!fout || typeof fout !== "object") return { tekst: typeof fout === "string" ? fout : "", code: "" };
  const f = fout as { message?: unknown; code?: unknown; statusCode?: unknown };
  return { tekst: String(f.message ?? ""), code: String(f.code ?? f.statusCode ?? "") };
}

/**
 * Maakt van een technische fout een korte, begrijpelijke melding.
 * `wat` is de handeling met hoofdletter, bijv. "Opslaan" of "Uploaden".
 *
 * Voorbeeld: `vriendelijkeFout("Opslaan", error)` → "Opslaan is niet gelukt. Probeer het nog een keer. …"
 */
export function vriendelijkeFout(wat: string, fout: Fout): string {
  const { tekst, code } = ontleed(fout);
  console.error(`[beheer] ${wat} mislukt:`, fout);
  const t = tekst.toLowerCase();

  if (code === "23505" || t.includes("duplicate") || t.includes("already exists")) {
    return `${wat} is niet gelukt: dit bestaat al. Kies een andere naam of code.`;
  }
  if (code === "23503" || t.includes("foreign key")) {
    return `${wat} is niet gelukt: dit wordt nog ergens anders gebruikt. Haal het daar eerst weg.`;
  }
  if (code === "413" || t.includes("too large") || t.includes("maximum allowed size")) {
    return `${wat} is niet gelukt: het bestand is te groot. Kies een kleiner bestand.`;
  }
  if (t.includes("mime") || t.includes("invalid_mime_type")) {
    return `${wat} is niet gelukt: dit soort bestand kan niet. Kies een foto (JPG, PNG of WebP).`;
  }
  if (t.includes("fetch failed") || t.includes("failed to fetch") || t.includes("network") || t.includes("timeout")) {
    return `${wat} is niet gelukt: er was geen verbinding. Controleer je internet en probeer het nog een keer.`;
  }
  return `${wat} is niet gelukt. Probeer het nog een keer. Lukt het weer niet? Vernieuw de pagina en probeer het opnieuw.`;
}

/** Melding voor een pagina die haar gegevens niet kon laden. */
export function laadFoutTekst(wat: string, fout: Fout): string {
  console.error(`[beheer] ${wat} laden mislukt:`, fout);
  return `${wat} konden niet worden geladen. Vernieuw de pagina. Blijft dit gebeuren? Probeer het later nog een keer.`;
}
