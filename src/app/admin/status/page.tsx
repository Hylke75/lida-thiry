import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { vereisBeheerder } from "@/lib/admin-auth";
import { AdminNav } from "../AdminNav";
import { AdminKop } from "@/components/admin/AdminKop";
import { kaartVlak, tekstZacht } from "@/components/admin/stijl";
import { adminClient } from "@/lib/supabase/admin";
import { datumTijd } from "@/lib/datum";
import { leesLaatsteBackupControle, leesTaakStatussen } from "@/lib/fouten/hartslag";
import { leesLaatsteFoutenmail } from "@/lib/fouten/dagmail";
import { beoordeelBackup, beoordeelFoutenmail, type Kleur, type TaakStatus } from "@/lib/fouten/taken";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Status · Beheer", robots: { index: false, follow: false } };

const STIP: Record<Kleur, string> = { groen: "bg-emerald-600", amber: "bg-amber-500", rood: "bg-red-600" };
const SR: Record<Kleur, string> = { groen: "In orde: ", amber: "Let op: ", rood: "Probleem: " };

interface StatusRegel {
  label: string;
  kleur: Kleur;
  tekst: string;
  /** Extra regel, bijv. "Laatst gelukt: …". */
  sub?: string;
}

function Regels({ rijen }: { rijen: StatusRegel[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {rijen.map((r) => (
        <li key={r.label} className={`${kaartVlak} flex flex-col gap-1 text-sm`}>
          <span className="flex items-start gap-2">
            <span className={`mt-1.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full ${STIP[r.kleur]}`} aria-hidden />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-medium">{r.label}</span>
              <span className={tekstZacht}>
                <span className="sr-only">{SR[r.kleur]}</span>
                {r.tekst}
              </span>
              {r.sub && <span className="text-xs text-foreground/70">{r.sub}</span>}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Geplande taken, back-upcontrole en foutenmail uit het logboek; null + melding als lezen mislukt. */
async function leesOnderhoud(nu: Date): Promise<{ rijen: StatusRegel[] | null; fout: string | null }> {
  try {
    const supabase = adminClient();
    const [taken, backup, mail] = await Promise.all([
      leesTaakStatussen(supabase, nu),
      leesLaatsteBackupControle(supabase),
      leesLaatsteFoutenmail(supabase),
    ]);
    const taakRij = (t: TaakStatus): StatusRegel => ({
      label: t.taak.naam,
      kleur: t.kleur,
      tekst: t.tekst,
      sub: `Laatst gelukt: ${t.laatstGeslaagd ? datumTijd(t.laatstGeslaagd) : "nog niet"} · ${
        t.taak.interval === "dag" ? "elke dag" : "elke maand"
      }`,
    });
    const b = beoordeelBackup(backup, nu);
    const m = beoordeelFoutenmail(mail);
    return {
      rijen: [
        ...taken.map(taakRij),
        {
          label: "Laatste back-upcontrole",
          kleur: b.kleur,
          tekst: b.tekst,
          sub: backup ? `${datumTijd(backup.op)} · ${backup.omschrijving}` : undefined,
        },
        {
          label: "Laatste foutenoverzicht per mail",
          kleur: m.kleur,
          tekst: m.tekst,
          sub: mail ? datumTijd(mail) : undefined,
        },
      ],
      fout: null,
    };
  } catch (e) {
    return { rijen: null, fout: e instanceof Error ? e.message : "Onbekende fout" };
  }
}

/**
 * Status: de geplande taken (laatste geslaagde run), de laatste back-upcontrole en
 * foutenmail, en de verbinding (configuratie en Supabase). Toont interne informatie,
 * dus alleen voor beheerders; vroeger op /status (dat stuurt hierheen).
 */
export default async function StatusPagina() {
  await vereisBeheerder("overzicht");

  const urlSet = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const keySet = Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  let verbonden = false;
  let detail = "";
  try {
    const supabase = await createClient();
    // getUser() bereikt de Supabase-auth-server; geen tabellen nodig.
    const { error } = await supabase.auth.getUser();
    // "Auth session missing" is normaal zonder ingelogde gebruiker = verbinding OK.
    verbonden = !error || error.name === "AuthSessionMissingError";
    detail = error ? error.message : "OK";
  } catch (e) {
    detail = e instanceof Error ? e.message : "Onbekende fout";
  }

  const onderhoud = await leesOnderhoud(new Date());

  const rijen: { label: string; ok: boolean; waarde: string }[] = [
    { label: "NEXT_PUBLIC_SUPABASE_URL", ok: urlSet, waarde: urlSet ? "gezet" : "ontbreekt" },
    { label: "NEXT_PUBLIC_SUPABASE_ANON_KEY", ok: keySet, waarde: keySet ? "gezet" : "ontbreekt" },
    { label: "Supabase-verbinding", ok: verbonden, waarde: detail },
  ];

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6 sm:p-8">
      <AdminNav actief="/admin/fouten" />
      <AdminKop
        titel="Status"
        terug={{ href: "/admin/fouten", label: "Fouten" }}
        beschrijving={
          <>
            Of de automatische taken op tijd draaien, of de back-up klopt, en of de website de database kan bereiken.
            Groen is in orde, oranje vraagt aandacht, rood moet je laten nakijken. Meer controles staan in de lijst{" "}
            <Link href="/admin" className="underline underline-offset-4">
              Klaar voor livegang
            </Link>
            .
          </>
        }
      />
      <section aria-labelledby="kop-taken" className="flex flex-col gap-3">
        <h2 id="kop-taken" className="text-lg font-semibold">
          Automatische taken
        </h2>
        <p className={`${tekstZacht} text-sm`}>
          De website doet elke nacht en elke maand vaste klussen. Hier zie je wanneer ze voor het laatst gelukt zijn.
          Gaat er iets mis, dan staat het ook in{" "}
          <Link href="/admin/fouten" className="underline underline-offset-4">
            Fouten
          </Link>{" "}
          en in het dagelijkse foutenoverzicht per mail.
        </p>
        {onderhoud.rijen ? (
          <Regels rijen={onderhoud.rijen} />
        ) : (
          <Regels
            rijen={[{ label: "Logboek lezen mislukt", kleur: "rood", tekst: onderhoud.fout ?? "Onbekende fout" }]}
          />
        )}
      </section>
      <h2 className="text-lg font-semibold">Verbinding</h2>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {rijen.map((r) => (
          <li
            key={r.label}
            className={`${kaartVlak} flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4`}
          >
            <span className="break-all font-mono">{r.label}</span>
            <span className="flex items-center gap-2">
              <span
                className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${r.ok ? "bg-emerald-600" : "bg-red-600"}`}
                aria-hidden
              />
              <span className={tekstZacht}>
                <span className="sr-only">{r.ok ? "In orde: " : "Probleem: "}</span>
                {r.waarde}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </main>
  );
}
