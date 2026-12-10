import Link from "next/link";
import { redirect } from "next/navigation";
import { vereisBeheerder } from "@/lib/admin-auth";
import { adminClient } from "@/lib/supabase/admin";
import { AdminNav } from "../AdminNav";
import { AFSPRAAK_STATUSSEN, isAfspraakStatus, STATUS_LABEL, type AfspraakStatus } from "@/lib/afspraken/regels";
import { haalBeschikbaarheid, haalBlokkades } from "@/lib/afspraken/data";
import { vensters } from "@/lib/afspraken/slots";
import {
  datumKortLabel,
  datumLabel,
  datumPlusDagen,
  leesDatum,
  maandagVan,
  naarAmsterdam,
  tijdLabel,
  vandaagAmsterdam,
  vanAmsterdam,
} from "@/lib/datum";
import { Meldingen, NAV_AFSPRAKEN, StatusLabel } from "./onderdelen";
import { kaart, knop, knopSecundair, tekstFout, tekstZacht } from "@/components/admin/stijl";
import { AdminKop } from "@/components/admin/AdminKop";
import { databaseFoutTekst } from "@/components/admin/databaseFoutTekst";
import { Bladeren } from "@/components/admin/Bladeren";
import { aantalBladen, bladBereik, bladHref, groepeer, leesBladNummer, splitsBlad } from "@/components/admin/bladeren";

export const dynamic = "force-dynamic";

const PAD = "/admin/afspraken";

interface LijstRij {
  id: string;
  naam: string;
  email: string;
  start_op: string;
  eind_op: string;
  status: AfspraakStatus;
  aanbetaling_cent: number;
  betaald_op: string | null;
  afspraak_soorten: { naam: string } | { naam: string }[] | null;
}

const soortNaam = (r: LijstRij) => (Array.isArray(r.afspraak_soorten) ? r.afspraak_soorten[0]?.naam : r.afspraak_soorten?.naam) ?? "Afspraak";

type Weergave = "komend" | "voorbij" | "week";
type Zoek = Promise<{ weergave?: string; status?: string; week?: string; pagina?: string; ok?: string; fout?: string }>;

function tabUrl(w: Weergave, extra: Record<string, string | undefined> = {}): string {
  const p = new URLSearchParams({ weergave: w });
  for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v);
  return `${PAD}?${p.toString()}`;
}

export default async function AfsprakenPagina({ searchParams }: { searchParams: Zoek }) {
  await vereisBeheerder("afspraken");
  const zoek = await searchParams;
  const weergave: Weergave = zoek.weergave === "voorbij" || zoek.weergave === "week" ? zoek.weergave : "komend";
  const status = isAfspraakStatus(zoek.status) ? zoek.status : undefined;
  const nu = new Date();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <AdminNav actief={NAV_AFSPRAKEN} />
      <AdminKop
        titel="Afspraken"
        beschrijving={
          <>
            Klanten boeken via <Link href="/afspraak" className="underline underline-offset-4">/afspraak</Link> of het blok{" "}
            <code>{"{afspraak}"}</code> op een pagina. Soorten, beschikbaarheid en vrije dagen stel je in bij{" "}
            <Link href={`${PAD}/instellingen`} className="underline underline-offset-4">
              Instellingen
            </Link>
            .
          </>
        }
        acties={
          <>
            <Link
              href={`${PAD}/instellingen`}
              className={knopSecundair}
              data-uitleg="Hier kies je welke afspraken klanten kunnen boeken, en op welke dagen en tijden."
            >
              Instellingen
            </Link>
            <Link
              href={`${PAD}/nieuw`}
              className={knop}
              data-uitleg="Zet zelf een afspraak in de agenda, bijvoorbeeld na een telefoontje."
            >
              Afspraak inplannen
            </Link>
          </>
        }
      />

      <Meldingen ok={zoek.ok} fout={zoek.fout} />

      <nav aria-label="Weergave" className="flex flex-wrap gap-1 text-sm">
        {(
          [
            ["komend", "Komend"],
            ["voorbij", "Voorbij"],
            ["week", "Week"],
          ] as const
        ).map(([w, label]) => (
          <Link
            key={w}
            href={tabUrl(w, w === "week" ? {} : { status })}
            data-uitleg={
              w === "komend"
                ? "Afspraken die nog moeten komen."
                : w === "voorbij"
                  ? "Afspraken die al geweest zijn."
                  : "Een weekkalender met alle afspraken."
            }
            aria-current={weergave === w ? "page" : undefined}
            className={`rounded-full px-3 py-1.5 ${weergave === w ? "bg-accent-zacht font-medium text-accent" : "text-foreground/70 hover:bg-black/5 dark:hover:bg-white/5"}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {weergave === "week" ? <Week week={zoek.week} nu={nu} /> : <Lijst weergave={weergave} status={status} pagina={leesBladNummer(zoek.pagina)} nu={nu} />}
    </main>
  );
}

const LIJST_KOLOMMEN = "id, naam, email, start_op, eind_op, status, aanbetaling_cent, betaald_op, afspraak_soorten(naam)";

/** Afspraken voor de lijst met het gekozen filter en de vaste volgorde (komend: eerstvolgende eerst; voorbij: nieuwste eerst). */
function lijstQuery(weergave: "komend" | "voorbij", status: AfspraakStatus | undefined, nu: Date, tellen: "rijen" | "alleen") {
  let q = adminClient()
    .from("afspraken")
    .select(tellen === "alleen" ? "id" : LIJST_KOLOMMEN, { count: "exact", head: tellen === "alleen" });
  q =
    weergave === "komend"
      ? q.gte("eind_op", nu.toISOString()).order("start_op").order("id")
      : q.lt("eind_op", nu.toISOString()).order("start_op", { ascending: false }).order("id");
  if (status) q = q.eq("status", status);
  else if (weergave === "komend") q = q.neq("status", "geannuleerd");
  return q;
}

async function Lijst({
  weergave,
  status,
  pagina,
  nu,
}: {
  weergave: "komend" | "voorbij";
  status?: AfspraakStatus;
  pagina: number;
  nu: Date;
}) {
  const href = (p: number) => bladHref(PAD, { weergave, status }, p);
  const { van, tot } = bladBereik(pagina);
  const { data, error, count } = await lijstQuery(weergave, status, nu, "rijen").range(van, tot);
  const blad = splitsBlad((data ?? []) as unknown as LijstRij[], pagina);
  // Pagina bestaat niet (meer)? Dan naar de laatste pagina die wel bestaat.
  if (pagina > 1 && blad.rijen.length === 0) {
    const telling = await lijstQuery(weergave, status, nu, "alleen");
    if (!telling.error) redirect(href(aantalBladen(telling.count)));
  }
  const rijen = blad.rijen;
  const totaal = count ?? rijen.length;
  const paginas = aantalBladen(totaal);

  // Groeperen per Nederlandse dag. Een dag kan over twee pagina's lopen; de buren
  // van deze pagina vertellen of de dag al eerder begon of nog doorgaat.
  const perDag = groepeer(blad, (r) => naarAmsterdam(new Date(r.start_op)).datum);

  return (
    <section className="flex flex-col gap-4">
      <form className="flex flex-wrap items-center gap-2 text-sm" action={PAD}>
        <input type="hidden" name="weergave" value={weergave} />
        <label className="flex items-center gap-2">
          <span className={tekstZacht}>Status</span>
          <select name="status" defaultValue={status ?? ""} className="rounded-lg border border-black/15 bg-transparent px-2 py-1.5 dark:border-white/20">
            <option value="">{weergave === "komend" ? "Alle (behalve geannuleerd)" : "Alle"}</option>
            {AFSPRAAK_STATUSSEN.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <button className={knopSecundair} data-uitleg="Laat alleen afspraken met de gekozen status zien. Er verandert niets.">
          Filter
        </button>
      </form>

      {error && <p className={`text-sm ${tekstFout}`}>{databaseFoutTekst("De afspraken laden", error)}</p>}
      {!error && rijen.length === 0 && (
        <p className={`text-sm ${tekstZacht}`}>{weergave === "komend" ? "Geen komende afspraken." : "Geen afspraken gevonden."}</p>
      )}

      {perDag.map(({ sleutel: dag, rijen: lijst, vervolg, gaatDoor }) => (
        <div key={dag} className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold tracking-wide text-foreground/70 uppercase">
            {datumLabel(vanAmsterdam(dag, 720))}
            {vervolg && <span className="font-normal normal-case"> (vervolg van de vorige pagina)</span>}
          </h2>
          <ul className="flex flex-col gap-2">
            {lijst.map((r) => (
              <li key={r.id}>
                <Link
                  href={`${PAD}/${r.id}`}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-black/10 bg-kaart px-4 py-3 text-sm hover:border-accent/50 dark:border-white/15"
                >
                  <span className="flex min-w-0 items-baseline gap-3">
                    <span className="font-semibold tabular-nums">
                      {tijdLabel(r.start_op)}–{tijdLabel(r.eind_op)}
                    </span>
                    <span className="min-w-0 truncate">
                      {r.naam} <span className={tekstZacht}>· {soortNaam(r)}</span>
                    </span>
                  </span>
                  <StatusLabel status={r.status} />
                </Link>
              </li>
            ))}
          </ul>
          {gaatDoor && <p className={`text-xs ${tekstZacht}`}>Deze dag gaat verder op de volgende pagina.</p>}
        </div>
      ))}
      {!error && totaal > 0 && (
        <Bladeren totaal={totaal} pagina={pagina} paginas={paginas} href={href} enkel="afspraak" meer="afspraken" />
      )}
    </section>
  );
}

async function Week({ week, nu }: { week?: string; nu: Date }) {
  const maandag = maandagVan(week && leesDatum(week) ? week : vandaagAmsterdam(nu));
  const zondagNa = datumPlusDagen(maandag, 7);
  const van = vanAmsterdam(maandag, 0);
  const tot = vanAmsterdam(zondagNa, 0);
  const [res, beschikbaarheid, blokkades] = await Promise.all([
    adminClient()
      .from("afspraken")
      .select("id, naam, email, start_op, eind_op, status, aanbetaling_cent, betaald_op, afspraak_soorten(naam)")
      .gte("start_op", van.toISOString())
      .lt("start_op", tot.toISOString())
      .order("start_op"),
    haalBeschikbaarheid().catch(() => []),
    haalBlokkades(van, tot).catch(() => []),
  ]);
  const rijen = (res.data ?? []) as unknown as LijstRij[];
  const vandaag = vandaagAmsterdam(nu);
  const dagen = Array.from({ length: 7 }, (_, i) => datumPlusDagen(maandag, i));

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">
          Week van {datumKortLabel(vanAmsterdam(maandag, 720))} t/m {datumKortLabel(vanAmsterdam(datumPlusDagen(maandag, 6), 720))}
        </h2>
        <div className="flex gap-2 text-sm">
          <Link href={tabUrl("week", { week: datumPlusDagen(maandag, -7) })} className={knopSecundair} aria-label="Vorige week">
            ‹ Vorige
          </Link>
          <Link href={tabUrl("week")} className={knopSecundair}>
            Deze week
          </Link>
          <Link href={tabUrl("week", { week: datumPlusDagen(maandag, 7) })} className={knopSecundair} aria-label="Volgende week">
            Volgende ›
          </Link>
        </div>
      </div>
      {res.error && <p className={`text-sm ${tekstFout}`}>{databaseFoutTekst("De afspraken laden", res.error)}</p>}
      <div className="grid gap-3 md:grid-cols-7 md:gap-2">
        {dagen.map((dag) => {
          const middag = vanAmsterdam(dag, 720);
          const open = vensters(beschikbaarheid, dag);
          const dagVan = vanAmsterdam(dag, 0).getTime();
          const dagTot = vanAmsterdam(datumPlusDagen(dag, 1), 0).getTime();
          const geblokt = blokkades.filter((b) => Date.parse(b.van) < dagTot && dagVan < Date.parse(b.tot));
          const lijst = rijen.filter((r) => naarAmsterdam(new Date(r.start_op)).datum === dag);
          return (
            <div
              key={dag}
              className={`${kaart} min-h-24 !gap-2 !p-3 ${dag === vandaag ? "!border-accent/60" : ""} ${geblokt.length ? "bg-black/[0.03] dark:bg-white/[0.03]" : ""}`}
            >
              {/* Vandaag: niet alleen een kleur, ook het woord, zodat het ook zonder kleur(zien) opvalt. */}
              <p className={`text-sm font-semibold first-letter:uppercase ${dag === vandaag ? "text-accent" : ""}`}>
                {datumKortLabel(middag)}
                {dag === vandaag && <span className="ml-1.5 text-xs font-normal">(vandaag)</span>}
              </p>
              {open.length > 0 && (
                <p className={`text-xs ${tekstZacht}`}>
                  Open {open.map((o) => `${tijdLabel(new Date(o.van))}–${tijdLabel(new Date(o.tot))}`).join(", ")}
                </p>
              )}
              {geblokt.map((b) => (
                <p key={b.id} className="rounded bg-black/5 px-2 py-1 text-xs dark:bg-white/10">
                  Geblokkeerd{b.reden ? `: ${b.reden}` : ""}
                </p>
              ))}
              <ul className="flex flex-col gap-1.5">
                {lijst.map((r) => (
                  <li key={r.id}>
                    <Link href={`${PAD}/${r.id}`} className="flex flex-col gap-0.5 rounded-lg bg-accent-zacht/60 px-2 py-1.5 text-xs hover:bg-accent-zacht">
                      <span className="font-semibold tabular-nums">
                        {tijdLabel(r.start_op)}–{tijdLabel(r.eind_op)}
                      </span>
                      <span className={`truncate ${r.status === "geannuleerd" ? "line-through opacity-60" : ""}`}>{r.naam}</span>
                      <span className="truncate opacity-70">{soortNaam(r)}</span>
                      {r.status !== "bevestigd" && (
                        <span>
                          <StatusLabel status={r.status} />
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
              {!lijst.length && !open.length && !geblokt.length && <p className={`text-xs ${tekstZacht}`}>—</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
