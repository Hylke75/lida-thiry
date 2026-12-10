// "Zo begin je": de persoonlijke startlijst op het overzicht. Puur (testbaar): krijgt gewone gegevens binnen en
// geeft de stappen terug. Het ophalen gebeurt in ZoBegin.tsx, het opslaan van de vinkjes in zoBegin.actie.ts.

import { evalueerLivegang } from "@/lib/livegang";

/** Sleutels in user_metadata van de beheerder (Supabase-auth). Plat, zodat samenvoegen eenvoudig blijft. */
export const META_RONDLEIDING = "rondleiding_gezien_op";
export const META_VERBORGEN = "zo_begin_verborgen_op";

/** De actie in het logboek als iemand zijn eigen wachtwoord kiest of wijzigt (zie beheerders/acties.ts). */
export const LOG_WACHTWOORD = "beveiliging.wachtwoord_wijzigen";

export type StapId = "wachtwoord" | "tweestap" | "rondleiding" | "bedrijfsgegevens" | "handout";

export interface ZoBeginStap {
  id: StapId;
  label: string;
  /** Korte uitleg (in het wolkje bij het vraagteken). */
  uitleg: string;
  ok: boolean;
  /** Waar je het doet. */
  href: string;
  knop: string;
}

export interface ZoBeginGegevens {
  /** null = niet te bepalen; dan laten we de stap weg. */
  wachtwoord: boolean | null;
  tweestap: boolean;
  rondleiding: boolean;
  bedrijfsgegevens: boolean | null;
  handout: boolean | null;
}

/** Een vlag uit user_metadata: gezet als er een (niet-lege) waarde staat. */
export function metaVlag(meta: unknown, sleutel: string): boolean {
  if (!meta || typeof meta !== "object") return false;
  const w = (meta as Record<string, unknown>)[sleutel];
  return w !== undefined && w !== null && w !== false && w !== "";
}

/**
 * Of iemand een eigen wachtwoord heeft. Wie zelf een account met wachtwoord had (niet uitgenodigd), heeft er een.
 * Een uitgenodigde beheerder logt de eerste keer in met een link en kiest daarna zelf een wachtwoord; dat staat
 * in het logboek.
 */
export function heeftEigenWachtwoord(opts: { uitgenodigdOp: string | null | undefined; wachtwoordGelogd: boolean }) {
  return !opts.uitgenodigdOp || opts.wachtwoordGelogd;
}

/** Of de bedrijfsgegevens zijn ingevuld: dezelfde regel als in "Klaar voor livegang". */
export function bedrijfsgegevensIngevuld(instellingen: Readonly<Record<string, string | null | undefined>>): boolean {
  const items = evalueerLivegang({
    prijsCent: null,
    instellingen,
    tekstgroepen: [],
    opgeslagenTeksten: new Map(),
    lichaamstypes: [],
    adviestypes: [],
    ontbrekendeKoppelingen: [],
    omgeving: {},
  });
  return items.find((i) => i.id === "bedrijfsgegevens")?.ok ?? false;
}

/** Marge tussen aanmaken en bewerken: wat binnen een minuut gebeurt, hoort bij het aanmaken (of een update). */
const MARGE_MS = 60_000;

/**
 * Of minstens één hand-out is bewerkt. Elke wijziging in de hand-out-editor zet `bijgewerkt_op` op nu. Bij het
 * aanmaken (en bij de eenmalige database-update die de kolom toevoegde) krijgen alle rijen dezelfde tijd. Een
 * hand-out telt dus als bewerkt als `bijgewerkt_op` duidelijk later is dan zowel het aanmaken als die vroegste tijd.
 */
export function handoutBewerkt(
  rijen: readonly { aangemaakt_op: string | null; bijgewerkt_op: string | null }[],
): boolean {
  const tijd = (s: string | null) => (s ? Date.parse(s) : NaN);
  const bijgewerkt = rijen.map((r) => tijd(r.bijgewerkt_op)).filter((t) => !Number.isNaN(t));
  if (bijgewerkt.length === 0) return false;
  const vroegste = Math.min(...bijgewerkt);
  return rijen.some((r) => {
    const b = tijd(r.bijgewerkt_op);
    if (Number.isNaN(b)) return false;
    const a = tijd(r.aangemaakt_op);
    return b > Math.max(vroegste, Number.isNaN(a) ? vroegste : a) + MARGE_MS;
  });
}

/**
 * De stappen van "Zo begin je", in een vaste volgorde. Stappen die niet te bepalen zijn (null) of die naar een
 * pagina wijzen die deze beheerder niet mag openen, vallen weg.
 */
export function zoBeginStappen(g: ZoBeginGegevens, magPad: (href: string) => boolean): ZoBeginStap[] {
  const stappen: (ZoBeginStap | null)[] = [
    g.wachtwoord === null
      ? null
      : {
          id: "wachtwoord",
          label: "Kies je eigen wachtwoord",
          uitleg: "Een wachtwoord dat alleen jij kent. Daarmee log je voortaan in.",
          ok: g.wachtwoord,
          href: "/admin/beveiliging#wachtwoord",
          knop: "Wachtwoord kiezen",
        },
    {
      id: "tweestap",
      label: "Zet inloggen met een code aan",
      uitleg:
        "Tweestapsinlog: naast je wachtwoord typ je een code uit een app op je telefoon. Zo kan niemand anders inloggen.",
      ok: g.tweestap,
      href: "/admin/beveiliging",
      knop: "Aanzetten",
    },
    {
      id: "rondleiding",
      label: "Bekijk de rondleiding",
      uitleg: "Een korte presentatie over hoe alles werkt. Duurt een paar minuten.",
      ok: g.rondleiding,
      href: "/admin/rondleiding",
      knop: "Bekijken",
    },
    g.bedrijfsgegevens === null
      ? null
      : {
          id: "bedrijfsgegevens",
          label: "Vul je bedrijfsgegevens in",
          uitleg: "Bedrijfsnaam, adres, KvK-nummer en e-mailadres. Die staan op facturen en op de website.",
          ok: g.bedrijfsgegevens,
          href: "/admin/instellingen",
          knop: "Invullen",
        },
    g.handout === null
      ? null
      : {
          id: "handout",
          label: "Pas je eerste hand-out aan",
          uitleg: "Een hand-out is het advies dat de klant krijgt. Kies er een en verander een tekst of foto.",
          ok: g.handout,
          href: "/admin/types",
          knop: "Hand-outs openen",
        },
  ];
  return stappen.filter((s): s is ZoBeginStap => s !== null && magPad(s.href));
}
