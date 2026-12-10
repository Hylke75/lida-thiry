import Link from "next/link";
import { vereisBeheerder } from "@/lib/admin-auth";
import { adminClient } from "@/lib/supabase/admin";
import { toonDatumTijd } from "@/lib/datum";
import { menuLabel, type Pagina } from "@/lib/paginas/beheer";
import { alsBoom } from "@/lib/paginas/boom";
import { STARTPAGINAS } from "@/lib/paginas/sjablonen";
import { Melding } from "../AdminNav";
import { VerwijderdMelding } from "../versies/prullenbak/VerwijderdMelding";
import { VerwijderKnop } from "../nieuwsbrief/_editor/VerwijderKnop";
import { VerzendKnop } from "../berichten/Knoppen";
import { laadFoutTekst } from "@/components/admin/editor/foutmelding";
import { StatusBadge } from "./_editor/onderdelen";
import { PaginaKop } from "./_editor/PaginaKop";
import { dupliceerPagina, maakStartpagina, nieuwePagina, verplaatsPagina, verwijderPagina } from "./acties";
import { kaart, knop, knopKlein, knopSecundair, tekstZacht } from "@/components/admin/stijl";
import { AdminKop } from "@/components/admin/AdminKop";
import { MetUitleg, UitlegIcoon } from "@/components/admin/Uitleg";
import { heeftRecht } from "@/lib/rollen";
import { OudePaginaOvernemen } from "./OudePaginaOvernemen";

export const dynamic = "force-dynamic";
/** Pagina's van de oude website overnemen (een server-actie op deze pagina) kan even duren. */
export const maxDuration = 300;

const FOUTEN: Record<string, string> = {
  aanmaken: "De pagina kon niet worden aangemaakt. Probeer het opnieuw.",
  sjabloon: "Deze startpagina bestaat niet. Kies een van de startpagina's onderaan deze pagina.",
  dupliceren: "Dupliceren is niet gelukt. Probeer het opnieuw.",
  verwijderen: "Verwijderen is niet gelukt. Misschien was de pagina al verwijderd.",
  volgorde: "De volgorde kon niet worden aangepast. Probeer het opnieuw.",
  onbekend: "Deze pagina bestaat niet (meer).",
};

type Rij = Pick<Pagina, "id" | "slug" | "titel" | "status" | "in_menu" | "in_footer" | "menu_label" | "volgorde" | "bijgewerkt_op" | "hoofdpagina_id">;

/** Zoals het menu: volgorde, dan de naam in het menu. */
const opMenuVolgorde = (a: Rij, b: Rij) => a.volgorde - b.volgorde || menuLabel(a).localeCompare(menuLabel(b), "nl");

function Plek({ aan, label }: { aan: boolean; label: string }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs ${aan ? "bg-accent-zacht font-medium text-accent" : "bg-black/[0.03] text-black/40 line-through dark:bg-white/5 dark:text-white/40"}`}
    >
      {label}
    </span>
  );
}

export default async function PaginasOverzicht({ searchParams }: { searchParams: Promise<{ fout?: string; verwijderd?: string; terug?: string }> }) {
  const ik = await vereisBeheerder("paginas");
  const sp = await searchParams;
  const { data, error } = await adminClient()
    .from("paginas")
    .select("id, slug, titel, status, in_menu, in_footer, menu_label, volgorde, bijgewerkt_op, hoofdpagina_id")
    .limit(500);
  // Als boom: onderliggende pagina's ingesprongen onder hun hoofdpagina.
  const boom = alsBoom((data ?? []) as Rij[], opMenuVolgorde);
  const paginas = boom.map((b) => b.pagina);
  const titelVan = new Map(paginas.map((p) => [p.id, p.titel]));
  /** Eerste en laatste onder dezelfde hoofdpagina (voor de knoppen ↑ en ↓). */
  const groepVan = (i: number) => {
    const { pagina, diepte } = boom[i];
    const zelfdeGroep = (j: number) => boom[j].diepte === diepte && (diepte === 0 || boom[j].pagina.hoofdpagina_id === pagina.hoofdpagina_id);
    let eerste = true;
    for (let j = i - 1; j >= 0 && boom[j].diepte >= diepte; j--) if (zelfdeGroep(j)) eerste = false;
    let laatste = true;
    for (let j = i + 1; j < boom.length && boom[j].diepte >= diepte; j++) if (zelfdeGroep(j)) laatste = false;
    return { eerste, laatste };
  };
  const bestaand = new Set(paginas.map((p) => p.slug));
  const startpaginas = STARTPAGINAS.filter((s) => !bestaand.has(s.pagina.slug));

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <PaginaKop pad={[{ label: "Overzicht" }]} />
      <AdminKop
        titel={<>Pagina&apos;s</>}
        beschrijving={<>Vaste pagina&apos;s op je website, zoals &quot;Over mij&quot; en &quot;Contact&quot;, met hun plek in het menu en de footer.</>}
        acties={
          <>
            <Link
              href="/admin/versies/prullenbak"
              className={knopSecundair}
              data-uitleg="Hier staan pagina's die je hebt weggegooid. Je kunt ze daar terugzetten."
            >
              Prullenbak
            </Link>
            <form action={nieuwePagina}>
              <VerzendKnop
                bezig="Bezig…"
                className={knop}
                data-uitleg="Maakt een lege pagina. Bezoekers zien hem pas als je op Publiceren klikt."
              >
                + Nieuwe pagina
              </VerzendKnop>
            </form>
          </>
        }
      />

      {sp.fout && <Melding soort="fout">{FOUTEN[sp.fout] ?? "Er ging iets mis. Probeer het nog een keer."}</Melding>}
      {sp.verwijderd && <VerwijderdMelding soort="pagina" terug={sp.terug} />}
      {error && <Melding soort="fout">{laadFoutTekst("De pagina's", error)}</Melding>}

      {paginas.length === 0 && !error && (
        <p className={`rounded-2xl border border-dashed border-black/15 px-5 py-8 text-center text-sm dark:border-white/20 ${tekstZacht}`}>
          Nog geen pagina&apos;s. Begin met een van de startpagina&apos;s hieronder, of klik op <strong>Nieuwe pagina</strong>.
        </p>
      )}

      {paginas.length > 0 && (
        <ol className="flex flex-col gap-3">
          {boom.map(({ pagina: p, diepte }, i) => {
            const { eerste, laatste } = groepVan(i);
            return (
            <li
              key={p.id}
              className={`${kaart} ${diepte > 0 ? "border-l-4 border-l-accent/30" : ""}`}
              style={diepte > 0 ? { marginLeft: `${Math.min(diepte, 3) * 1.5}rem` } : undefined}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 flex-col gap-0.5">
                  {diepte > 0 && p.hoofdpagina_id && (
                    <p className={`text-xs ${tekstZacht}`}>
                      <span aria-hidden="true">↳ </span>onder ‘{titelVan.get(p.hoofdpagina_id)}’
                    </p>
                  )}
                  <Link href={`/admin/paginas/${p.id}`} className="break-words font-medium hover:text-accent hover:underline">
                    {p.titel}
                  </Link>
                  <p className={`break-all text-xs ${tekstZacht}`}>/{p.slug}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <MetUitleg tekst="Gekleurd: deze pagina staat in het menu bovenaan de website. Doorgestreept: niet.">
                    <Plek aan={p.in_menu} label="Menu" />
                  </MetUitleg>
                  <MetUitleg tekst="Gekleurd: deze pagina staat in de strook onderaan de website. Doorgestreept: niet.">
                    <Plek aan={p.in_footer} label="Footer" />
                  </MetUitleg>
                  <MetUitleg tekst="Online: bezoekers kunnen de pagina zien. Concept: alleen jij ziet hem.">
                    <StatusBadge status={p.status} />
                  </MetUitleg>
                </div>
              </div>
              <p className={`text-xs ${tekstZacht}`}>
                Volgorde {p.volgorde}
                {p.in_menu && p.menu_label.trim() && <> · in het menu als &quot;{menuLabel(p)}&quot;</>} · bijgewerkt {toonDatumTijd(p.bijgewerkt_op)}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <form action={verplaatsPagina}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="richting" value="omhoog" />
                  <VerzendKnop
                    bezig="…"
                    className={knopKlein}
                    disabled={eerste}
                    aria-label={`${p.titel} eerder in het menu zetten`}
                    data-uitleg="Zet deze pagina eerder in het menu en de strook onderaan. Dat zie je meteen op de site."
                  >
                    ↑
                  </VerzendKnop>
                </form>
                <form action={verplaatsPagina}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="richting" value="omlaag" />
                  <VerzendKnop
                    bezig="…"
                    className={knopKlein}
                    disabled={laatste}
                    aria-label={`${p.titel} later in het menu zetten`}
                    data-uitleg="Zet deze pagina later in het menu en de strook onderaan. Dat zie je meteen op de site."
                  >
                    ↓
                  </VerzendKnop>
                </form>
                <Link href={`/admin/paginas/${p.id}`} className={knopKlein} data-uitleg="Open de pagina om de tekst, foto en plek in het menu te veranderen.">
                  Bewerken
                </Link>
                {p.status === "gepubliceerd" ? (
                  <a
                    href={`/${p.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={knopKlein}
                    data-uitleg="Opent de pagina op je website in een nieuw tabblad. Zo zien bezoekers hem."
                  >
                    Bekijken ↗
                  </a>
                ) : (
                  <Link
                    href={`/admin/paginas/${p.id}/voorbeeld`}
                    className={knopKlein}
                    data-uitleg="Kijk hoe de pagina eruit gaat zien. Alleen jij ziet dit."
                  >
                    Voorbeeld
                  </Link>
                )}
                <form action={dupliceerPagina}>
                  <input type="hidden" name="id" value={p.id} />
                  <VerzendKnop
                    bezig="Bezig…"
                    className={knopKlein}
                    data-uitleg="Maakt een kopie als concept. De echte pagina verandert niet."
                  >
                    Dupliceren
                  </VerzendKnop>
                </form>
                <VerwijderKnop
                  uitleg="Haalt de pagina weg van de website. Hij gaat naar de prullenbak; daar kun je hem terugzetten."
                  terugTeZetten
                  id={p.id}
                  naam={p.titel}
                  actie={verwijderPagina}
                  extra={p.status === "gepubliceerd" ? "De pagina verdwijnt ook van je website en uit het menu." : undefined}
                />
              </div>
            </li>
            );
          })}
        </ol>
      )}

      <OudePaginaOvernemen magReviews={heeftRecht(ik.rol, "reviews")} />

      {startpaginas.length > 0 && !error && (
        <section className={kaart}>
          <div>
            <h2 className="text-lg font-semibold">
              Startpagina&apos;s
              <UitlegIcoon tekst="Kant-en-klare pagina's met een begin van de tekst. Jij vult ze verder aan." />
            </h2>
            <p className={`text-sm ${tekstZacht}`}>
              Maak met één klik een concept met een opzet die je zelf aanvult. Plekken met [aan te vullen: …] vul je in met je eigen gegevens; pas
              daarna kun je publiceren.
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {startpaginas.map((s) => (
              <li key={s.sleutel} className="flex flex-col gap-2 rounded-xl border border-black/10 p-4 dark:border-white/15">
                <p className="font-medium">{s.pagina.titel}</p>
                <p className={`flex-1 text-sm ${tekstZacht}`}>{s.omschrijving}</p>
                <form action={maakStartpagina}>
                  <input type="hidden" name="sjabloon" value={s.sleutel} />
                  <VerzendKnop
                    bezig="Bezig met aanmaken…"
                    className={knopSecundair}
                    data-uitleg="Maakt deze pagina voor je klaar. Bezoekers zien hem pas na Publiceren."
                  >
                    Aanmaken als concept
                  </VerzendKnop>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
