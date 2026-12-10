import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import {
  beoordeelTaak,
  GEPLANDE_TAKEN,
  HARTSLAG_ACTIE,
  HARTSLAG_SOORT,
  taakVanPad,
  type Run,
  type TaakStatus,
} from "./taken";

type Supabase = ReturnType<typeof adminClient>;

/**
 * Legt een run van een geplande taak vast in het logboek (beheer_log): bij de start
 * één rij "cron.gestart", die na afloop "cron.geslaagd" of "cron.mislukt" wordt
 * (met duur en HTTP-status). Blijft hij op "gestart" staan, dan is de run
 * vastgelopen of afgebroken. Geslaagd = de taak gooide niet en antwoordde < 400.
 * Het vastleggen zelf gooit nooit; een fout van de taak gaat gewoon door.
 * Gebruik na de controle van CRON_SECRET, zodat losse aanroepen niet meetellen.
 */
export async function metHartslag(pad: string, werk: () => Promise<Response>): Promise<Response> {
  const naam = taakVanPad(pad)?.naam ?? pad;
  const gestart = new Date();
  const supabase = adminClient();
  let id: number | null = null;
  try {
    const { data, error } = await supabase
      .from("beheer_log")
      .insert({
        gebruiker_id: null,
        email: null,
        actie: HARTSLAG_ACTIE.gestart,
        onderwerp_soort: HARTSLAG_SOORT,
        onderwerp_id: pad,
        omschrijving: `Geplande taak gestart: ${naam}`,
        details: { gestart: gestart.toISOString() },
        op: gestart.toISOString(),
      })
      .select("id")
      .single();
    if (error) console.error("Hartslag: start vastleggen mislukt", pad, error.message);
    else id = (data as { id: number }).id;
  } catch (e) {
    console.error("Hartslag: start vastleggen mislukt", pad, e);
  }

  let antwoord: Response | null = null;
  let fout: unknown = null;
  try {
    antwoord = await werk();
  } catch (e) {
    fout = e;
  }
  const geslaagd = !fout && !!antwoord && antwoord.status < 400;
  const klaar = new Date();
  const rij = {
    actie: geslaagd ? HARTSLAG_ACTIE.geslaagd : HARTSLAG_ACTIE.mislukt,
    omschrijving: `Geplande taak ${geslaagd ? "geslaagd" : "mislukt"}: ${naam}`,
    details: {
      gestart: gestart.toISOString(),
      klaar: klaar.toISOString(),
      duur_ms: klaar.getTime() - gestart.getTime(),
      status: antwoord?.status ?? null,
    },
  };
  try {
    const { error } =
      id != null
        ? await supabase.from("beheer_log").update(rij).eq("id", id)
        : await supabase.from("beheer_log").insert({
            ...rij,
            gebruiker_id: null,
            email: null,
            onderwerp_soort: HARTSLAG_SOORT,
            onderwerp_id: pad,
            op: gestart.toISOString(),
          });
    if (error) console.error("Hartslag: afloop vastleggen mislukt", pad, error.message);
  } catch (e) {
    console.error("Hartslag: afloop vastleggen mislukt", pad, e);
  }
  if (fout) throw fout;
  return antwoord as Response;
}

/** De laatste geslaagde run en de laatste run überhaupt van één taak. */
async function laatsteRuns(supabase: Supabase, pad: string): Promise<{ geslaagd: string | null; laatste: Run | null }> {
  const basis = () =>
    supabase
      .from("beheer_log")
      .select("actie, op")
      .eq("onderwerp_soort", HARTSLAG_SOORT)
      .eq("onderwerp_id", pad)
      .order("op", { ascending: false })
      .limit(1);
  const [geslaagd, laatste] = await Promise.all([
    basis().eq("actie", HARTSLAG_ACTIE.geslaagd).maybeSingle(),
    basis().like("actie", "cron.%").maybeSingle(),
  ]);
  if (geslaagd.error) throw new Error(`Logboek lezen: ${geslaagd.error.message}`);
  if (laatste.error) throw new Error(`Logboek lezen: ${laatste.error.message}`);
  return { geslaagd: (geslaagd.data?.op as string | undefined) ?? null, laatste: (laatste.data as Run | null) ?? null };
}

/** Status van alle geplande taken (vercel.json). Gooit bij een databasefout. */
export async function leesTaakStatussen(
  supabase: Supabase = adminClient(),
  nu: Date = new Date(),
): Promise<TaakStatus[]> {
  return Promise.all(
    GEPLANDE_TAKEN.map(async (taak) => {
      const { geslaagd, laatste } = await laatsteRuns(supabase, taak.pad);
      return { taak, laatstGeslaagd: geslaagd, ...beoordeelTaak(taak, geslaagd, laatste, nu) };
    }),
  );
}

/** De laatste back-upcontrole (logboekactie "backup.controle"), of null. */
export async function leesLaatsteBackupControle(
  supabase: Supabase = adminClient(),
): Promise<{ op: string; ok: boolean; omschrijving: string } | null> {
  const { data, error } = await supabase
    .from("beheer_log")
    .select("op, omschrijving, details")
    .eq("actie", "backup.controle")
    .order("op", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Logboek lezen: ${error.message}`);
  if (!data) return null;
  const ok = (data.details as { ok?: unknown } | null)?.ok === true;
  return { op: data.op as string, ok, omschrijving: (data.omschrijving as string) ?? "" };
}
