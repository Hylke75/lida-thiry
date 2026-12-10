import Link from "next/link";
import type { ReactNode } from "react";
import { vereisBeheerder } from "@/lib/admin-auth";
import { alleDoorverwijzingen } from "@/lib/doorverwijzingen/beheer";
import { bestemmingsPad, filterDoorverwijzingen, vanInLus, type DoorverwijzingRij } from "@/lib/doorverwijzingen/regels";
import { AdminNav, Melding } from "../AdminNav";
import { verwijderDoorverwijzing } from "./acties";
import { DoorverwijzingFormulier } from "./Formulier";
import { ImportDoorverwijzingen } from "./Import";
import { TestAdres } from "./TestAdres";
import { badge, invoer, kaart, knopKlein, tekstZacht, toon } from "@/components/admin/stijl";
import { datum } from "@/lib/datum";
import { AdminKop } from "@/components/admin/AdminKop";
import { MetUitleg, UitlegIcoon } from "@/components/admin/Uitleg";
import { WachtKnop } from "@/components/admin/WachtKnop";
import { laadFoutTekst } from "@/components/admin/editor/foutmelding";

const PAD = "/admin/doorverwijzingen";

export const dynamic = "force-dynamic";

const MAX_TONEN = 300;

type Zoek = Promise<{ q?: string; bewerk?: string; ok?: string; fout?: string }>;

function Badge({ children, kleur }: { children: ReactNode; kleur: string }) {
  return <span className={`${badge} ${kleur}`}>{children}</span>;
}

const { grijs: GRIJS, blauw: BLAUW, rood: ROOD, amber: AMBER } = toon;

export default async function DoorverwijzingenPage({ searchParams }: { searchParams: Zoek }) {
  await vereisBeheerder("doorverwijzingen");
  const { q = "", bewerk, ok, fout } = await searchParams;

  let rijen: DoorverwijzingRij[] = [];
  let laadFout: string | null = null;
  try {
    rijen = await alleDoorverwijzingen();
  } catch (e) {
    laadFout = laadFoutTekst("De doorverwijzingen", e);
  }
  const lus = vanInLus(rijen);
  const vanSet = new Set(rijen.map((r) => r.van));
  const gefilterd = filterDoorverwijzingen(rijen, q);
  const bewerkRij = bewerk ? rijen.find((r) => r.id === bewerk) : undefined;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 p-4 sm:p-8">
      {/* Cast: de link "Doorverwijzingen" komt in het menu onder Website. */}
      <AdminNav actief="/admin/doorverwijzingen" />
      <AdminKop
        titel="Doorverwijzingen"
        beschrijving="Stuur bezoekers van een oud adres automatisch door naar een nieuw adres, bijvoorbeeld na het hernoemen van een pagina of bij een verhuisde website. Verandert het webadres van een gepubliceerde pagina, blogbericht of nieuwsbriefpagina, dan wordt de doorverwijzing automatisch gemaakt."
      >
        <p className={`text-xs ${tekstZacht}`}>
          Wijzigingen kunnen tot een minuut duren voordat ze overal op de website werken. Een doorverwijzing gaat vóór een pagina die op hetzelfde
          adres staat.
        </p>
      </AdminKop>

      {ok && <Melding soort="ok">{ok}</Melding>}
      {fout && <Melding soort="fout">{fout}</Melding>}
      {laadFout && <Melding soort="fout">{laadFout}</Melding>}

      <section className={kaart}>
        <h2 className="text-lg font-semibold">
          {bewerkRij ? "Doorverwijzing aanpassen" : "Nieuwe doorverwijzing"}
          <UitlegIcoon tekst="Bezoekers van een oud webadres komen dan vanzelf op een nieuwe pagina. Zo krijgen ze geen foutpagina." />
        </h2>
        <DoorverwijzingFormulier
          key={bewerkRij?.id ?? "nieuw"}
          waarden={
            bewerkRij
              ? { id: bewerkRij.id, van: bewerkRij.van, naar: bewerkRij.naar, permanent: bewerkRij.permanent, automatisch: bewerkRij.automatisch }
              : undefined
          }
        />
      </section>

      <section className={kaart}>
        <h2 className="text-lg font-semibold">
          Test een adres
          <UitlegIcoon tekst="Probeer een adres uit. Je ziet waar een bezoeker dan terechtkomt. Er verandert niets." />
        </h2>
        <p className={`text-sm ${tekstZacht}`}>Zie wat er gebeurt als iemand dit adres bezoekt (met de doorverwijzingen zoals ze nu zijn opgeslagen).</p>
        <TestAdres />
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={`text-sm font-semibold uppercase tracking-wide ${tekstZacht}`}>
            {q ? `${gefilterd.length} van ${rijen.length}` : `Alle doorverwijzingen (${rijen.length})`}
          </h2>
          <a
            href={`${PAD}/export`}
            className={knopKlein}
            data-uitleg="Download alle doorverwijzingen als lijstje, bijvoorbeeld voor Excel. Er verandert niets."
          >
            CSV exporteren
          </a>
        </div>
        <form className="flex flex-wrap gap-2" role="search">
          <input name="q" defaultValue={q} placeholder="Zoek op oud of nieuw adres" aria-label="Zoeken" className={`${invoer} flex-1`} />
          <button className={knopKlein} data-uitleg="Laat alleen doorverwijzingen zien met dit woord in het adres.">
            Zoeken
          </button>
          {q && (
            <Link href={PAD} className="self-center text-xs underline underline-offset-4" data-uitleg="Laat weer alles zien.">
              Wissen
            </Link>
          )}
        </form>

        {gefilterd.length === 0 ? (
          <p className={`text-sm ${tekstZacht}`}>{q
              ? "Geen doorverwijzingen gevonden. Probeer een ander stukje van het adres, of klik op Wissen."
              : "Nog geen doorverwijzingen. Maak er bovenaan een, of zet er veel tegelijk in met CSV importeren hieronder."}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {gefilterd.slice(0, MAX_TONEN).map((r) => {
              const verder = bestemmingsPad(r.naar);
              const keten = verder !== null && vanSet.has(verder);
              return (
                <li
                  key={r.id}
                  className="flex flex-col gap-2 rounded-lg border border-black/10 bg-kaart px-4 py-3 text-sm dark:border-white/15 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="flex flex-wrap items-baseline gap-x-2 font-mono">
                      <span className="break-all font-medium">{r.van}</span>
                      <span aria-hidden className={tekstZacht}>
                        →
                      </span>
                      <span className="sr-only">naar</span>
                      <span className="break-all">{r.naar}</span>
                    </span>
                    <span className={`flex flex-wrap items-center gap-2 text-xs ${tekstZacht}`}>
                      <MetUitleg
                        tekst={
                          r.permanent
                            ? "Voor altijd. Google onthoudt dan het nieuwe adres."
                            : "Voor even, bijvoorbeeld tijdens een actie. Google houdt het oude adres."
                        }
                      >
                        <Badge kleur={r.permanent ? GRIJS : AMBER}>{r.permanent ? "Permanent" : "Tijdelijk"}</Badge>
                      </MetUitleg>
                      {r.automatisch && (
                        <MetUitleg tekst="Vanzelf gemaakt toen je het webadres van een pagina of bericht veranderde.">
                          <Badge kleur={BLAUW}>Automatisch</Badge>
                        </MetUitleg>
                      )}
                      {lus.has(r.van) && (
                        <MetUitleg tekst="Deze adressen sturen elkaar in een rondje door. Bezoekers komen nergens. Pas er een aan.">
                          <Badge kleur={ROOD}>Rondje: werkt niet</Badge>
                        </MetUitleg>
                      )}
                      {!lus.has(r.van) && keten && (
                        <MetUitleg tekst="Het nieuwe adres stuurt ook weer door. Verwijs liever meteen naar het laatste adres.">
                          <Badge kleur={AMBER}>Verwijst door naar een doorverwijzing</Badge>
                        </MetUitleg>
                      )}
                      <span>
                        {r.aantal_gebruikt === 1 ? "1 keer gebruikt" : `${r.aantal_gebruikt.toLocaleString("nl-NL")} keer gebruikt`}
                        {r.laatst_gebruikt_op ? `, laatst ${datum(r.laatst_gebruikt_op)}` : ""}
                      </span>
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <Link
                      href={`${PAD}?bewerk=${r.id}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                      className={knopKlein}
                      data-uitleg="Open deze doorverwijzing bovenaan, om hem te veranderen."
                    >
                      Aanpassen
                    </Link>
                    <form action={verwijderDoorverwijzing}>
                      <input type="hidden" name="id" value={r.id} />
                      <WachtKnop
                        bevestiging={`De doorverwijzing vanaf ${r.van} weghalen? Het oude adres stuurt dan niet meer door.`}
                        bezig="Bezig…"
                        className={`${knopKlein} border-red-300 text-red-700 dark:border-red-800 dark:text-red-300`}
                        data-uitleg="Haalt deze doorverwijzing weg. Je krijgt eerst nog een vraag. Het oude adres stuurt dan niet meer door."
                      >
                        Verwijderen
                      </WachtKnop>
                    </form>
                  </span>
                </li>
              );
            })}
            {gefilterd.length > MAX_TONEN && (
              <li className={`text-xs ${tekstZacht}`}>
                Er worden {MAX_TONEN} van de {gefilterd.length} getoond. Zoek om de lijst te verkleinen.
              </li>
            )}
          </ul>
        )}
      </section>

      <section className={kaart}>
        <h2 className="text-lg font-semibold">
          CSV importeren
          <UitlegIcoon tekst="Zet veel doorverwijzingen tegelijk erin, uit een lijstje van Excel. Handig bij een verhuisde website." />
        </h2>
        <ImportDoorverwijzingen />
      </section>
    </main>
  );
}
