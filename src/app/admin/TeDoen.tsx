import Link from "next/link";
import { huidigeBeheerder } from "@/lib/admin-auth";
import { magPad } from "@/lib/rollen";
import { adminClient } from "@/lib/supabase/admin";
import { aantalNieuweBerichten } from "@/lib/contact/berichten";
import { kaartVlak, tekstZacht } from "@/components/admin/stijl";

interface Taak {
  href: string;
  aantal: number;
  tekst: string;
  knop: string;
}

/** Telt afspraken met een status (en eventueel vanaf nu binnen `dagen`). Bij een fout: null (dan tonen we niets). */
async function telAfspraken(status: string, dagen?: number): Promise<number | null> {
  try {
    let q = adminClient().from("afspraken").select("id", { count: "exact", head: true }).eq("status", status);
    if (dagen) {
      const nu = new Date();
      q = q.gte("start_op", nu.toISOString()).lt("start_op", new Date(nu.getTime() + dagen * 86_400_000).toISOString());
    }
    const { count, error } = await q;
    return error ? null : (count ?? 0);
  } catch {
    return null;
  }
}

/**
 * Blok "Te doen" bovenaan het overzicht: wat nu aandacht vraagt (nieuwe berichten, afspraken die op een antwoord
 * wachten, afspraken deze week), met een knop ernaartoe. Alleen onderdelen die de rol mag zien.
 */
export async function TeDoen() {
  const ik = await huidigeBeheerder();
  const berichten = magPad(ik?.rol, "/admin/berichten");
  const afspraken = magPad(ik?.rol, "/admin/afspraken");
  if (!berichten && !afspraken) return null;

  const [nieuw, aangevraagd, dezeWeek] = await Promise.all([
    berichten ? aantalNieuweBerichten() : Promise.resolve(0),
    afspraken ? telAfspraken("aangevraagd") : Promise.resolve(0),
    afspraken ? telAfspraken("bevestigd", 7) : Promise.resolve(0),
  ]);

  const taken: Taak[] = [];
  if (nieuw) {
    taken.push({
      href: "/admin/berichten",
      aantal: nieuw,
      tekst: nieuw === 1 ? "nieuw bericht van een klant" : "nieuwe berichten van klanten",
      knop: "Berichten lezen",
    });
  }
  if (aangevraagd) {
    taken.push({
      href: "/admin/afspraken",
      aantal: aangevraagd,
      tekst: aangevraagd === 1 ? "afspraak wacht op jouw ja of nee" : "afspraken wachten op jouw ja of nee",
      knop: "Afspraken bekijken",
    });
  }
  if (dezeWeek) {
    taken.push({
      href: "/admin/afspraken",
      aantal: dezeWeek,
      tekst: dezeWeek === 1 ? "afspraak in de komende 7 dagen" : "afspraken in de komende 7 dagen",
      knop: "Naar de agenda",
    });
  }

  return (
    <section aria-labelledby="te-doen-kop" className={`${kaartVlak} flex flex-col gap-3`}>
      <h2 id="te-doen-kop" className="text-lg">
        Te doen
      </h2>
      {taken.length === 0 ? (
        <p className={`text-sm ${tekstZacht}`}>
          Er wacht nu niets op je: geen nieuwe berichten en geen afspraken die op een antwoord wachten.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-black/5 dark:divide-white/10">
          {taken.map((t) => (
            <li key={t.tekst} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
              <span className="text-sm">
                <strong className="font-serif text-2xl tabular-nums">{t.aantal}</strong> {t.tekst}
              </span>
              <Link
                href={t.href}
                className="inline-flex min-h-10 items-center rounded-full bg-accent px-4 py-2 text-sm font-medium text-background hover:opacity-90"
              >
                {t.knop} →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
