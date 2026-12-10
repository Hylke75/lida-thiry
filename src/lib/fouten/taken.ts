// Geplande taken (Vercel-crons uit vercel.json) en hun "hartslag": pure regels om
// te beoordelen of een taak op tijd is geslaagd, voor de statuspagina en het
// dagelijkse foutenoverzicht. Het vastleggen en ophalen staat in ./hartslag.ts.
// Een test controleert dat deze lijst gelijk loopt met vercel.json.

export type TaakInterval = "dag" | "maand";

export interface GeplandeTaak {
  pad: string;
  /** Korte naam in gewone taal. */
  naam: string;
  /** Het schema zoals in vercel.json (UTC). */
  schema: string;
  interval: TaakInterval;
}

export const GEPLANDE_TAKEN: readonly GeplandeTaak[] = [
  {
    pad: "/api/onderhoud/opschonen",
    naam: "Nachtelijke opschoning en herinneringen",
    schema: "0 3 * * *",
    interval: "dag",
  },
  { pad: "/api/onderhoud/backup-controle", naam: "Controle van de back-up", schema: "30 4 1 * *", interval: "maand" },
  { pad: "/api/onderhoud/foutenoverzicht", naam: "Dagelijks foutenoverzicht", schema: "15 5 * * *", interval: "dag" },
  { pad: "/api/nb/verwerk", naam: "Nieuwsbrief verzenden", schema: "0 7 * * *", interval: "dag" },
];

const UUR_MS = 60 * 60 * 1000;
/** Hoe lang een taak hooguit niet geslaagd mag zijn: dagelijks 36 uur, maandelijks 35 dagen. */
export const MAX_STILTE_MS: Record<TaakInterval, number> = { dag: 36 * UUR_MS, maand: 35 * 24 * UUR_MS };
/** Een run die zo lang geleden startte en nog niet klaar is, is vastgelopen (Vercel stopt na 5 minuten). */
export const VASTGELOPEN_NA_MS = UUR_MS;

/** Het interval uit een cron-schema: elke dag ("m u * * *") of één keer per maand ("m u d * *"). */
export function intervalVanSchema(schema: string): TaakInterval | null {
  const delen = schema.trim().split(/\s+/);
  if (delen.length !== 5) return null;
  const [, , dag, maand, weekdag] = delen;
  if (maand !== "*" || weekdag !== "*") return null;
  if (dag === "*") return "dag";
  return /^\d{1,2}$/.test(dag) ? "maand" : null;
}

export function taakVanPad(pad: string): GeplandeTaak | null {
  return GEPLANDE_TAKEN.find((t) => t.pad === pad) ?? null;
}

// Hartslag in het logboek (beheer_log) --------------------------------------------------

/** Acties in het logboek: één rij per run, die van "gestart" naar "geslaagd"/"mislukt" gaat. */
export const HARTSLAG_ACTIE = {
  gestart: "cron.gestart",
  geslaagd: "cron.geslaagd",
  mislukt: "cron.mislukt",
} as const;
export const HARTSLAG_SOORT = "cron";

export interface Run {
  actie: string;
  /** Starttijd van de run (kolom op). */
  op: string;
}

export type Kleur = "groen" | "amber" | "rood";

export interface Beoordeling {
  kleur: Kleur;
  /** Korte zin in gewone taal. */
  tekst: string;
}

export interface TaakStatus extends Beoordeling {
  taak: GeplandeTaak;
  laatstGeslaagd: string | null;
}

/** "3 uur", "2 dagen" (afgerond naar beneden, minstens "minder dan een uur"). */
export function duurTekst(ms: number): string {
  const uren = Math.floor(ms / UUR_MS);
  if (uren < 1) return "minder dan een uur";
  if (uren < 48) return `${uren} uur`;
  const dagen = Math.floor(uren / 24);
  return `${dagen} dagen`;
}

/**
 * Beoordeelt een taak op basis van de laatste geslaagde run en de laatste run
 * überhaupt:
 * - rood: al langer dan het toegestane interval niet geslaagd (of nooit, terwijl
 *   er wel runs zijn);
 * - amber: nog geen enkele run vastgelegd, of de laatste run is mislukt of
 *   vastgelopen (maar de vorige geslaagde is nog recent genoeg);
 * - groen: op tijd geslaagd.
 */
export function beoordeelTaak(
  taak: GeplandeTaak,
  laatstGeslaagd: string | null,
  laatsteRun: Run | null,
  nu: Date,
): Beoordeling {
  const max = MAX_STILTE_MS[taak.interval];
  const verwacht = taak.interval === "dag" ? "dagelijks" : "maandelijks";
  if (!laatsteRun && !laatstGeslaagd) return { kleur: "amber", tekst: "Nog geen run vastgelegd." };
  // De laatste run (de nieuwste rij) is nog bezig: pas na een uur telt hij als vastgelopen.
  const bezig =
    laatsteRun?.actie === HARTSLAG_ACTIE.gestart &&
    nu.getTime() - new Date(laatsteRun.op).getTime() <= VASTGELOPEN_NA_MS;
  const sindsGeslaagd = laatstGeslaagd ? nu.getTime() - new Date(laatstGeslaagd).getTime() : Infinity;
  if (sindsGeslaagd > max && !(bezig && !laatstGeslaagd)) {
    return {
      kleur: "rood",
      tekst: laatstGeslaagd
        ? `Al ${duurTekst(sindsGeslaagd)} niet gelukt (hoort ${verwacht} te draaien).`
        : `Nog nooit gelukt (hoort ${verwacht} te draaien).`,
    };
  }
  if (bezig) return { kleur: "groen", tekst: "Draait nu." };
  if (laatsteRun?.actie === HARTSLAG_ACTIE.mislukt) return { kleur: "amber", tekst: "De laatste keer mislukt." };
  if (laatsteRun?.actie === HARTSLAG_ACTIE.gestart) {
    return { kleur: "amber", tekst: "De laatste keer niet afgemaakt (vastgelopen of afgebroken)." };
  }
  return { kleur: "groen", tekst: "Op tijd gelukt." };
}

/** De taken die al te lang niet geslaagd zijn (voor de foutenmail). */
export function achterstalligeTaken(statussen: readonly TaakStatus[]): TaakStatus[] {
  return statussen.filter((s) => s.kleur === "rood");
}

/** Regels voor in de mail over taken die al te lang niet zijn gelukt. */
export function achterstalligTekst(statussen: readonly TaakStatus[], datumTijd: (iso: string) => string): string[] {
  return statussen.map(
    (s) => `- ${s.taak.naam}: ${s.tekst}${s.laatstGeslaagd ? ` Laatst gelukt ${datumTijd(s.laatstGeslaagd)}.` : ""}`,
  );
}

// Back-upcontrole en foutenmail ------------------------------------------------------------

/**
 * Uitkomst van de laatste back-upcontrole (logboekactie "backup.controle"): rood bij
 * een mislukte controle of als de laatste te lang geleden is, amber als er nog geen is.
 */
export function beoordeelBackup(laatste: { op: string; ok: boolean } | null, nu: Date): Beoordeling {
  if (!laatste) return { kleur: "amber", tekst: "Nog geen controle gedaan." };
  if (!laatste.ok) return { kleur: "rood", tekst: "De back-up was niet volledig of niet leesbaar (zie Fouten)." };
  const sinds = nu.getTime() - new Date(laatste.op).getTime();
  if (sinds > MAX_STILTE_MS.maand) return { kleur: "rood", tekst: `Geslaagd, maar al ${duurTekst(sinds)} geleden.` };
  return { kleur: "groen", tekst: "Back-up volledig en leesbaar." };
}

/**
 * Het laatste foutenoverzicht per mail. Geen mail betekent meestal: geen nieuwe
 * fouten. Daarom alleen amber als er nog nooit een is verstuurd.
 */
export function beoordeelFoutenmail(laatste: string | null): Beoordeling {
  if (!laatste) {
    return { kleur: "amber", tekst: "Nog nooit verstuurd (er waren nog geen fouten, of de taak draait niet)." };
  }
  return { kleur: "groen", tekst: "Verstuurd. Geen nieuwe mail betekent: geen nieuwe fouten." };
}
