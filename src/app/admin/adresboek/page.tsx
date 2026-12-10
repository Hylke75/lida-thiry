import Link from "next/link";
import { vereisBeheerder } from "@/lib/admin-auth";
import { RELATIE_BRON_LABEL, RELATIE_BRONNEN, type Relatie } from "@/lib/relaties/regels";
import { alleRelaties, haalKoppelingen } from "@/lib/relaties/beheer";
import {
  filterRelaties,
  GEEN_KOPPELINGEN,
  heeftFilter,
  kenmerken,
  leesRelatieFilter,
  PER_PAGINA,
  relatieFilterQuery,
  SORTERING_LABEL,
  SORTERINGEN,
  sorteerRelaties,
  tagsInGebruik,
  telRelaties,
  weergaveNaam,
  type RelatieFilter,
} from "@/lib/relaties/zoeken";
import { AdminNav, Melding } from "../AdminNav";
import { SelecteerAlles } from "../nieuwsbrief/contacten/Invoer";
import { bulkActie } from "./acties";
import { ExporteerSelectie } from "./Knoppen";
import { Badges, PAD } from "./ui";
import { Paginering } from "@/components/admin/Paginering";
import { invoer, knop, knopGevaarKlein, knopKlein, tekstZacht } from "@/components/admin/stijl";
import { AdminKop } from "@/components/admin/AdminKop";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { WachtKnop } from "@/components/admin/WachtKnop";

export const dynamic = "force-dynamic";

const JA_NEE_FILTERS = [
  { veld: "klant", label: "Klant", ja: "Klant (betaald)", nee: "Geen klant" },
  { veld: "nieuwsbrief", label: "Nieuwsbrief", ja: "Op de nieuwsbrief", nee: "Niet op de nieuwsbrief" },
  { veld: "bericht", label: "Bericht", ja: "Stuurde een bericht", nee: "Geen bericht" },
] as const;

export default async function AdresboekPagina({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await vereisBeheerder("adresboek");
  const zoek = await searchParams;
  const filter = leesRelatieFilter(zoek);
  const ok = typeof zoek.ok === "string" ? zoek.ok : null;
  const fout = typeof zoek.fout === "string" ? zoek.fout : null;

  let relaties: Relatie[] = [];
  let koppelingen = GEEN_KOPPELINGEN;
  let laadFout: string | null = null;
  try {
    [relaties, koppelingen] = await Promise.all([alleRelaties(), haalKoppelingen()]);
  } catch (e) {
    console.error("Adresboek laden mislukt", e);
    laadFout = "Het adresboek laden is niet gelukt. Ververs de pagina. Lukt het weer niet? Vraag dan om hulp.";
  }

  const tellingen = telRelaties(relaties, koppelingen);
  const tags = tagsInGebruik(relaties);
  const gevonden = sorteerRelaties(filterRelaties(relaties, filter, koppelingen), filter.sort);
  const totaal = gevonden.length;
  const paginas = Math.max(1, Math.ceil(totaal / PER_PAGINA));
  const pagina = Math.min(filter.pagina, paginas);
  const zichtbaar = gevonden.slice((pagina - 1) * PER_PAGINA, pagina * PER_PAGINA);
  const gefilterd = heeftFilter(filter);
  const huidig = `${PAD}${relatieFilterQuery({ ...filter, pagina }) ? `?${relatieFilterQuery({ ...filter, pagina })}` : ""}`;
  const link = (wijziging: Partial<RelatieFilter & { pagina: number }>) => {
    const q = relatieFilterQuery({ ...filter, pagina: 1, ...wijziging });
    return q ? `${PAD}?${q}` : PAD;
  };
  const exportQuery = relatieFilterQuery({ ...filter, pagina: undefined });

  const tegels = [
    { label: "Totaal", getal: tellingen.totaal, href: PAD, actief: !gefilterd },
    { label: "Klanten", getal: tellingen.klant, href: link({ klant: filter.klant === "ja" ? undefined : "ja" }), actief: filter.klant === "ja" },
    {
      label: "Nieuwsbrief",
      getal: tellingen.nieuwsbrief,
      href: link({ nieuwsbrief: filter.nieuwsbrief === "ja" ? undefined : "ja" }),
      actief: filter.nieuwsbrief === "ja",
    },
    { label: "Stuurden een bericht", getal: tellingen.bericht, href: link({ bericht: filter.bericht === "ja" ? undefined : "ja" }), actief: filter.bericht === "ja" },
  ];

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <AdminNav actief="/admin/adresboek" />
      <AdminKop
        titel="Adresboek"
        beschrijving="Iedereen die besteld heeft, op de nieuwsbrief staat of contact opnam, op één plek."
        acties={
          <>
            <Link href={`${PAD}/nieuw`} className={knop} data-uitleg="Zet zelf iemand in je adresboek. Die persoon krijgt geen mail.">
              Nieuwe relatie
            </Link>
            <Link
              href={`${PAD}/dubbel`}
              className={knopKlein}
              data-uitleg="Zoek mensen die twee keer in je adresboek staan. Je kunt ze dan samenvoegen."
            >
              Dubbelen zoeken
            </Link>
            <Link
              href={`${PAD}/import`}
              className={knopKlein}
              data-uitleg="Zet in één keer veel mensen in je adresboek vanuit een lijst uit Excel. Niemand krijgt een mail."
            >
              CSV importeren
            </Link>
            <a
              href={`${PAD}/export${exportQuery ? `?${exportQuery}` : ""}`}
              className={knopKlein}
              data-uitleg="Download de mensen uit je adresboek als lijst voor Excel. Er verandert niets."
            >
              CSV exporteren{gefilterd ? " (huidig filter)" : ""}
            </a>
          </>
        }
      />

      {ok && <Melding soort="ok">{ok}</Melding>}
      {(fout || laadFout) && <Melding soort="fout">{fout ?? laadFout}</Melding>}

      <nav aria-label="Aantallen" className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        {tegels.map((t) => (
          <Link
            key={t.label}
            href={t.href}
            aria-current={t.actief ? "true" : undefined}
            data-uitleg="Klik om alleen deze groep mensen te zien."
            className={`flex flex-col rounded-lg border px-3 py-2 ${
              t.actief ? "border-accent/50 bg-accent-zacht" : "border-black/10 bg-kaart hover:border-accent/30 dark:border-white/15"
            }`}
          >
            <span className="text-xl font-semibold tabular-nums">{t.getal}</span>
            <span className={tekstZacht}>{t.label}</span>
          </Link>
        ))}
      </nav>

      <form action={PAD} method="get" className="grid grid-cols-2 gap-2 lg:grid-cols-[2fr_repeat(6,minmax(0,1fr))_auto]">
        <input
          name="q"
          defaultValue={filter.q}
          type="search"
          placeholder="Zoek op naam, e-mail, telefoon, plaats of bedrijf"
          aria-label="Zoeken"
          className={`${invoer} col-span-2 lg:col-span-1`}
        />
        <select name="tag" defaultValue={filter.tag ?? ""} aria-label="Tag" className={invoer}>
          <option value="">Alle tags</option>
          {tags.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select name="bron" defaultValue={filter.bron ?? ""} aria-label="Bron" className={invoer}>
          <option value="">Alle bronnen</option>
          {RELATIE_BRONNEN.map((b) => (
            <option key={b} value={b}>
              {RELATIE_BRON_LABEL[b]}
            </option>
          ))}
        </select>
        {JA_NEE_FILTERS.map((j) => (
          <select key={j.veld} name={j.veld} defaultValue={filter[j.veld] ?? ""} aria-label={j.label} className={invoer}>
            <option value="">{j.label}: alle</option>
            <option value="ja">{j.ja}</option>
            <option value="nee">{j.nee}</option>
          </select>
        ))}
        <select name="sort" defaultValue={filter.sort ?? "naam"} aria-label="Sorteren" className={invoer}>
          {SORTERINGEN.map((s) => (
            <option key={s} value={s}>
              {SORTERING_LABEL[s]}
            </option>
          ))}
        </select>
        <button
          className={`${knop} col-span-2 lg:col-span-1`}
          data-uitleg="Laat alleen mensen zien die passen bij wat je typte of koos. Er verandert niets."
        >
          Zoeken
        </button>
      </form>
      <p className={`-mt-3 text-sm ${tekstZacht}`}>
        {totaal} relatie{totaal === 1 ? "" : "s"}
        {gefilterd && (
          <>
            {" "}gevonden ·{" "}
            <Link href={filter.sort ? `${PAD}?sort=${filter.sort}` : PAD} className="underline underline-offset-4">
              filter wissen
            </Link>
          </>
        )}
      </p>

      <form action={bulkActie} className="flex flex-col gap-3">
        <input type="hidden" name="terug" value={huidig} />
        {zichtbaar.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-black/10 bg-kaart p-3 text-sm dark:border-white/15">
            <label className="flex items-center gap-2">
              <SelecteerAlles />
              <span>Alles op deze pagina</span>
            </label>
            <span className={tekstZacht}>·</span>
            <span className={tekstZacht}>
              Met selectie:
              <UitlegIcoon tekst="Vink mensen aan in de lijst. Met de knoppen hiernaast doe je iets met al die mensen tegelijk." />
            </span>
            <input name="tag" list="adresboek-tags" placeholder="tag" aria-label="Tag voor de selectie" className={`${invoer} w-28 py-1`} />
            <datalist id="adresboek-tags">
              {tags.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            <WachtKnop
              name="actie"
              value="tag_toevoegen"
              className={knopKlein}
              data-uitleg="Geeft alle aangevinkte mensen het label dat je links typte. Zij merken niets."
            >
              Tag toevoegen
            </WachtKnop>
            <WachtKnop
              name="actie"
              value="tag_verwijderen"
              className={knopKlein}
              data-uitleg="Haalt het label dat je links typte weg bij alle aangevinkte mensen."
            >
              Tag weghalen
            </WachtKnop>
            <WachtKnop
              name="actie"
              value="nieuwsbrief"
              bezig="Aanmelden…"
              bevestiging="De geselecteerde mensen aanmelden voor de nieuwsbrief? Doe dit alleen als ze daar toestemming voor gaven. Hun tags uit het adresboek gaan mee. Wie zich eerder afmeldde, wordt niet aangemeld."
              className={knopKlein}
              data-uitleg="Zet de aangevinkte mensen op de nieuwsbrieflijst, met hun tags, zodat je ze een campagne kunt sturen. Alleen met hun toestemming."
            >
              Aanmelden voor nieuwsbrief
            </WachtKnop>
            <ExporteerSelectie className={knopKlein} />
            <WachtKnop
              name="actie"
              value="verwijderen"
              bezig="Verwijderen…"
              bevestiging="De geselecteerde relaties uit het adresboek verwijderen? Bestellingen, nieuwsbriefcontacten en berichten blijven bestaan. Dit kan niet ongedaan worden gemaakt."
              className={knopGevaarKlein}
              data-uitleg="Haalt de aangevinkte mensen uit je adresboek. Hun bestellingen en berichten blijven bestaan."
            >
              Verwijderen
            </WachtKnop>
          </div>
        )}

        {zichtbaar.length === 0 ? (
          <p className={`text-sm ${tekstZacht}`}>
            {gefilterd ? (
              <>
                Niemand gevonden met deze zoekopdracht. Probeer een ander woord, of{" "}
                <Link href={filter.sort ? `${PAD}?sort=${filter.sort}` : PAD} className="underline underline-offset-4">
                  wis het filter
                </Link>
                .
              </>
            ) : (
              <>
                Het adresboek is nog leeg.{" "}
                <Link href={`${PAD}/nieuw`} className="underline underline-offset-4">
                  Voeg iemand toe
                </Link>{" "}
                of{" "}
                <Link href={`${PAD}/import`} className="underline underline-offset-4">
                  zet een lijst uit Excel erin
                </Link>
                .
              </>
            )}
          </p>
        ) : (
          <div className="rounded-lg border border-black/10 bg-kaart dark:border-white/15">
            <div
              aria-hidden
              className={`hidden gap-3 border-b border-black/10 px-3 py-2 text-xs uppercase tracking-wide md:grid md:grid-cols-[1rem_minmax(0,1.3fr)_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1.2fr)] dark:border-white/15 ${tekstZacht}`}
            >
              <span />
              <span>Naam</span>
              <span>E-mail</span>
              <span>Telefoon</span>
              <span>Plaats</span>
              <span>Tags</span>
            </div>
            <ul className="flex flex-col divide-y divide-black/5 dark:divide-white/10">
              {zichtbaar.map((r) => (
                <li
                  key={r.id}
                  className="grid grid-cols-[1rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1 px-3 py-2.5 text-sm md:grid-cols-[1rem_minmax(0,1.3fr)_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1.2fr)]"
                >
                  <input type="checkbox" name="id" value={r.id} aria-label={`Selecteer ${weergaveNaam(r)}`} className="mt-1 accent-accent" />
                  <span className="flex min-w-0 flex-col gap-1">
                    <Link href={`${PAD}/${r.id}`} className="break-words font-medium hover:text-accent hover:underline">
                      {weergaveNaam(r)}
                    </Link>
                    {r.bedrijf && weergaveNaam(r) !== r.bedrijf && <span className={`text-xs ${tekstZacht}`}>{r.bedrijf}</span>}
                    <Badges k={kenmerken(r, koppelingen)} />
                  </span>
                  <span className={`col-start-2 min-w-0 break-all md:col-start-auto ${tekstZacht}`}>{r.email ?? "—"}</span>
                  <span className={`col-start-2 min-w-0 md:col-start-auto ${tekstZacht}`}>
                    {r.telefoon ?? <span className="hidden md:inline">—</span>}
                  </span>
                  <span className={`col-start-2 min-w-0 md:col-start-auto ${tekstZacht}`}>
                    {r.plaats ?? <span className="hidden md:inline">—</span>}
                  </span>
                  <span className="col-start-2 flex min-w-0 flex-wrap gap-1 md:col-start-auto">
                    {r.tags.map((t) => (
                      <Link key={t} href={link({ tag: t })} className="rounded-full bg-accent-zacht px-2 py-0.5 text-xs text-accent">
                        {t}
                      </Link>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </form>

      <Paginering
        pagina={pagina}
        paginas={paginas}
        href={(p) => link({ pagina: p })}
        linkKlasse={knopKlein}
        tekstKlasse={tekstZacht}
      />
    </main>
  );
}
