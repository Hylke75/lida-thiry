import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { beheerAdres } from "@/lib/beheermelding";
import { stuurBeheerMail } from "@/lib/resend";
import { siteUrl } from "@/lib/site";
import { datumTijd } from "@/lib/datum";
import { groepeerFouten, maakOverzichtMail, vensterStart, type OverzichtRij } from "./overzicht";
import { leesTaakStatussen } from "./hartslag";
import { achterstalligeTaken, achterstalligTekst } from "./taken";

/**
 * Actie in het logboek (beheer_log) waarmee we bijhouden tot wanneer het laatste
 * overzicht liep. Zo is "sinds de vorige mail" robuust: mislukt een mail, dan
 * schuift het venster niet op en staan de fouten de volgende dag er weer in.
 * Het logboek is ook voor de beheerder te zien (Beheer → Logboek).
 */
export const OVERZICHT_ACTIE = "fouten.dagoverzicht";
const MAX_RIJEN = 500;

export type OverzichtUitkomst =
  | { verstuurd: true; groepen: number; achterstallig: number; sinds: string; tot: string }
  | { verstuurd: false; reden: "geen fouten" | "geen adres"; sinds: string; tot: string };

/** Einde ("tot") van het laatst verstuurde overzicht, of null als er nog geen is. */
async function vorigeTot(supabase: ReturnType<typeof adminClient>): Promise<string | null> {
  const { data, error } = await supabase
    .from("beheer_log")
    .select("details, op")
    .eq("actie", OVERZICHT_ACTIE)
    .order("op", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Logboek lezen: ${error.message}`);
  if (!data) return null;
  const tot = (data.details as { tot?: unknown } | null)?.tot;
  return typeof tot === "string" ? tot : (data.op as string);
}

/**
 * Mailt de beheerder een kort overzicht van de open fouten die sinds het vorige
 * overzicht (opnieuw) zijn gezien, gebundeld per melding, plus de geplande taken
 * die al te lang niet zijn gelukt. Zonder fouten en achterstallige taken, of zonder
 * ingesteld adres, gaat er niets uit. Gooit bij een database- of mailfout
 * (de cron-route vangt dat af).
 */
export async function stuurFoutenOverzicht(nu: Date = new Date()): Promise<OverzichtUitkomst> {
  const supabase = adminClient();
  const sinds = vensterStart(await vorigeTot(supabase), nu);
  const tot = nu.toISOString();
  const { data, error } = await supabase
    .from("fouten_log")
    .select("id, bron, bericht, pad, aantal, eerst_op, laatst_op")
    .eq("opgelost", false)
    .gt("laatst_op", sinds.toISOString())
    .lte("laatst_op", tot)
    .order("laatst_op", { ascending: false })
    .limit(MAX_RIJEN);
  if (error) throw new Error(`Foutlog lezen: ${error.message}`);

  const groepen = groepeerFouten((data ?? []) as OverzichtRij[], sinds);
  // Geplande taken die te lang niet zijn gelukt (hartslag in het logboek). Lukt het lezen
  // niet, dan gaat het overzicht van de fouten gewoon door.
  let achterstallig: string[] = [];
  try {
    achterstallig = achterstalligTekst(achterstalligeTaken(await leesTaakStatussen(supabase, nu)), datumTijd);
  } catch (e) {
    console.error("Foutenoverzicht: status geplande taken lezen mislukt", e);
  }
  if (groepen.length === 0 && achterstallig.length === 0) {
    return { verstuurd: false, reden: "geen fouten", sinds: sinds.toISOString(), tot };
  }
  const aan = await beheerAdres();
  if (!aan) return { verstuurd: false, reden: "geen adres", sinds: sinds.toISOString(), tot };

  const mail = maakOverzichtMail(groepen, { sinds, basisUrl: siteUrl(), datumTijd, achterstallig });
  await stuurBeheerMail({ aan, onderwerp: mail.onderwerp, details: mail.details });

  // Pas na een geslaagde mail het venster opschuiven.
  const { error: logFout } = await supabase.from("beheer_log").insert({
    gebruiker_id: null,
    email: null,
    actie: OVERZICHT_ACTIE,
    onderwerp_soort: "fouten",
    omschrijving:
      `Dagelijks foutenoverzicht gemaild (${groepen.length} soort(en)` +
      (achterstallig.length ? `, ${achterstallig.length} geplande taak/taken te lang niet gelukt)` : ")"),
    details: {
      sinds: sinds.toISOString(),
      tot,
      groepen: groepen.length,
      nieuw: groepen.filter((g) => g.nieuw).length,
      achterstallig: achterstallig.length,
    },
  });
  // Mislukt dit, dan staan dezelfde fouten morgen nog een keer in het overzicht.
  if (logFout) console.error("Foutenoverzicht: logboek schrijven mislukt", logFout.message);
  return {
    verstuurd: true,
    groepen: groepen.length,
    achterstallig: achterstallig.length,
    sinds: sinds.toISOString(),
    tot,
  };
}

/** Tijdstip van het laatst verstuurde foutenoverzicht, of null (voor de statuspagina). */
export async function leesLaatsteFoutenmail(
  supabase: ReturnType<typeof adminClient> = adminClient(),
): Promise<string | null> {
  const { data, error } = await supabase
    .from("beheer_log")
    .select("op")
    .eq("actie", OVERZICHT_ACTIE)
    .order("op", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Logboek lezen: ${error.message}`);
  return (data?.op as string | undefined) ?? null;
}
