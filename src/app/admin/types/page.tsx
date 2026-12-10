import Link from "next/link";
import { vereisBeheerder } from "@/lib/admin-auth";
import { adminClient } from "@/lib/supabase/admin";
import { sorteerSleutel } from "@/lib/beeldbank";
import { letterNaam, telPerType } from "@/lib/adviestypes-beheer";
import { haalLichaamstypes } from "@/lib/lichaamstypes";
import { AdminNav } from "../AdminNav";
import { toonDatumTijd } from "@/lib/datum";
import { alles } from "@/lib/supabase/alles";
import { invoer, kaart, knop, knopSecundair } from "@/components/admin/stijl";
import { AdminKop } from "@/components/admin/AdminKop";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { leesSortering, sorteerRijen, volgendeRichting, type SorteerKolom } from "./sorteren";
import { volledigheidPerType } from "@/lib/handout-volledigheid";
import { Voortgang } from "./Voortgang";
import { AlleHandoutsKnop } from "./AlleHandoutsKnop";

export const dynamic = "force-dynamic";

interface TypeRij {
  sleutel: string;
  letter: string;
  categorie: number;
  titel: string;
  bijgewerkt_op: string | null;
}

async function laad() {
  const supabase = adminClient();
  type SectieRij = { id: string; type_sleutel: string; veld_sleutel: string | null; bijgewerkt_op: string | null };
  type Gekoppeld = { type_sleutel: string; veld_sleutel: string | null };
  const [typesRes, secties, koppelingen, veldenRes] = await Promise.all([
    supabase.from("adviestypes").select("sleutel, letter, categorie, titel, bijgewerkt_op"),
    // Elke hand-out heeft alle vaste velden; alleen gevulde tellen als inhoud.
    alles<SectieRij>((van, tot) =>
      supabase
        .from("adviessecties")
        .select("id, type_sleutel, veld_sleutel, bijgewerkt_op")
        .neq("tekst", "")
        .order("id")
        .range(van, tot),
    ),
    // ~1800 rijen: PostgREST geeft er maximaal 1000 per keer, dus pagineren.
    // Met het type erbij: ook beelden in een fotovak zonder bijschrift tellen mee.
    alles<{ sectie_id: string; adviessecties: Gekoppeld | Gekoppeld[] | null }>((van, tot) =>
      supabase
        .from("sectie_beelden")
        .select("sectie_id, adviessecties(type_sleutel, veld_sleutel)")
        .order("sectie_id")
        .order("volgorde")
        .range(van, tot),
    ),
    // De vaste velden van het sjabloon: dezelfde lijst als in de editor.
    supabase.from("advies_velden").select("sleutel"),
  ]);
  if (typesRes.error) throw new Error(`adviestypes lezen: ${typesRes.error.message}`);
  if (veldenRes.error) throw new Error(`advies_velden lezen: ${veldenRes.error.message}`);
  const types = ((typesRes.data ?? []) as TypeRij[]).sort((a, b) => sorteerSleutel(a.sleutel) - sorteerSleutel(b.sleutel));
  const gekoppeld = koppelingen.map((k) => ({
    sectie_id: k.sectie_id,
    ...(Array.isArray(k.adviessecties) ? k.adviessecties[0] : k.adviessecties),
  }));
  // De oude telling (kolom Beelden, aandachtspunten) laat het profiel en secties zonder vast veld weg.
  const telling = telPerType(
    types,
    secties.filter((s) => s.veld_sleutel && s.veld_sleutel !== "profiel"),
    gekoppeld,
  );
  // Ingevuld = tekst of minstens één beeld, net als in de editor.
  const volledig = volledigheidPerType(
    types.map((t) => t.sleutel),
    (veldenRes.data ?? []) as { sleutel: string }[],
    [
      ...secties.map((s) => ({ type_sleutel: s.type_sleutel, veld_sleutel: s.veld_sleutel, tekst: "x", beelden: 0 })),
      ...gekoppeld
        .filter((k): k is typeof k & Gekoppeld => Boolean(k.type_sleutel))
        .map((k) => ({ type_sleutel: k.type_sleutel, veld_sleutel: k.veld_sleutel, tekst: "", beelden: 1 })),
    ],
  );
  return { types, telling, volledig };
}

export default async function TypesPagina({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    letter?: string;
    categorie?: string;
    aandacht?: string;
    sorteer?: string;
    richting?: string;
  }>;
}) {
  await vereisBeheerder("advies");
  const { q = "", letter = "", categorie = "", aandacht, sorteer, richting } = await searchParams;
  const sortering = leesSortering(sorteer, richting);
  const { types, telling, volledig } = await laad();
  const letters = (await haalLichaamstypes()).map((t) => ({ letter: t.code, naam: t.naam }));

  const zoek = q.trim().toLowerCase();
  const cat = Number(categorie) || null;
  const metAandacht = (s: string) => telling[s].secties === 0 || telling[s].beelden === 0;
  const gefilterdeTypes = types.filter(
    (t) =>
      (!letter || t.letter === letter) &&
      (!cat || t.categorie === cat) &&
      (!aandacht || metAandacht(t.sleutel)) &&
      (!zoek || t.sleutel.toLowerCase().includes(zoek) || t.titel.toLowerCase().includes(zoek)),
  );
  const zichtbaar = sorteerRijen(
    gefilterdeTypes.map((t) => ({
      ...t,
      volgorde: sorteerSleutel(t.sleutel),
      procent: volledig[t.sleutel]?.procent ?? 0,
      beelden: telling[t.sleutel].beelden,
      bewerkt: telling[t.sleutel].laatstBewerkt,
    })),
    sortering.kolom,
    sortering.richting,
  );
  // Scheidingslijnen per categorie hebben alleen zin als de lijst op code staat.
  const perCategorie = sortering.kolom === "type";
  const aantalAandacht = types.filter((t) => metAandacht(t.sleutel)).length;
  const gefilterd = Boolean(zoek || letter || cat || aandacht);

  const link = (wijziging: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const standaard = sortering.kolom === "type" && sortering.richting === "op";
    const huidig = {
      q,
      letter,
      categorie,
      aandacht,
      sorteer: standaard ? undefined : sortering.kolom,
      richting: standaard ? undefined : sortering.richting,
      ...wijziging,
    };
    for (const [k, v] of Object.entries(huidig)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/admin/types?${s}` : "/admin/types";
  };
  const chip = (actief: boolean) =>
    `rounded-full px-3 py-1.5 text-sm ${
      actief
        ? "bg-accent-zacht font-medium text-accent"
        : "border border-black/10 text-foreground/70 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/5"
    }`;

  /** Kolomkop waarop je klikt om de lijst te sorteren; nog eens klikken draait de volgorde om. */
  const kop = (kolom: SorteerKolom, label: string, uitleg: string, rechts = false) => {
    const actief = sortering.kolom === kolom;
    const nieuw = volgendeRichting(sortering, kolom);
    const pijl = actief ? (sortering.richting === "op" ? "↑" : "↓") : "↕";
    return (
      <th
        scope="col"
        aria-sort={actief ? (sortering.richting === "op" ? "ascending" : "descending") : "none"}
        className={`px-4 py-3 font-medium ${rechts ? "text-right" : ""}`}
      >
        <span className={`inline-flex items-center gap-1 whitespace-nowrap ${rechts ? "justify-end" : ""}`}>
          <Link
            href={link({ sorteer: kolom, richting: nieuw })}
            className={`inline-flex items-center gap-1 rounded hover:text-foreground ${actief ? "text-foreground" : ""}`}
            data-uitleg={`Klik om de lijst op ${label.toLowerCase()} te sorteren. Nog een keer klikken draait de volgorde om.`}
          >
            {label}
            <span aria-hidden className={actief ? "" : "opacity-40"}>
              {pijl}
            </span>
          </Link>
          <UitlegIcoon tekst={uitleg} />
        </span>
      </th>
    );
  };

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-6 sm:p-8">
      <AdminNav actief="/admin/types" />
      <AdminKop
        titel="Hand-outs"
        beschrijving={
          <>
            Hier beheer je de {types.length} hand-outs: per type de titel, de vaste velden met tekst en de beelden. Klik op een
            type om het te bewerken. Wijzigingen gelden voor nieuwe PDF&rsquo;s; al verstuurde PDF&rsquo;s veranderen niet.
          </>
        }
        acties={
          <span className="flex flex-wrap gap-2">
            <Link
              href="/admin/types/velden"
              className={knop}
              data-uitleg="Hier zie je welke hand-outs dezelfde tekst hebben. Zo pas je één tekst in veel hand-outs tegelijk aan."
            >
              Teksten per onderdeel
            </Link>
            <Link
              href="/admin/beeldbank"
              className={knopSecundair}
              data-uitleg="Hier staan alle foto's en tekeningen. Vervang je er een, dan verandert hij in elke hand-out."
            >
              Beeldbank
            </Link>
            <AlleHandoutsKnop letter={letter} aantal={letter ? types.filter((t) => t.letter === letter).length : types.length} />
          </span>
        }
      />

      <div className="rounded-xl bg-accent-zacht px-4 py-3 text-sm leading-relaxed">
        <p>
          <strong>Hoe hangt het samen?</strong> Elke hand-out (bijv. 6A) heeft <em>eigen</em> teksten: pas je een tekst
          in 6A aan, dan verandert alleen 6A. Wil je zien welke hand-outs dezelfde tekst hebben, of een tekst in één keer
          bij meerdere hand-outs aanpassen? Gebruik dan{" "}
          <Link href="/admin/types/velden" className="underline underline-offset-2">
            Teksten per onderdeel
          </Link>
          . Beelden staan één keer in de{" "}
          <Link href="/admin/beeldbank" className="underline underline-offset-2">
            beeldbank
          </Link>{" "}
          en kunnen in meerdere hand-outs staan: vervang je een beeld, dan verandert het overal waar het gebruikt wordt.
          Wat in <em>elke</em> hand-out gelijk is (zoals paginatitels) staat bij{" "}
          <Link href="/admin/teksten" className="underline underline-offset-2">
            Teksten → PDF-advies
          </Link>
          ; de naam van het figuur bij{" "}
          <Link href="/admin/lichaamstypes" className="underline underline-offset-2">
            Lichaamstypes
          </Link>
          .
        </p>
      </div>

      <div className={kaart}>
        <form action="/admin/types" className="flex flex-col gap-2 sm:flex-row">
          {letter && <input type="hidden" name="letter" value={letter} />}
          {aandacht && <input type="hidden" name="aandacht" value={aandacht} />}
          {sorteer && <input type="hidden" name="sorteer" value={sortering.kolom} />}
          {richting && <input type="hidden" name="richting" value={sortering.richting} />}
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Zoek op code (bijv. 6A) of titel"
            className={`${invoer} flex-1`}
            data-uitleg="Typ een code zoals 6A, of een woord uit de titel."
          />
          <select
            name="categorie"
            defaultValue={categorie}
            className={invoer}
            data-uitleg="Elke categorie is een mix van lengte en kledingmaat. Kies er een om alleen die hand-outs te zien."
          >
            <option value="">Alle categorieën</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((c) => (
              <option key={c} value={c}>
                Categorie {c}
              </option>
            ))}
          </select>
          <button className={knop} data-uitleg="Laat alleen de hand-outs zien die passen bij wat je hebt gekozen.">
            Zoeken
          </button>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={link({ letter: undefined })}
            className={chip(!letter)}
            data-uitleg="Klik op een figuur om alleen de hand-outs van dat figuur te zien."
          >
            Alle figuren
          </Link>
          {letters.map((l) => (
            <Link key={l.letter} href={link({ letter: l.letter })} className={chip(letter === l.letter)}>
              {l.letter} · {l.naam}
            </Link>
          ))}
          {aantalAandacht > 0 && (
            <Link
              href={link({ aandacht: aandacht ? undefined : "1" })}
              className={`${chip(Boolean(aandacht))} ml-auto`}
              data-uitleg="Laat alleen hand-outs zien zonder teksten of zonder foto's. Die zijn voor de klant nog (bijna) leeg."
            >
              Aandachtspunten ({aantalAandacht})
            </Link>
          )}
        </div>
        {gefilterd && (
          <p className="text-xs text-foreground/70">
            {zichtbaar.length} van {types.length} types.{" "}
            <Link href="/admin/types" className="underline underline-offset-2" data-uitleg="Laat weer alle hand-outs zien.">
              Filters wissen
            </Link>
          </p>
        )}
      </div>

      {zichtbaar.length === 0 ? (
        <p className="text-sm text-foreground/70">
          Geen hand-outs gevonden. Probeer een andere code of een ander woord, of{" "}
          <Link href="/admin/types" className="underline underline-offset-2">
            wis de filters
          </Link>
          .
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-black/10 bg-kaart dark:border-white/15">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-black/10 text-xs uppercase tracking-wide text-foreground/70 dark:border-white/15">
              <tr>
                {kop("type", "Type", "De code van de hand-out. Het getal is de lengte en maat, de letter is het figuur.")}
                {kop("titel", "Titel", "De naam van de hand-out. De klant ziet die als kop bij haar uitslag.")}
                {kop(
                  "ingevuld",
                  "Ingevuld",
                  "Hoeveel vaste stukken (tekst of foto's) al zijn ingevuld. Lege stukken ziet de klant niet.",
                )}
                {kop("beelden", "Beelden", "Hoeveel foto's en tekeningen in deze hand-out staan.", true)}
                {kop("bewerkt", "Laatst bewerkt", "Wanneer je hier voor het laatst iets hebt opgeslagen.")}
              </tr>
            </thead>
            <tbody>
              {zichtbaar.map((t, i) => {
                const tel = telling[t.sleutel];
                const nieuweCategorie = perCategorie && (i === 0 || zichtbaar[i - 1].categorie !== t.categorie);
                return (
                  <tr
                    key={t.sleutel}
                    className={`hover:bg-black/[0.03] dark:hover:bg-white/[0.04] ${
                      nieuweCategorie && i > 0 ? "border-t-2 border-black/10 dark:border-white/15" : "border-t border-black/5 dark:border-white/10"
                    }`}
                  >
                    <td className="px-4 py-2.5">
                      <Link href={`/admin/types/${t.sleutel}`} className="font-medium text-accent underline-offset-4 hover:underline">
                        {t.sleutel}
                      </Link>
                      <span className="block text-xs text-black/45 dark:text-white/45">
                        cat. {t.categorie} · {letterNaam(t.letter, letters)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <Link href={`/admin/types/${t.sleutel}`} className="hover:underline">
                        {t.titel}
                      </Link>
                      <span className="mt-1 flex flex-wrap gap-1">
                        {tel.secties === 0 && (
                          <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-800 dark:bg-red-950/40 dark:text-red-300">
                            Geen velden
                          </span>
                        )}
                        {tel.secties > 0 && tel.beelden === 0 && (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                            Geen beelden
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <Voortgang v={volledig[t.sleutel]} kort className="w-24" />
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{tel.beelden}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-foreground/70">
                      {toonDatumTijd(tel.laatstBewerkt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
