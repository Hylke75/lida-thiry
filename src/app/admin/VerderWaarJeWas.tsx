import Link from "next/link";
import { huidigeBeheerder } from "@/lib/admin-auth";
import { magPad } from "@/lib/rollen";
import { adminClient } from "@/lib/supabase/admin";
import { kaartVlak, tekstZacht } from "@/components/admin/stijl";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import {
  isBewerking,
  kiesKandidaten,
  maakVerderLijst,
  tekstTitel,
  wanneerTekst,
  type Bewerking,
  type VerderKandidaat,
  type VerderSoort,
} from "./verder-regels";

const SOORTEN: VerderSoort[] = ["pagina", "blog", "tekst", "campagne"];

/** Recente bewerkingen van deze beheerder: uit het logboek (o.a. publiceren, teksten, nieuwsbrief). */
async function uitLogboek(gebruikerId: string): Promise<Bewerking[]> {
  const { data, error } = await adminClient()
    .from("beheer_log")
    .select("actie, onderwerp_soort, onderwerp_id, op")
    .eq("gebruiker_id", gebruikerId)
    .in("onderwerp_soort", SOORTEN)
    .order("op", { ascending: false })
    .limit(60);
  if (error) throw new Error(error.message);
  return ((data ?? []) as { actie: string; onderwerp_soort: string | null; onderwerp_id: string | null; op: string }[])
    .filter((r) => isBewerking(r.actie))
    .map((r) => ({ soort: r.onderwerp_soort, id: r.onderwerp_id, op: r.op }));
}

/**
 * Recente bewerkingen uit de versiegeschiedenis: gewoon opslaan van pagina's en blogberichten komt niet in het
 * logboek, maar maakt daar wel een versie (met het e-mailadres van wie opsloeg).
 */
async function uitVersies(email: string | undefined): Promise<Bewerking[]> {
  if (!email) return [];
  const { data, error } = await adminClient()
    .from("versies")
    .select("soort, ref, op")
    .eq("gemaakt_door", email)
    .order("op", { ascending: false })
    .limit(60);
  if (error) throw new Error(error.message);
  return ((data ?? []) as { soort: string; ref: string; op: string }[]).map((r) => ({ soort: r.soort, id: r.ref, op: r.op }));
}

/** Recente bewerkingen van hand-outs: elke wijziging aan een veld bewaart daar eerst een versie (met wie). */
async function uitHandouts(email: string | undefined): Promise<Bewerking[]> {
  if (!email) return [];
  const { data, error } = await adminClient()
    .from("handout_sectie_versies")
    .select("type_sleutel, op")
    .eq("gemaakt_door", email)
    .order("op", { ascending: false })
    .limit(60);
  if (error) throw new Error(error.message);
  return ((data ?? []) as { type_sleutel: string; op: string }[]).map((r) => ({
    soort: "handout",
    id: r.type_sleutel,
    op: r.op,
  }));
}

/** Titels van de kandidaten; wat niet (meer) bestaat, staat er niet in. */
async function haalTitels(kandidaten: readonly VerderKandidaat[]): Promise<Map<string, string>> {
  const ids = (soort: VerderSoort) => kandidaten.filter((k) => k.soort === soort).map((k) => k.id);
  const db = adminClient();
  const vraag = async (soort: VerderSoort, tabel: string, kolom: string) => {
    const lijst = ids(soort);
    if (!lijst.length) return [] as [string, string][];
    const { data, error } = await db.from(tabel).select(`id, ${kolom}`).in("id", lijst);
    if (error) throw new Error(error.message);
    return ((data ?? []) as unknown as Record<string, string>[]).map((r) => [`${soort}:${r.id}`, r[kolom]] as [string, string]);
  };
  const delen = await Promise.all([
    vraag("pagina", "paginas", "titel"),
    vraag("blog", "blog_berichten", "titel"),
    vraag("campagne", "nb_campagnes", "naam"),
    (async () => {
      const lijst = ids("handout");
      if (!lijst.length) return [] as [string, string][];
      const { data, error } = await db.from("adviestypes").select("sleutel, titel").in("sleutel", lijst);
      if (error) throw new Error(error.message);
      return ((data ?? []) as { sleutel: string; titel: string }[]).map(
        (r) => [`handout:${r.sleutel}`, r.titel] as [string, string],
      );
    })(),
  ]);
  const titels = new Map(delen.flat());
  for (const id of ids("tekst")) {
    const t = tekstTitel(id);
    if (t) titels.set(`tekst:${id}`, t);
  }
  return titels;
}

/**
 * Blok "Verder waar je was" op het overzicht: de vijf dingen die deze beheerder het laatst bewerkte (pagina's,
 * blogberichten, teksten, nieuwsbrieven, hand-outs), met een link ernaartoe. Alleen wat de rol mag openen. Bij een fout of
 * als er nog niets is: niets tonen.
 */
export async function VerderWaarJeWas() {
  const ik = await huidigeBeheerder();
  if (!ik) return null;

  let lijst;
  try {
    const [log, versies, handouts] = await Promise.all([
      uitLogboek(ik.user.id),
      uitVersies(ik.user.email),
      uitHandouts(ik.user.email),
    ]);
    const kandidaten = kiesKandidaten([...log, ...versies, ...handouts], (href) => magPad(ik.rol, href));
    if (!kandidaten.length) return null;
    const titels = await haalTitels(kandidaten);
    lijst = maakVerderLijst(kandidaten, (soort, id) => titels.get(`${soort}:${id}`));
  } catch (e) {
    console.error("Verder waar je was: ophalen mislukt.", e);
    return null;
  }
  if (!lijst.length) return null;

  const nu = new Date();
  return (
    <section aria-labelledby="verder-kop" className={`${kaartVlak} flex flex-col gap-2`}>
      <h2 id="verder-kop" className="text-lg">
        Verder waar je was
        <UitlegIcoon tekst="Wat je zelf het laatst hebt bewerkt. Klik erop om er meteen verder mee te gaan." />
      </h2>
      <ul className="flex flex-col divide-y divide-black/5 dark:divide-white/10">
        {lijst.map((item) => (
          <li key={`${item.soort}:${item.id}`}>
            <Link
              href={item.href}
              className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-0.5 py-2 text-sm hover:text-accent"
              data-uitleg={`Open ${item.soortLabel.toLowerCase()} ‘${item.titel}’ om verder te gaan.`}
            >
              <span className={`w-24 shrink-0 text-xs ${tekstZacht}`}>{item.soortLabel}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{item.titel}</span>
              <span className={`text-xs ${tekstZacht}`}>{wanneerTekst(item.op, nu)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
