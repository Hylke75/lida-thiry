import Link from "next/link";
import { Afbeelding } from "@/components/Afbeelding";
import { vereisBeheerder } from "@/lib/admin-auth";
import { mediaMappen, zoekMedia, type ZoekResultaat } from "@/lib/media/beheer";
import { formatAfmetingen, formatGrootte, leesTypeFilter, normaliseerMap, schoneZoekterm, TYPE_FILTERS } from "@/lib/media/regels";
import { AdminNav } from "../AdminNav";
import { Melding } from "../Melding";
import { ImporteerKnop, UploadPaneel } from "./MediaOverzicht";
import { Paginering } from "@/components/admin/Paginering";
import { invoerBreed, knopKlein, knopSecundair, tekstZacht } from "@/components/admin/stijl";
import { AdminKop } from "@/components/admin/AdminKop";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { laadFoutTekst } from "@/components/admin/editor/foutmelding";

export const dynamic = "force-dynamic";

type Zoek = { q?: string; map?: string; type?: string; pagina?: string; verwijderd?: string };

function paginaLink(sp: { q: string; map: string; type: string }, pagina: number): string {
  const p = new URLSearchParams();
  if (sp.q) p.set("q", sp.q);
  if (sp.map) p.set("map", sp.map);
  if (sp.type !== "alles") p.set("type", sp.type);
  if (pagina > 1) p.set("pagina", String(pagina));
  const s = p.toString();
  return s ? `/admin/media?${s}` : "/admin/media";
}

export default async function MediaBibliotheek({ searchParams }: { searchParams: Promise<Zoek> }) {
  await vereisBeheerder("media");
  const sp = await searchParams;
  const filters = { q: schoneZoekterm(sp.q), map: normaliseerMap(sp.map) ?? "", type: leesTypeFilter(sp.type) };
  const pagina = Math.max(1, Number.parseInt(sp.pagina ?? "1", 10) || 1);

  let resultaat: ZoekResultaat | null = null;
  let fout: string | null = null;
  let mappen: string[] = [];
  try {
    [resultaat, mappen] = await Promise.all([zoekMedia({ ...filters, map: filters.map || null, pagina }), mediaMappen()]);
  } catch (e) {
    fout = laadFoutTekst("De afbeeldingen", e);
  }
  const gefilterd = Boolean(filters.q || filters.map || filters.type !== "alles");

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-4 sm:p-8">
      {/* "Media" staat (nog) niet in de navigatie; daarom geen actieve link. */}
      <AdminNav actief="/admin/media" />
      <AdminKop
        titel="Mediabibliotheek"
        beschrijving="Alle afbeeldingen voor je website, blog en nieuwsbrief op één plek."
        acties={<ImporteerKnop />}
      />

      {sp.verwijderd && <Melding soort="ok">De afbeelding is verwijderd.</Melding>}
      {fout && <Melding soort="fout">{fout}</Melding>}

      <UploadPaneel mappen={mappen} />

      <form method="get" className="flex flex-col gap-2 sm:flex-row sm:items-end" role="search">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-medium text-black/70 dark:text-white/70">
          <span>
            Zoeken
            <UitlegIcoon tekst="Typ een deel van de naam of de beschrijving van een plaatje." />
          </span>
          <input type="search" name="q" defaultValue={filters.q} placeholder="Naam of omschrijving…" className={invoerBreed} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-black/70 dark:text-white/70 sm:w-44">
          <span>
            Map
            <UitlegIcoon tekst="Laat alleen plaatjes uit één map zien. Een map is een groepje plaatjes." />
          </span>
          <select name="map" defaultValue={filters.map} className={invoerBreed}>
            <option value="">Alle mappen</option>
            {mappen.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-black/70 dark:text-white/70 sm:w-40">
          <span>
            Type
            <UitlegIcoon tekst="Laat alleen één soort zien. Bijvoorbeeld alleen foto's of alleen logo's." />
          </span>
          <select name="type" defaultValue={filters.type} className={invoerBreed}>
            {Object.entries(TYPE_FILTERS).map(([k, f]) => (
              <option key={k} value={k}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          <button className={knopSecundair} data-uitleg="Laat de plaatjes zien die passen bij je keuzes.">
            Zoeken
          </button>
          {gefilterd && (
            <Link href="/admin/media" className={knopSecundair} data-uitleg="Laat weer alle plaatjes zien.">
              Wissen
            </Link>
          )}
        </div>
      </form>

      {resultaat && (
        <>
          <p className={`text-sm ${tekstZacht}`}>
            {resultaat.totaal === 1 ? "1 afbeelding" : `${resultaat.totaal} afbeeldingen`}
            {gefilterd && " gevonden"}
            {resultaat.paginas > 1 && ` · pagina ${resultaat.pagina} van ${resultaat.paginas}`}
          </p>

          {resultaat.items.length === 0 ? (
            <p className={`rounded-2xl border border-dashed border-black/15 px-5 py-8 text-center text-sm dark:border-white/20 ${tekstZacht}`}>
              {gefilterd
                ? "Geen afbeeldingen gevonden. Probeer een ander woord, of klik op Wissen om alles weer te zien."
                : "Nog geen afbeeldingen. Upload er hierboven een paar, of importeer de afbeeldingen die je al eerder bij blog en nieuwsbrief hebt geüpload."}
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {resultaat.items.map((m) => (
                <li key={m.id}>
                  <Link
                    href={`/admin/media/${m.id}`}
                    className="group flex h-full flex-col overflow-hidden rounded-xl border border-black/10 bg-kaart hover:border-accent/60 dark:border-white/15"
                  >
                    <span className="relative flex aspect-square w-full items-center justify-center bg-[repeating-conic-gradient(#0000000d_0%_25%,transparent_0%_50%)] bg-[length:16px_16px]">
                      {/* Miniatuur via next/image (SVG/ICO als gewone <img>, zie components/Afbeelding.tsx). */}
                      <Afbeelding vullen src={m.url} alt={m.alt} sizes="(min-width: 1024px) 180px, (min-width: 640px) 33vw, 50vw" className="object-contain" />
                    </span>
                    <span className="flex min-w-0 flex-col gap-0.5 px-2 py-1.5">
                      <span className="truncate text-xs font-medium group-hover:text-accent">{m.naam}</span>
                      <span className={`truncate text-[11px] ${tekstZacht}`}>
                        {m.map} · {formatGrootte(m.grootte)}
                        {formatAfmetingen(m.breedte, m.hoogte) && ` · ${formatAfmetingen(m.breedte, m.hoogte)}`}
                      </span>
                      {!m.alt && (
                        <span
                          className="truncate text-[11px] text-amber-700 dark:text-amber-400"
                          data-uitleg="Dit plaatje heeft nog geen beschrijving. Klik erop om er een te schrijven."
                        >
                          Geen omschrijving
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <Paginering
              pagina={resultaat.pagina}
              paginas={resultaat.paginas}
              href={(p) => paginaLink(filters, p)}
              linkKlasse={knopKlein}
              uitKlasse={`${knopKlein} opacity-30`}
              navKlasse="flex items-center justify-center gap-2"
              tekst="kort"
              tekstKlasse={`text-xs ${tekstZacht}`}
            />
        </>
      )}
    </main>
  );
}
