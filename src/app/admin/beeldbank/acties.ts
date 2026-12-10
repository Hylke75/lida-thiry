"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { vereisBeheerder } from "@/lib/admin-auth";
import { adminClient } from "@/lib/supabase/admin";
import { vriendelijkeFout } from "@/components/admin/editor/foutmelding";
import { BEELD_BUCKET, MAX_UPLOAD_BYTES, TOEGESTANE_TYPES } from "@/lib/beeldbank-regels";
import {
  controleerMetadata,
  leesBulkWijziging,
  leesSelectie,
  verwijderSamenvatting,
  wijzigSamenvatting,
} from "@/lib/beeldbank-beheer";
import {
  bepaalOntbrekendeAfmetingen,
  maakUploadUrl,
  meetVergrotingenNa,
  verwijderBeelden,
  vergrootBeeld,
  vergrootTeKleineBeelden,
  verwerkUpload,
  zetVorigeVersieTerug,
} from "@/lib/beeldbank";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EXTENSIES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export type FormulierStatus = { ok: boolean; fouten: string[]; melding?: string };

/** Stap 1 van een upload: eenmalige upload-URL (de browser uploadt rechtstreeks). */
export async function vraagUploadUrl(
  type: string,
  grootte: number,
): Promise<{ ok: true; pad: string; token: string } | { ok: false; fout: string }> {
  await vereisBeheerder("advies");
  if (!(TOEGESTANE_TYPES as readonly string[]).includes(type)) {
    return { ok: false, fout: "Gebruik een JPG-, PNG- of WebP-bestand." };
  }
  if (!(grootte > 0) || grootte > MAX_UPLOAD_BYTES) {
    return { ok: false, fout: "Het bestand is groter dan 15 MB. Kies een kleiner bestand." };
  }
  try {
    const { pad, token } = await maakUploadUrl(EXTENSIES[type]);
    return { ok: true, pad, token };
  } catch {
    return { ok: false, fout: "Uploaden kon niet worden gestart. Probeer het later opnieuw." };
  }
}

/**
 * Stap 2: het geüploade bestand controleren en verwerken. Bij vervangen
 * (beeldId gegeven) worden ook de bestanden opgeruimd die nergens meer naar
 * verwijzen (de oude miniatuur en de versie van vóór de vorige).
 * Met `stil` wordt de beeldbankpagina niet direct ververst: bij veel uploads achter elkaar ververst de browser
 * de pagina één keer aan het eind (anders wordt de hele lijst na elk bestand opnieuw opgebouwd).
 */
export async function verwerkBeeld(
  pad: string,
  beeldId: string | null,
  opties: { stil?: boolean } = {},
): Promise<{ ok: true; id: string } | { ok: false; fouten: string[] }> {
  await vereisBeheerder("advies");
  if (beeldId && !UUID.test(beeldId)) return { ok: false, fouten: ["Beeld niet gevonden."] };
  const supabase = adminClient();

  let oud: { thumb_pad: string | null; vorige_pad: string | null } | null = null;
  if (beeldId) {
    const { data } = await supabase.from("beelden").select("thumb_pad, vorige_pad").eq("id", beeldId).maybeSingle();
    oud = data;
  }

  const uitkomst = await verwerkUpload(pad, beeldId);
  if (!uitkomst.ok) return uitkomst;

  if (oud) {
    const nieuw = uitkomst.beeld;
    const inGebruik = new Set([nieuw.pad, nieuw.thumb_pad, nieuw.origineel_pad, nieuw.vorige_pad]);
    const opruimen = [oud.thumb_pad, oud.vorige_pad].filter(
      (p): p is string => Boolean(p && p.startsWith("beeldbank/") && !inGebruik.has(p)),
    );
    if (opruimen.length) await supabase.storage.from(BEELD_BUCKET).remove(opruimen);
  }

  if (!opties?.stil) {
    revalidatePath("/admin/beeldbank");
    revalidatePath(`/admin/beeldbank/${uitkomst.beeld.id}`);
  }
  return { ok: true, id: uitkomst.beeld.id };
}

/** Bepaalt de afmetingen van (een deel van) de beelden waarvan ze nog ontbreken. */
export async function bepaalAfmetingen() {
  await vereisBeheerder("advies");
  const { verwerkt, onleesbaar, open } = await bepaalOntbrekendeAfmetingen(150);
  revalidatePath("/admin/beeldbank");
  redirect(`/admin/beeldbank?bepaald=${verwerkt}&open=${open}${onleesbaar ? `&onleesbaar=${onleesbaar}` : ""}`);
}

/** Vergroot (een deel van) de te kleine beelden tot het minimumformaat. */
export async function vergrootTeKleine() {
  await vereisBeheerder("advies");
  const { vergroot, mislukt, open } = await vergrootTeKleineBeelden(25);
  revalidatePath("/admin/beeldbank");
  const p = new URLSearchParams({ vergroot: String(vergroot), nogklein: String(open) });
  if (mislukt.length) p.set("mislukt", mislukt.slice(0, 20).join(","));
  redirect(`/admin/beeldbank?${p.toString()}`);
}

/** Vergroot één te klein beeld tot het minimumformaat. */
export async function vergroot(fd: FormData) {
  await vereisBeheerder("advies");
  const id = String(fd.get("id") ?? "");
  if (!UUID.test(id)) redirect("/admin/beeldbank");
  const uitkomst = await vergrootBeeld(id);
  revalidatePath("/admin/beeldbank");
  revalidatePath(`/admin/beeldbank/${id}`);
  redirect(`/admin/beeldbank/${id}?${uitkomst.ok ? "vergroot=1" : "fout=vergroten"}`);
}

/** Slaat naam, onderdeel, omschrijving, figuur, advies, bijschrift en status op. */
export async function slaGegevensOp(_vorige: FormulierStatus, fd: FormData): Promise<FormulierStatus> {
  await vereisBeheerder("advies");
  const id = String(fd.get("id") ?? "");
  if (!UUID.test(id)) return { ok: false, fouten: ["Beeld niet gevonden."] };
  const { waarden, fouten } = controleerMetadata(fd);
  if (fouten.length) return { ok: false, fouten };

  const supabase = adminClient();
  if (waarden.naam) {
    const { data: ander } = await supabase
      .from("beelden")
      .select("code")
      .eq("naam", waarden.naam)
      .neq("id", id)
      .maybeSingle();
    if (ander) {
      return {
        ok: false,
        fouten: [
          `De naam ‘${waarden.naam}’ is al in gebruik bij beeld ${ander.code}. Kies een andere naam, bijvoorbeeld door er een cijfer of extra woord aan toe te voegen.`,
        ],
      };
    }
  }

  const { error } = await supabase.from("beelden").update(waarden).eq("id", id);
  if (error) {
    if (error.code === "23505") {
      return { ok: false, fouten: [`De naam ‘${waarden.naam}’ is al in gebruik. Kies een andere naam.`] };
    }
    return { ok: false, fouten: [vriendelijkeFout("Opslaan", error)] };
  }
  revalidatePath("/admin/beeldbank");
  revalidatePath(`/admin/beeldbank/${id}`);
  return { ok: true, fouten: [], melding: "De gegevens zijn opgeslagen." };
}

export async function zetTerug(fd: FormData) {
  await vereisBeheerder("advies");
  const id = String(fd.get("id") ?? "");
  if (!UUID.test(id)) redirect("/admin/beeldbank");
  const gelukt = await zetVorigeVersieTerug(id);
  revalidatePath("/admin/beeldbank");
  revalidatePath(`/admin/beeldbank/${id}`);
  redirect(`/admin/beeldbank/${id}?${gelukt ? "teruggezet=1" : "fout=terugzetten"}`);
}

/** Verwijdert een beeld dat nergens gebruikt wordt, inclusief de bestanden. */
export async function verwijderBeeld(fd: FormData) {
  await vereisBeheerder("advies");
  const id = String(fd.get("id") ?? "");
  if (!UUID.test(id)) redirect("/admin/beeldbank");
  const u = await verwijderBeelden([id]);
  if (u.inGebruik.length) redirect(`/admin/beeldbank/${id}?fout=in-gebruik`);
  if (u.mislukt.length) redirect(`/admin/beeldbank/${id}?fout=verwijderen`);
  revalidatePath("/admin/beeldbank");
  redirect(u.verwijderd.length ? `/admin/beeldbank?verwijderd=${encodeURIComponent(u.verwijderd[0])}` : "/admin/beeldbank");
}

/** Meet de vergrotingsfactor na van beelden die vergroot zijn voordat die factor werd bewaard. */
export async function meetVergrotingen() {
  await vereisBeheerder("advies");
  const { gemeten, onleesbaar, open } = await meetVergrotingenNa(40, 90_000);
  revalidatePath("/admin/beeldbank");
  const p = new URLSearchParams({ nagemeten: String(gemeten), nogtemeten: String(open) });
  if (onleesbaar) p.set("nietgemeten", String(onleesbaar));
  redirect(`/admin/beeldbank?${p.toString()}`);
}

export type BulkStatus = { ok: boolean; melding: string };

/**
 * Meerdere beelden tegelijk: weggooien (alleen wat nergens gebruikt wordt) of onderdeel/status aanpassen.
 * `actie` is "verwijder" (de aangevinkte beelden), "verwijder-alle" (alle beelden van het filter "nergens
 * gebruikt") of "wijzig".
 */
export async function bulkBeelden(_vorige: BulkStatus | null, fd: FormData): Promise<BulkStatus> {
  await vereisBeheerder("advies");
  const actie = String(fd.get("actie") ?? "");
  const ids = leesSelectie(fd.getAll(actie === "verwijder-alle" ? "alleId" : "id"));
  if (!ids.length) return { ok: false, melding: "Kies eerst een of meer beelden door het vakje aan te vinken." };

  try {
    if (actie === "verwijder" || actie === "verwijder-alle") {
      const u = await verwijderBeelden(ids);
      revalidatePath("/admin/beeldbank");
      return { ok: u.mislukt.length === 0 && u.verwijderd.length > 0, melding: verwijderSamenvatting(u) };
    }
    if (actie === "wijzig") {
      const wijziging = leesBulkWijziging(fd);
      if (!Object.keys(wijziging).length) {
        return { ok: false, melding: "Kies eerst een nieuw onderdeel of een nieuwe status." };
      }
      const { data, error } = await adminClient().from("beelden").update(wijziging).in("id", ids).select("id");
      if (error) return { ok: false, melding: vriendelijkeFout("Aanpassen", error) };
      revalidatePath("/admin/beeldbank");
      return { ok: true, melding: wijzigSamenvatting(data?.length ?? 0, wijziging) };
    }
  } catch (e) {
    return { ok: false, melding: vriendelijkeFout(actie === "wijzig" ? "Aanpassen" : "Weggooien", e) };
  }
  return { ok: false, melding: "Onbekende actie. Vernieuw de pagina en probeer het opnieuw." };
}
