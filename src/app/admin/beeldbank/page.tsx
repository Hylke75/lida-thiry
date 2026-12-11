import Link from "next/link";
import { vereisBeheerder } from "@/lib/admin-auth";
import { adminClient } from "@/lib/supabase/admin";
import { beeldUrls, gebruikPerBeeld, sorteerSleutel } from "@/lib/beeldbank";
import {
  ONDERDELEN,
  STANDAARD_EISEN,
  STERK_VERGROOT_BRON_PROCENT,
  bronProcent,
  isFactorTeMeten,
  isSterkVergroot,
  isTeKlein,
  isVergroot,
  verhoudingLabel,
} from "@/lib/beeldbank-regels";
import {
  STATUSSEN,
  STATUS_LABELS,
  afmetingTekst,
  filterBeelden,
  filterHref,
  leesFilters,
  pagineer,
  tellers,
  type LijstBeeld,
} from "@/lib/beeldbank-beheer";
import { AdminNav, Melding } from "../AdminNav";
import { BeeldUpload } from "./BeeldUpload";
import { BulkUpload } from "./BulkUpload";
import { bepaalAfmetingen, meetVergrotingen, vergrootTeKleine } from "./acties";
import { BulkBalk, SelectieVakje } from "./BulkBalk";
import { StatusBadge, SterkVergrootBadge, TeKleinBadge, VergrootBadge } from "./badges";
import { VerzendKnop } from "../berichten/Knoppen";
import { Paginering } from "@/components/admin/Paginering";
import { invoer, kaart, kaartVlak, knop } from "@/components/admin/stijl";
import { AdminKop } from "@/components/admin/AdminKop";
import { UitlegIcoon } from "@/components/admin/Uitleg";

export const dynamic = "force-dynamic";
// Afmetingen bepalen en uploads verwerken (sharp) kan even duren.
export const maxDuration = 120;

interface Rij extends LijstBeeld {
  pad: string;
  thumb_pad: string | null;
  verhouding_b: number | null;
  verhouding_h: number | null;
  vergroot_factor: number | null;
  vorige_pad: string | null;
}

const LIJST_KOLOMMEN =
  "id, code, naam, onderdeel, omschrijving, bijschrift, status, pad, thumb_pad, vorige_pad, breedte, hoogte, verhouding_b, verhouding_h, min_breedte, min_hoogte, vergroot_factor";

/** Zoekparameter van het filter "sterk vergroot" (staat los van de gedeelde filters in beeldbank-beheer). */
const STERK_PARAM = "sterk";

/** Voegt het filter "sterk vergroot" toe aan een link van de lijstpagina. */
function metSterk(href: string, sterk: boolean): string {
  if (!sterk) return href;
  return `${href}${href.includes("?") ? "&" : "?"}${STERK_PARAM}=1`;
}

/** Alle beelden (lichte kolommen; PostgREST geeft maximaal 1000 rijen per keer). */
async function leesAlleBeelden(): Promise<Rij[]> {
  const supabase = adminClient();
  const rijen: Rij[] = [];
  for (let van = 0; ; van += 1000) {
    const { data, error } = await supabase
      .from("beelden")
      .select(LIJST_KOLOMMEN)
      .order("code")
      .range(van, van + 999);
    if (error) throw new Error(`beelden lezen: ${error.message}`);
    rijen.push(...((data ?? []) as Rij[]));
    if (!data || data.length < 1000) break;
  }
  return rijen;
}

function Teller({ label, waarde, href, uitleg }: { label: string; waarde: number; href?: string; uitleg: string }) {
  const inhoud = (
    <>
      <span className="font-serif text-3xl tracking-[-0.04em] tabular-nums">{waarde}</span>
      <span className="text-xs text-foreground/70">{label}</span>
    </>
  );
  const klasse = "flex flex-col rounded-xl border border-line bg-kaart px-4 py-3 dark:border-white/15";
  return href ? (
    <Link href={href} className={`${klasse} hover:border-accent`} data-uitleg={uitleg}>
      {inhoud}
    </Link>
  ) : (
    <div className={klasse} data-uitleg={uitleg}>
      {inhoud}
    </div>
  );
}

function Werkwijze() {
  return (
    <details className={`${kaartVlak} text-sm`}>
      <summary
        className="cursor-pointer font-medium"
        data-uitleg="Klik hier voor tips over namen en tekenen. Je verandert hier niets."
      >
        Werkwijze: zo houd je de beeldbank netjes
      </summary>
      <div className="mt-4 flex flex-col gap-4 leading-relaxed text-black/75 dark:text-white/75">
        <section>
          <h3 className="font-medium text-black dark:text-white">Naamgeving</h3>
          <p>
            Geef elk beeld een naam in de vorm <code className="rounded bg-accent-zacht px-1">onderdeel-omschrijving-figuur-advies</code>.
            Het figuur laat je weg als het beeld voor alle figuren geldt. Alleen kleine letters, cijfers en streepjes.
          </p>
          <ul className="mt-1 list-disc pl-5">
            <li>
              <code>tops-v-hals-goed</code> — een top met V-hals, goed voor iedereen
            </li>
            <li>
              <code>rokken-a-lijn-a-vermijd</code> — een A-lijnrok, te vermijden bij figuur A
            </li>
          </ul>
          <p className="mt-1">
            Twijfel je? Vul onderdeel, omschrijving, figuur en advies in en klik op ‘Naam voorstellen’.
          </p>
        </section>
        <section>
          <h3 className="font-medium text-black dark:text-white">Tekenstijl</h3>
          <ul className="list-disc pl-5">
            <li>Gebruik per verhouding steeds hetzelfde canvas (bijvoorbeeld altijd 1200 × 1600 px voor 3:4).</li>
            <li>Een witte of transparante achtergrond.</li>
            <li>Lijnen in antraciet (donkergrijs), even dik in alle tekeningen.</li>
          </ul>
        </section>
        <section>
          <h3 className="font-medium text-black dark:text-white">In de PDF</h3>
          <p>
            In het advies staat een beeld ongeveer 4 cm breed. Lever beelden daarom liefst op twee keer het
            minimale formaat aan; dan blijven ze ook geprint haarscherp.
          </p>
        </section>
        <section>
          <h3 className="font-medium text-black dark:text-white">Vervangen</h3>
          <p>
            Elk beeld staat maar één keer in de beeldbank. Vervang je het, dan krijgen alle adviestypes waarin het
            gebruikt wordt automatisch het nieuwe beeld. Ging er iets mis, dan kun je de vorige versie terugzetten.
          </p>
        </section>
      </div>
    </details>
  );
}

/** De typesleutels waarin een beeld staat, als labels; bij veel types de eerste en "+ n meer". */
function TypeLabels({ types, actief, max = 12 }: { types: string[]; actief: string; max?: number }) {
  const zichtbaar = types.length > max ? types.slice(0, max - 1) : types;
  return (
    <span className="flex flex-wrap gap-1" title={types.join(", ")}>
      {zichtbaar.map((t) => (
        <span
          key={t}
          className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
            t === actief ? "bg-accent text-background" : "bg-accent-zacht text-foreground"
          }`}
        >
          {t}
        </span>
      ))}
      {types.length > zichtbaar.length && (
        <span className="rounded-full px-2 py-0.5 text-[11px] text-foreground/70">
          + {types.length - zichtbaar.length} meer
        </span>
      )}
    </span>
  );
}

export default async function BeeldbankPagina({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await vereisBeheerder("advies");
  const sp = await searchParams;
  const filters = leesFilters(sp);
  const [alle, { aantallen: gebruik, types: typesPerBeeld }] = await Promise.all([
    leesAlleBeelden(),
    gebruikPerBeeld(),
  ]);

  const telling = tellers(alle);
  const sterk = sp[STERK_PARAM] === "1";
  const basis = filterBeelden(alle, filters, gebruik, typesPerBeeld);
  const gefilterd = sterk ? basis.filter(isSterkVergroot) : basis;
  const aantalSterk = alle.filter(isSterkVergroot).length;
  const aantalTeMeten = alle.filter(isFactorTeMeten).length;
  const aantalOngebruikt = alle.filter((b) => !(gebruik[b.id] ?? 0)).length;
  // Bij het filter "nergens gebruikt": alle gevonden beelden (ook op andere pagina's) in één keer weg kunnen gooien.
  const ongebruikteIds = filters.ongebruikt ? gefilterd.filter((b) => !(gebruik[b.id] ?? 0)).map((b) => b.id) : [];
  const alleTypes = [...new Set(Object.values(typesPerBeeld).flat())].sort(
    (a, b) => sorteerSleutel(a) - sorteerSleutel(b) || a.localeCompare(b),
  );
  const { items, pagina, aantalPaginas } = pagineer(gefilterd, filters.pagina);
  const urls = await beeldUrls(items.map((b) => b.thumb_pad ?? b.pad));

  const onbekendeOnderdelen = [...new Set(alle.map((b) => b.onderdeel).filter((o): o is string => Boolean(o)))]
    .filter((o) => !(ONDERDELEN as readonly string[]).includes(o))
    .sort();
  const filtersActief =
    filters.zoek || filters.onderdeel || filters.status || filters.teKlein || filters.ongebruikt || filters.type || sterk;

  const bepaald = typeof sp.bepaald === "string" ? Number(sp.bepaald) : null;
  const open = typeof sp.open === "string" ? Number(sp.open) : null;
  const onleesbaar = typeof sp.onleesbaar === "string" ? Number(sp.onleesbaar) || 0 : 0;
  const verwijderd = typeof sp.verwijderd === "string" ? sp.verwijderd : null;
  const netVergroot = typeof sp.vergroot === "string" ? Number(sp.vergroot) || 0 : null;
  const nogKlein = typeof sp.nogklein === "string" ? Number(sp.nogklein) || 0 : 0;
  const mislukt = typeof sp.mislukt === "string" ? sp.mislukt.split(",").filter(Boolean) : [];
  const nagemeten = typeof sp.nagemeten === "string" ? Number(sp.nagemeten) || 0 : null;
  const nogTeMeten = typeof sp.nogtemeten === "string" ? Number(sp.nogtemeten) || 0 : 0;
  const nietGemeten = typeof sp.nietgemeten === "string" ? Number(sp.nietgemeten) || 0 : 0;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-6 sm:p-8">
      <AdminNav actief="/admin/beeldbank" />

      <AdminKop
        titel="Beeldbank"
        beschrijving="Alle tekeningen uit de adviezen staan hier één keer. Klik op een beeld om de gegevens aan te passen of het te vervangen; de nieuwe versie verschijnt dan automatisch in alle adviestypes waarin het gebruikt wordt."
        acties={<BeeldUpload beeldId={null} label="Nieuw beeld toevoegen" />}
      />

      {verwijderd && <Melding soort="ok">Beeld {verwijderd} is verwijderd.</Melding>}
      {bepaald != null && open != null && (
        <Melding soort="ok">
          Van {bepaald} beelden zijn de afmetingen bepaald.{" "}
          {open > 0 ? `Er zijn er nog ${open} te gaan; klik nog een keer op de knop.` : "Alle afmetingen zijn nu bekend."}
          {onleesbaar > 0 &&
            ` ${onleesbaar} ${onleesbaar === 1 ? "beeld kon" : "beelden konden"} niet worden gelezen (beschadigd of ontbrekend bestand); vervang ${onleesbaar === 1 ? "het" : "ze"} via de detailpagina.`}
        </Melding>
      )}

      {telling.zonderAfmetingen > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-lemon p-4 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between">
          <p>
            <span className="font-medium">Van {telling.zonderAfmetingen} beelden zijn de afmetingen nog niet bepaald.</span>{" "}
            Daardoor weten we nog niet of ze groot genoeg zijn. Klik op de knop; elke klik verwerkt maximaal 150
            beelden (dat duurt even).
          </p>
          <form action={bepaalAfmetingen}>
            <VerzendKnop
              bezig="Bezig met meten… (dit duurt even)"
              className={`${knop} whitespace-nowrap`}
              data-uitleg="Meet hoe groot de foto's zijn. Er verandert niets aan de foto's zelf."
            >
              Afmetingen bepalen
            </VerzendKnop>
          </form>
        </div>
      )}

      {netVergroot != null && (
        <Melding soort={mislukt.length ? "fout" : "ok"}>
          {netVergroot} {netVergroot === 1 ? "beeld is" : "beelden zijn"} vergroot.{" "}
          {nogKlein > 0 ? `Er zijn er nog ${nogKlein} te klein; klik nog een keer op de knop.` : "Er zijn geen te kleine beelden meer."}
          {mislukt.length > 0 && ` Niet gelukt bij: ${mislukt.join(", ")}. Vervang die via de detailpagina.`}
        </Melding>
      )}

      {telling.teKlein > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-rose p-4 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200 sm:flex-row sm:items-center sm:justify-between">
          <p>
            <span className="font-medium">
              {telling.teKlein} {telling.teKlein === 1 ? "beeld is" : "beelden zijn"} te klein voor een scherpe PDF
            </span>{" "}
            (minimaal {STANDAARD_EISEN.min_breedte} × {STANDAARD_EISEN.min_hoogte} px). Vergroot ze automatisch: scherp
            vergroot met lichte verscherping, de huidige versie blijft per beeld terug te zetten. Elke klik verwerkt er
            maximaal 25 (dat duurt even).
          </p>
          <form action={vergrootTeKleine}>
            <VerzendKnop
              bezig="Bezig met vergroten… (dit duurt even)"
              className={`${knop} whitespace-nowrap`}
              data-uitleg="De computer maakt te kleine foto's groter. Per foto kun je terug naar de oude."
            >
              Te kleine beelden vergroten
            </VerzendKnop>
          </form>
        </div>
      )}

      {nagemeten != null && (
        <Melding soort="ok">
          Van {nagemeten} vergrote {nagemeten === 1 ? "beeld is" : "beelden is"} nagemeten hoe sterk ze vergroot zijn.{" "}
          {nogTeMeten > 0 ? `Er zijn er nog ${nogTeMeten} te gaan; klik nog een keer op de knop.` : "Alles is nagemeten."}
          {nietGemeten > 0 &&
            ` Bij ${nietGemeten} lukte het niet, omdat de oude versie niet te lezen is. Dat is niet erg: die houden alleen het label 'vergroot'.`}
        </Melding>
      )}

      {aantalTeMeten > 0 && (
        <div className={`${kaartVlak} flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between`}>
          <p>
            <span className="font-medium">
              Van {aantalTeMeten} vergrote {aantalTeMeten === 1 ? "beeld weten" : "beelden weten"} we nog niet hoe sterk
              ze vergroot zijn.
            </span>{" "}
            Dat wordt elke nacht vanzelf nagemeten (40 per nacht). Wil je het nu? Elke klik meet er maximaal 40.
          </p>
          <form action={meetVergrotingen}>
            <VerzendKnop
              bezig="Bezig met meten… (dit duurt even)"
              className={`${knop} whitespace-nowrap`}
              data-uitleg="Kijkt hoe klein de oude foto was. Zo zie je welke foto's misschien wat wazig zijn. Er verandert niets aan de foto's zelf."
            >
              Vergroting nameten
            </VerzendKnop>
          </form>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Teller
          label="beelden in totaal"
          waarde={telling.totaal}
          href="/admin/beeldbank"
          uitleg="Alle foto's en tekeningen in de beeldbank. Klik om ze allemaal te zien."
        />
        <Teller
          label="te klein"
          waarde={telling.teKlein}
          href={filterHref(leesFilters({}), { teKlein: true })}
          uitleg="Foto's die in het advies wazig kunnen worden. Klik om ze te zien."
        />
        <Teller
          label="nog geen naam"
          waarde={telling.zonderNaam}
          uitleg="Foto's zonder naam. Een naam helpt je om ze terug te vinden."
        />
        <Teller
          uitleg="Foto's die je al goed hebt gevonden. Klik om ze te zien."
          label="goedgekeurd"
          waarde={telling.goedgekeurd}
          href={filterHref(leesFilters({}), { status: "goedgekeurd" })}
        />
        <Teller
          label="niet gebruikt"
          waarde={aantalOngebruikt}
          href={filterHref(leesFilters({}), { ongebruikt: true })}
          uitleg="Foto's die in geen enkele hand-out staan. Klik om ze te zien en eventueel weg te gooien."
        />
      </div>

      <BulkUpload />

      <Werkwijze />

      <form
        method="get"
        action="/admin/beeldbank"
        className={kaart}
      >
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr]">
          <label className="flex flex-col gap-1 text-xs font-medium">
            <span>
              Zoeken
              <UitlegIcoon tekst="Typ een nummer of een woord om een foto te vinden." />
            </span>
            <input
              name="zoek"
              defaultValue={filters.zoek}
              placeholder="Nummer, naam, omschrijving of bijschrift"
              className={invoer}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            <span>
              Onderdeel
              <UitlegIcoon tekst="Laat alleen foto's van één soort kleding zien, zoals broeken." />
            </span>
            <select name="onderdeel" defaultValue={filters.onderdeel} className={invoer}>
              <option value="">Alle onderdelen</option>
              {ONDERDELEN.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
              {onbekendeOnderdelen.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
              <option value="-">(geen onderdeel)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            <span>
              Status
              <UitlegIcoon tekst="Laat alleen foto's zien die al goed zijn, of juist nog niet." />
            </span>
            <select name="status" defaultValue={filters.status} className={invoer}>
              <option value="">Alle statussen</option>
              {STATUSSEN.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            <span>
              Gebruikt bij type
              <UitlegIcoon tekst="Laat alleen de foto's zien die in één hand-out staan, zoals 6A." />
            </span>
            <select name="type" defaultValue={filters.type} className={invoer}>
              <option value="">Alle types</option>
              {alleTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="teklein" value="1" defaultChecked={filters.teKlein} className="accent-accent" />
            Alleen te kleine beelden
            <UitlegIcoon tekst="Foto's die te klein zijn. In het advies kunnen ze wazig worden." />
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              name="ongebruikt"
              value="1"
              defaultChecked={filters.ongebruikt}
              className="accent-accent"
            />
            Alleen beelden die nergens gebruikt worden
            <UitlegIcoon tekst="Foto's die in geen enkele hand-out staan. De klant ziet ze dus nooit." />
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              name={STERK_PARAM}
              value="1"
              defaultChecked={sterk}
              className="accent-accent"
            />
            Sterk vergroot — misschien wat wazig ({aantalSterk})
            <UitlegIcoon
              tekst={`Foto's die de computer flink groter heeft gemaakt: de oude foto was kleiner dan ${STERK_VERGROOT_BRON_PROCENT}% van de maat die nodig is. Die kunnen wat wazig zijn. Vervang ze liefst door een scherpere foto. Foto's die al langer geleden zijn vergroot, staan hier niet bij; die hebben alleen het label 'vergroot' tot ze zijn nagemeten (dat gebeurt elke nacht vanzelf).`}
            />
          </label>
          <div className="flex items-center gap-3 sm:ml-auto">
            {filtersActief && (
              <Link
                href="/admin/beeldbank"
                className="text-foreground/70 underline underline-offset-4"
                data-uitleg="Laat weer alle foto's zien."
              >
                Filters wissen
              </Link>
            )}
            <button className={knop} data-uitleg="Laat de foto's zien die passen bij je keuzes.">
              Zoeken
            </button>
          </div>
        </div>
      </form>

      <p className="text-sm text-foreground/70">
        {gefilterd.length === alle.length
          ? `${alle.length} beelden`
          : `${gefilterd.length} van de ${alle.length} beelden gevonden`}
        {aantalPaginas > 1 && ` · pagina ${pagina} van ${aantalPaginas}`}
      </p>

      {items.length > 0 && <BulkBalk ongebruikteIds={ongebruikteIds} />}

      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-black/15 p-8 text-center text-sm text-foreground/70 dark:border-white/20">
          Geen beelden gevonden. Pas de zoekopdracht aan of{" "}
          <Link href="/admin/beeldbank" className="underline underline-offset-4">
            wis de filters
          </Link>
          .
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((b) => {
            const url = urls[b.thumb_pad ?? b.pad];
            const aantal = gebruik[b.id] ?? 0;
            const types = typesPerBeeld[b.id] ?? [];
            return (
              <li key={b.id} className="relative">
                <SelectieVakje id={b.id} code={b.code} />
                <Link
                  href={`/admin/beeldbank/${b.id}`}
                  data-uitleg="Klik om deze foto te bekijken, te vervangen of de gegevens aan te passen."
                  className="flex h-full flex-col overflow-hidden rounded-xl border border-line bg-kaart hover:border-accent dark:border-white/15"
                >
                  <div className="flex aspect-square items-center justify-center bg-white p-2">
                    {url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- tijdelijke signed URL
                      <img src={url} alt={b.naam ?? b.code} loading="lazy" className="max-h-full max-w-full object-contain" />
                    ) : (
                      <span className="text-xs text-black/40">Geen voorbeeld</span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-1 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-medium">{b.code}</span>
                      <StatusBadge status={b.status} />
                    </div>
                    <span className={`break-all ${b.naam ? "font-medium" : "italic text-black/45 dark:text-white/45"}`}>
                      {b.naam ?? "(nog geen naam)"}
                    </span>
                    {b.onderdeel && <span className="text-foreground/70">{b.onderdeel}</span>}
                    <span className="text-foreground/70">
                      {b.verhouding_b && b.verhouding_h ? verhoudingLabel(b.verhouding_b, b.verhouding_h) : "verhouding onbekend"}
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5 text-foreground/70">
                      {afmetingTekst(b.breedte, b.hoogte)}
                      {isTeKlein(b) && <TeKleinBadge />}
                      {isSterkVergroot(b) ? (
                        <SterkVergrootBadge procent={bronProcent(b.vergroot_factor)} />
                      ) : (
                        isVergroot(b.pad) && <VergrootBadge />
                      )}
                    </span>
                    {types.length === 0 ? (
                      <span className="mt-auto pt-1 text-black/45 dark:text-white/45">nergens gebruikt</span>
                    ) : (
                      <span className="mt-auto flex flex-col gap-1 pt-1">
                        <span className="font-medium">
                          Gebruikt bij {types.length === 1 ? "type" : `${types.length} types`}
                          <span className="font-normal text-foreground/70">
                            {" "}
                            ({aantal} {aantal === 1 ? "vak" : "vakken"})
                          </span>
                        </span>
                        <TypeLabels types={types} actief={filters.type} />
                      </span>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Paginering
        pagina={pagina}
        paginas={aantalPaginas}
        href={(p) => metSterk(filterHref(filters, { pagina: p }), sterk)}
        linkKlasse="rounded-full border border-black/15 px-4 py-1.5 hover:border-accent dark:border-white/20"
        uitKlasse="rounded-full border border-black/5 px-4 py-1.5 text-black/30 dark:border-white/10 dark:text-white/30"
        navKlasse="flex items-center justify-center gap-3 text-sm"
        tekst="kort"
        tekstKlasse="tabular-nums"
      />
    </main>
  );
}
