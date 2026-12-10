import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { UUID_PATROON } from "@/lib/nieuwsbrief/links";
import {
  MAX_VERSIES_PER_VELD,
  moetBewaren,
  teVerwijderen,
  type HandoutVersie,
  type VeldMomentopname,
  type VersieOorzaak,
} from "./handout-versies";

// Eerdere versies van hand-outvelden in de database (tabel handout_sectie_versies).

type Supabase = ReturnType<typeof adminClient>;

const TABEL = "handout_sectie_versies";
const VELDEN = "id, veld_sleutel, kop, tekst, beeld_ids, met_beelden, oorzaak, gemaakt_door, op";

type SectieRij = {
  id: string;
  type_sleutel: string;
  veld_sleutel: string | null;
  kop: string;
  tekst: string;
  sectie_beelden: { volgorde: number; beeld_id: string }[] | null;
};

/** De huidige inhoud van een sectie als momentopname (beelden op volgorde). */
const momentVan = (s: SectieRij): VeldMomentopname => ({
  kop: s.kop,
  tekst: s.tekst,
  beeld_ids: [...(s.sectie_beelden ?? [])].sort((a, b) => a.volgorde - b.volgorde).map((b) => b.beeld_id),
});

/**
 * Bewaart de huidige inhoud van de gegeven secties als versie, vóórdat ze worden overschreven met
 * `nieuw`. Slaat lege velden, ongewijzigde velden en dubbele versies over, en ruimt per veld alles na
 * de nieuwste MAX_VERSIES_PER_VELD op. Faalt zacht: opslaan mag nooit mislukken omdat de
 * geschiedenis niet bijgewerkt kon worden (bijvoorbeeld als de migratie nog niet is uitgevoerd).
 */
export async function bewaarVersies(
  supabase: Supabase,
  v: {
    sectieIds: string[];
    nieuw: Partial<VeldMomentopname>;
    metBeelden: boolean;
    oorzaak: VersieOorzaak;
    door: string | null | undefined;
  },
): Promise<void> {
  try {
    const ids = [...new Set(v.sectieIds)].filter(Boolean);
    if (ids.length === 0) return;
    const { data, error } = await supabase
      .from("adviessecties")
      .select("id, type_sleutel, veld_sleutel, kop, tekst, sectie_beelden(volgorde, beeld_id)")
      .in("id", ids)
      .not("veld_sleutel", "is", null);
    if (error) throw error;
    const secties = (data ?? []) as unknown as SectieRij[];
    if (secties.length === 0) return;

    // De nieuwste versie per veld (om dubbele versies over te slaan) en alle id's (om op te ruimen).
    const velden = [...new Set(secties.map((s) => s.veld_sleutel!))];
    const typen = [...new Set(secties.map((s) => s.type_sleutel))];
    const { data: bestaand, error: leesFout } = await supabase
      .from(TABEL)
      .select("id, type_sleutel, veld_sleutel, kop, tekst, beeld_ids, op")
      .in("veld_sleutel", velden)
      .in("type_sleutel", typen)
      .order("op", { ascending: false })
      .limit(Math.min(5000, typen.length * velden.length * (MAX_VERSIES_PER_VELD + 5)));
    if (leesFout) throw leesFout;
    type Rij = VeldMomentopname & { id: string; type_sleutel: string; veld_sleutel: string; op: string };
    const rijen = (bestaand ?? []) as Rij[];
    const laatste = new Map<string, Rij>();
    for (const r of rijen) {
      const k = `${r.type_sleutel}\u0000${r.veld_sleutel}`;
      if (!laatste.has(k)) laatste.set(k, r);
    }

    const nu = new Date().toISOString();
    const nieuwe = secties
      .filter((s) => {
        const vorige = laatste.get(`${s.type_sleutel}\u0000${s.veld_sleutel}`) ?? null;
        return moetBewaren(momentVan(s), v.nieuw, v.metBeelden, vorige);
      })
      .map((s) => ({
        type_sleutel: s.type_sleutel,
        veld_sleutel: s.veld_sleutel!,
        ...momentVan(s),
        met_beelden: v.metBeelden,
        oorzaak: v.oorzaak,
        gemaakt_door: v.door ?? null,
        op: nu,
      }));
    if (nieuwe.length === 0) return;
    const { data: toegevoegd, error: schrijfFout } = await supabase
      .from(TABEL)
      .insert(nieuwe)
      .select("id, type_sleutel, veld_sleutel, op");
    if (schrijfFout) throw schrijfFout;

    const weg = teVerwijderen([...rijen, ...((toegevoegd ?? []) as Rij[])]);
    for (let i = 0; i < weg.length; i += 200) {
      const { error: wisFout } = await supabase.from(TABEL).delete().in("id", weg.slice(i, i + 200));
      if (wisFout) throw wisFout;
    }
  } catch (e) {
    console.error(`[hand-outversies] versie (${v.oorzaak}) niet bewaard:`, e);
  }
}

/** De bewaarde versies van één veld van een hand-out, nieuwste eerst. */
export async function lijstVersies(sleutel: string, veld: string): Promise<HandoutVersie[]> {
  const { data, error } = await adminClient()
    .from(TABEL)
    .select(VELDEN)
    .eq("type_sleutel", sleutel)
    .eq("veld_sleutel", veld)
    .order("op", { ascending: false })
    .limit(MAX_VERSIES_PER_VELD);
  if (error) throw error;
  return (data ?? []) as HandoutVersie[];
}

/** Eén versie, alleen als hij bij deze hand-out hoort. */
export async function haalVersie(sleutel: string, id: string): Promise<HandoutVersie | null> {
  if (!UUID_PATROON.test(id)) return null;
  const { data, error } = await adminClient()
    .from(TABEL)
    .select(VELDEN)
    .eq("id", id)
    .eq("type_sleutel", sleutel)
    .maybeSingle();
  if (error) throw error;
  return (data as HandoutVersie | null) ?? null;
}
