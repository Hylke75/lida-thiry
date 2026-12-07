import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { beeldUrls, sorteerSleutel } from "@/lib/beeldbank";
import { alles } from "@/lib/supabase/alles";
import { typesPerBeeld, zelfdeTekstPerVeld } from "@/lib/handout-vergelijk";
import type { TypeKeuze } from "../KopieerSectie";
import { naarSecties, voorbeeldPaden, type SectieRij, type Type, type Veld } from "./regels";

/** Laadt het type met zijn secties (en beelden), alle types voor de navigatie en de vaste velden. Null als het type niet bestaat. */
export async function laad(sleutel: string) {
  const supabase = adminClient();
  const [typeRes, sectiesRes, alleRes, veldenRes] = await Promise.all([
    supabase
      .from("adviestypes")
      .select(
        "sleutel, letter, categorie, titel, lengte_label, maat_label, bijgewerkt_op",
      )
      .eq("sleutel", sleutel)
      .maybeSingle(),
    supabase
      .from("adviessecties")
      .select(
        "id, veld_sleutel, volgorde, kop, tekst, sectie_beelden(volgorde, beeld_id, beelden(code, naam, bijschrift, pad, thumb_pad))",
      )
      .eq("type_sleutel", sleutel)
      .order("volgorde", { ascending: true }),
    supabase.from("adviestypes").select("sleutel, titel, letter, categorie"),
    supabase
      .from("advies_velden")
      .select("sleutel, kop, volgorde, groep, hulptekst")
      .order("volgorde"),
  ]);
  const type = typeRes.data as Type | null;
  if (!type) return null;
  if (sectiesRes.error)
    throw new Error(`secties lezen: ${sectiesRes.error.message}`);

  const rijen = (sectiesRes.data ?? []) as unknown as SectieRij[];
  const urls = await beeldUrls(voorbeeldPaden(rijen));
  const secties = naarSecties(rijen, urls);
  const alle = ((alleRes.data ?? []) as TypeKeuze[]).sort(
    (a, b) => sorteerSleutel(a.sleutel) - sorteerSleutel(b.sleutel),
  );
  const velden = (veldenRes.data ?? []) as Veld[];
  const { zelfdeTekst, beeldTypes } = await vergelijkMetAndere(sleutel, secties);
  return { type, secties, alle, velden, zelfdeTekst, beeldTypes };
}

/**
 * Vergelijkt deze hand-out met de andere: per veld de hand-outs met precies
 * dezelfde tekst, en per beeld alle hand-outs waarin het staat.
 */
async function vergelijkMetAndere(sleutel: string, secties: ReturnType<typeof naarSecties>) {
  const supabase = adminClient();
  const beeldIds = [...new Set(secties.flatMap((s) => s.beelden.map((b) => b.beeld_id)))];
  const [anderen, koppelingen] = await Promise.all([
    alles<{ id: string; type_sleutel: string; veld_sleutel: string | null; tekst: string }>((van, tot) =>
      supabase
        .from("adviessecties")
        .select("id, type_sleutel, veld_sleutel, tekst")
        .neq("type_sleutel", sleutel)
        .neq("tekst", "")
        .not("veld_sleutel", "is", null)
        .order("id")
        .range(van, tot),
    ),
    beeldIds.length
      ? alles<{ beeld_id: string; sectie_id: string; adviessecties: { type_sleutel: string } | null }>((van, tot) =>
          supabase
            .from("sectie_beelden")
            .select("beeld_id, sectie_id, adviessecties!inner(type_sleutel)")
            .in("beeld_id", beeldIds)
            .order("sectie_id")
            .order("volgorde")
            .range(van, tot) as unknown as PromiseLike<{
            data: { beeld_id: string; sectie_id: string; adviessecties: { type_sleutel: string } | null }[] | null;
            error: { message: string } | null;
          }>,
        )
      : Promise.resolve([]),
  ]);
  return {
    zelfdeTekst: zelfdeTekstPerVeld(secties, anderen),
    beeldTypes: typesPerBeeld(
      koppelingen
        .filter((k) => k.adviessecties)
        .map((k) => ({ beeld_id: k.beeld_id, type_sleutel: k.adviessecties!.type_sleutel })),
    ),
  };
}
