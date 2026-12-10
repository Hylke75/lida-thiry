// Regels voor het beheer van beheerders en wachtwoorden. Puur (testbaar).

export const MIN_WACHTWOORD = 10;
const MAX_WACHTWOORD = 72; // bcrypt (Supabase) gebruikt niet meer dan 72 bytes.

/** Genormaliseerd e-mailadres (kleine letters, zonder spaties), of null als het ongeldig is. */
export { normaliseerEmail } from "@/lib/email";

/** Waarom een beheerder niet verwijderd mag worden, of null als het mag. */
export function verwijderBezwaar(opts: {
  mijnId: string;
  doelId: string;
  aantalBeheerders: number;
  /** De te verwijderen beheerder is eigenaar. */
  doelIsEigenaar?: boolean;
  aantalEigenaren?: number;
}): string | null {
  if (opts.doelId === opts.mijnId) return "Je kunt jezelf niet verwijderen. Laat dat een andere beheerder doen.";
  if (opts.aantalBeheerders <= 1) return "Dit is de laatste beheerder; die kan niet verwijderd worden.";
  if (opts.doelIsEigenaar && (opts.aantalEigenaren ?? 0) <= 1) {
    return "Dit is de laatste eigenaar; maak eerst iemand anders eigenaar.";
  }
  return null;
}

/** Foutmelding bij een nieuw wachtwoord (twee keer ingevuld), of null als het goed is. */
export function wachtwoordBezwaar(wachtwoord: unknown, herhaling: unknown): string | null {
  if (typeof wachtwoord !== "string" || wachtwoord.length === 0) return "Vul een nieuw wachtwoord in.";
  if (wachtwoord.length < MIN_WACHTWOORD) return `Kies een wachtwoord van minstens ${MIN_WACHTWOORD} tekens.`;
  if (new TextEncoder().encode(wachtwoord).length > MAX_WACHTWOORD) return `Kies een wachtwoord van hoogstens ${MAX_WACHTWOORD} tekens.`;
  if (wachtwoord.trim() !== wachtwoord) return "Begin of eindig het wachtwoord niet met een spatie.";
  if (wachtwoord !== herhaling) return "De twee wachtwoorden zijn niet gelijk.";
  return null;
}

/**
 * Alleen een pad binnen de site (geen //andere-site.nl), anders de standaard.
 * Ook geen backslashes, spaties of stuurtekens: de URL-parser van browsers (en
 * new URL) haalt tabs en regeleinden weg, zodat "/<tab>/andere-site.nl" anders
 * als "//andere-site.nl" (een ander domein) wordt gelezen.
 */
export function veiligVervolg(pad: unknown, standaard = "/admin"): string {
  if (typeof pad !== "string" || !pad.startsWith("/") || pad.startsWith("//") || /[\\\s\p{Cc}]/u.test(pad)) {
    return standaard;
  }
  return pad;
}
