import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { legeDoorverwijzingCache } from "./cache";
import {
  bestemmingsPad,
  isGereserveerd,
  MAX_DOORVERWIJZINGEN,
  normaliseerPad,
  slugWijziging,
  valideerDoorverwijzing,
  type DoorverwijzingRij,
} from "./regels";

const DOORVERWIJZING_VELDEN = "id, van, naar, permanent, automatisch, aantal_gebruikt, laatst_gebruikt_op, aangemaakt_op";

/** Alle doorverwijzingen, nieuwste eerst. */
export async function alleDoorverwijzingen(): Promise<DoorverwijzingRij[]> {
  const { data, error } = await adminClient()
    .from("doorverwijzingen")
    .select(DOORVERWIJZING_VELDEN)
    .order("aangemaakt_op", { ascending: false })
    .limit(MAX_DOORVERWIJZINGEN);
  if (error) throw new Error(`Doorverwijzingen lezen: ${error.message}`);
  return (data ?? []) as DoorverwijzingRij[];
}

/** `pad` als ilike-patroon zonder jokertekens (% en _ letterlijk). */
function letterlijk(pad: string): string {
  return pad.replace(/[\\%_]/g, (t) => `\\${t}`);
}

/**
 * Er staat (weer) een pagina of bericht online op `pad`: een doorverwijzing vanaf
 * dat adres zou die verbergen (de proxy draait vóór de pagina's), dus die vervalt.
 * Hoofdletterongevoelig, net als het opzoeken in de proxy. Faalt zacht; geeft
 * terug of het lukte.
 */
async function ruimDoorverwijzingOp(pad: string): Promise<boolean> {
  const van = normaliseerPad(pad);
  if (van === "/" || isGereserveerd(van)) return true;
  try {
    const db = adminClient();
    const { data, error } = await db.from("doorverwijzingen").select("id, naar").ilike("van", letterlijk(van));
    if (error) throw error;
    // Een regel als "/Over → /over" (naar dit adres zelf) mag blijven staan.
    const weg = (data ?? []).filter((r) => bestemmingsPad(r.naar as string) !== van).map((r) => r.id as string);
    if (!weg.length) return true;
    const { error: fout } = await db.from("doorverwijzingen").delete().in("id", weg);
    if (fout) throw fout;
    legeDoorverwijzingCache();
    return true;
  } catch (e) {
    console.error(`doorverwijzingen: doorverwijzing vanaf ${van} niet verwijderd`, e);
    return false;
  }
}

/**
 * Na opslaan of publiceren van iets dat nu online staat op `nieuwPad`: was het al
 * online op `oudPad` (ander adres), dan verwijst het oude adres voortaan door;
 * een doorverwijzing vanaf het nieuwe adres vervalt (anders blijft het verborgen).
 * Geeft een waarschuwing als de automatische doorverwijzing niet lukte, anders null.
 */
export async function werkDoorverwijzingenBij(nieuwPad: string, oudPad?: string | null): Promise<string | null> {
  let waarschuwing: string | null = null;
  if (oudPad && oudPad !== nieuwPad && !(await registreerSlugWijziging(oudPad, nieuwPad))) {
    waarschuwing = `Let op: de automatische doorverwijzing van ${oudPad} naar ${nieuwPad} kon niet worden aangemaakt. Voeg die zelf toe onder Doorverwijzingen, anders werken links naar het oude adres niet meer.`;
  }
  await ruimDoorverwijzingOp(nieuwPad);
  return waarschuwing;
}

/** Een melding met (als die er is) de waarschuwing van werkDoorverwijzingenBij erachter. */
export function metWaarschuwing(melding: string, waarschuwing: string | null): string {
  return waarschuwing ? `${melding} ${waarschuwing}` : melding;
}

/**
 * Wat er nu online staat op `pad` (een gepubliceerde pagina of een zichtbaar
 * blogbericht), voor een waarschuwing bij het aanmaken van een doorverwijzing.
 * Faalt zacht (null).
 */
export async function onlineOpPad(pad: string): Promise<string | null> {
  const van = normaliseerPad(pad).toLowerCase();
  const blog = /^\/blog\/([^/]+)$/.exec(van);
  const pagina = /^\/([^/]+)$/.exec(van);
  try {
    if (blog) {
      const { data } = await adminClient()
        .from("blog_berichten")
        .select("titel")
        .eq("slug", blog[1])
        .eq("status", "gepubliceerd")
        .lte("gepubliceerd_op", new Date().toISOString())
        .maybeSingle();
      return data ? `het blogbericht ‘${data.titel as string}’` : null;
    }
    if (pagina) {
      const { data } = await adminClient().from("paginas").select("titel").eq("slug", pagina[1]).eq("status", "gepubliceerd").maybeSingle();
      return data ? `de pagina ‘${data.titel as string}’` : null;
    }
  } catch (e) {
    console.error(`doorverwijzingen: controle op ${van} mislukt`, e);
  }
  return null;
}

/**
 * Een gepubliceerde pagina/blogbericht/formulierpagina verhuist van `oudPad` naar
 * `nieuwPad`: het oude adres verwijst voortaan (permanent, automatisch) naar het
 * nieuwe; verwijzingen naar het oude adres gaan direct naar het nieuwe (geen
 * ketens); een verwijzing vanaf het nieuwe adres vervalt (daar staat nu de pagina).
 * Faalt zacht: het opslaan van de pagina zelf is al gelukt. Geeft terug of het lukte.
 */
export async function registreerSlugWijziging(oudPad: string, nieuwPad: string): Promise<boolean> {
  const w = slugWijziging(oudPad, nieuwPad);
  if (!w) return true;
  try {
    const db = adminClient();
    // Volgorde telt: eerst de verwijzing vanaf het nieuwe adres weg, anders kan het
    // herrichten een regel "nieuw → nieuw" opleveren.
    const weg = await db.from("doorverwijzingen").delete().eq("van", w.verwijderVan);
    if (weg.error) throw weg.error;
    const om = await db.from("doorverwijzingen").update({ naar: w.herrichtNaar.naar }).eq("naar", w.herrichtNaar.van);
    if (om.error) throw om.error;
    const nieuw = await db.from("doorverwijzingen").upsert(w.upsert, { onConflict: "van" });
    if (nieuw.error) throw nieuw.error;
    return true;
  } catch (e) {
    console.error(`doorverwijzingen: automatische doorverwijzing ${oudPad} → ${nieuwPad} mislukt`, e);
    return false;
  } finally {
    legeDoorverwijzingCache();
  }
}

export type OudPadUitkomst = {
  /** Het oude adres zoals het in de tabel staat (of zoals het werd opgegeven bij een fout). */
  van: string;
  /**
   * gemaakt: nieuwe permanente doorverwijzing; bijgewerkt: een tijdelijke (of
   * eerder naar hetzelfde adres wijzende) doorverwijzing is permanent naar `naar`
   * gezet; bestond: stond er al precies zo; conflict: niet aangepast (een
   * permanente doorverwijzing naar iets anders, of er staat iets online op dat
   * adres); fout: ongeldig adres of de database gaf een fout.
   */
  status: "gemaakt" | "bijgewerkt" | "bestond" | "conflict" | "fout";
  melding: string;
};

/**
 * Laat een oud adres (bijv. van de vorige website) permanent doorverwijzen naar
 * `naar` (een pad op deze site, bijv. /kleuradvies). Een bestaande tijdelijke
 * doorverwijzing, of een die al naar `naar` wijst, wordt overschreven; een
 * permanente naar iets anders is een bewuste keuze en blijft staan (conflict).
 * Staat er op het oude adres nu een pagina of bericht online, dan ook niet (de
 * doorverwijzing zou die verbergen). Verwijzingen die naar het oude adres
 * wezen, gaan direct naar `naar` (geen ketens; zie registreerSlugWijziging).
 * Een volledig adres (https://oude-site.nl/pad/) telt als zijn pad.
 */
export async function verwijsOudPadDoor(oudAdres: string, naar: string): Promise<OudPadUitkomst> {
  let ruw = String(oudAdres ?? "").trim();
  if (/^https?:\/\//i.test(ruw)) {
    try {
      ruw = new URL(ruw).pathname;
    } catch {
      return { van: ruw, status: "fout", melding: "Geen geldig adres." };
    }
  }
  // Hetzelfde adres als de pagina zelf (de proxy kijkt niet naar hoofdletters): geen doorverwijzing nodig.
  if (ruw.startsWith("/") && normaliseerPad(ruw).toLowerCase() === normaliseerPad(naar).toLowerCase()) {
    return { van: normaliseerPad(ruw), status: "bestond", melding: "Dit is het adres van de pagina zelf; geen doorverwijzing nodig." };
  }
  const controle = valideerDoorverwijzing({ van: ruw, naar, permanent: true });
  if (!controle.ok) return { van: ruw, status: "fout", melding: controle.fouten.join(" ") };
  const doel = bestemmingsPad(controle.waarde.naar) ?? controle.waarde.naar;
  let van = controle.waarde.van;
  try {
    const { data, error } = await adminClient().from("doorverwijzingen").select("id, van, naar, permanent").ilike("van", letterlijk(van));
    if (error) throw error;
    const bestaand = (data ?? []) as { id: string; van: string; naar: string; permanent: boolean }[];
    const zelfde = bestaand.find((r) => bestemmingsPad(r.naar) === doel);
    if (zelfde?.permanent) return { van: zelfde.van, status: "bestond", melding: `${zelfde.van} → ${doel} bestond al.` };
    const anders = bestaand.find((r) => r.permanent && bestemmingsPad(r.naar) !== doel);
    if (anders) {
      return { van: anders.van, status: "conflict", melding: `Er staat al een permanente doorverwijzing ${anders.van} → ${anders.naar}; niet aangepast.` };
    }
    const online = await onlineOpPad(van);
    if (online) return { van, status: "conflict", melding: `Op ${van} staat nu ${online} online; een doorverwijzing zou die verbergen. Niet aangemaakt.` };
    // Een bestaande (tijdelijke) regel overschrijven in de vorm waarin hij in de tabel staat.
    const overschrijf = zelfde ?? bestaand[0];
    if (overschrijf) van = overschrijf.van;
    if (!(await registreerSlugWijziging(van, doel))) return { van, status: "fout", melding: `De doorverwijzing ${van} → ${doel} kon niet worden opgeslagen.` };
    return overschrijf
      ? { van, status: "bijgewerkt", melding: `${van} → ${doel} (was ${overschrijf.permanent ? "" : "tijdelijk "}naar ${overschrijf.naar}).` }
      : { van, status: "gemaakt", melding: `${van} → ${doel}` };
  } catch (e) {
    console.error(`doorverwijzingen: ${van} → ${doel} mislukt`, e);
    return { van, status: "fout", melding: `De doorverwijzing ${van} → ${doel} kon niet worden opgeslagen.` };
  }
}
