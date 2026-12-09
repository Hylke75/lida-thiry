/* eslint-disable @next/next/no-img-element -- tijdelijke (signed) URLs uit de beeldbank */
import Link from "next/link";
import { vereisBeheerder } from "@/lib/admin-auth";
import { adminClient } from "@/lib/supabase/admin";
import { alles } from "@/lib/supabase/alles";
import { beeldUrls } from "@/lib/beeldbank";
import { groepeerOpInhoud, vergelijkSleutels, type VeldInhoud } from "@/lib/handout-vergelijk";
import { AdminNav } from "../../AdminNav";
import { AdminKop } from "@/components/admin/AdminKop";
import { invoerBreed, kaart, kaartVlak, knop, tekstZacht } from "@/components/admin/stijl";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { ActieFormulier } from "../ActieFormulier";
import { slaTekstOpVoorTypes } from "../acties";
import { TekstMetVoorbeeld } from "../[sleutel]/TekstMetVoorbeeld";
import { PdfPlek } from "../[sleutel]/PdfPlek";
import { veldGroepen, veldSoort, type SectieBeeld, type Veld } from "../[sleutel]/regels";

export const dynamic = "force-dynamic";

interface Rij extends VeldInhoud {
  kop: string;
  plaatjes: SectieBeeld[];
}

type SectieRij = {
  id: string;
  type_sleutel: string;
  kop: string;
  tekst: string;
  sectie_beelden: {
    volgorde: number;
    beeld_id: string;
    beelden: { code: string; naam: string | null; bijschrift: string | null; pad: string; thumb_pad: string | null };
  }[];
};

/** Supabase typt geneste relaties als lijst; wij weten dat het er één is. */
type Antwoord<T> = { data: T[] | null; error: { message: string } | null };

async function laad(veld: string) {
  const supabase = adminClient();
  const [veldenRes, typesRes, secties] = await Promise.all([
    supabase.from("advies_velden").select("sleutel, kop, volgorde, groep, hulptekst").order("volgorde"),
    supabase.from("adviestypes").select("sleutel, titel"),
    veld
      ? alles<SectieRij>((van, tot) =>
          supabase
            .from("adviessecties")
            .select(
              "id, type_sleutel, kop, tekst, sectie_beelden(volgorde, beeld_id, beelden(code, naam, bijschrift, pad, thumb_pad))",
            )
            .eq("veld_sleutel", veld)
            .order("id")
            .range(van, tot) as unknown as PromiseLike<Antwoord<SectieRij>>,
        )
      : Promise.resolve([] as SectieRij[]),
  ]);
  if (veldenRes.error) throw new Error(`velden lezen: ${veldenRes.error.message}`);
  if (typesRes.error) throw new Error(`adviestypes lezen: ${typesRes.error.message}`);
  const velden = (veldenRes.data ?? []) as Veld[];
  const titels = new Map(((typesRes.data ?? []) as { sleutel: string; titel: string }[]).map((t) => [t.sleutel, t.titel]));

  const pad = (b: SectieRij["sectie_beelden"][number]["beelden"]) => b.thumb_pad ?? b.pad;
  const urls = await beeldUrls([...new Set(secties.flatMap((s) => s.sectie_beelden.map((sb) => pad(sb.beelden))))]);
  const rijen: Rij[] = secties.map((s) => {
    const plaatjes = [...s.sectie_beelden]
      .sort((a, b) => a.volgorde - b.volgorde)
      .map((sb) => ({
        volgorde: sb.volgorde,
        beeld_id: sb.beeld_id,
        code: sb.beelden.code,
        naam: sb.beelden.naam,
        bijschrift: sb.beelden.bijschrift,
        url: urls[pad(sb.beelden)] ?? null,
      }));
    return {
      sectie_id: s.id,
      type_sleutel: s.type_sleutel,
      kop: s.kop,
      tekst: s.tekst,
      beelden: plaatjes.map((p) => p.beeld_id),
      plaatjes,
    };
  });
  // Hand-outs waar dit veld helemaal ontbreekt (nooit aangemaakt), tellen als leeg.
  const metVeld = new Set(rijen.map((r) => r.type_sleutel));
  const zonderVeld = [...titels.keys()].filter((s) => !metVeld.has(s));
  return { velden, titels, rijen, zonderVeld };
}

function TypeChip({ sleutel, titel, href }: { sleutel: string; titel?: string; href: string }) {
  return (
    <Link
      href={href}
      title={titel ? `${sleutel} · ${titel} (openen)` : sleutel}
      className="rounded-full bg-accent-zacht px-2.5 py-0.5 font-mono text-xs hover:underline"
    >
      {sleutel}
    </Link>
  );
}

export default async function TekstenPerOnderdeel({
  searchParams,
}: {
  searchParams: Promise<{ veld?: string }>;
}) {
  await vereisBeheerder("advies");
  const { veld: gevraagd = "" } = await searchParams;
  const eerste = await laad(gevraagd);
  // Zonder (geldige) keuze: het eerste tekstveld.
  const geldig = eerste.velden.some((v) => v.sleutel === gevraagd);
  const veldSleutel = geldig ? gevraagd : (eerste.velden.find((v) => veldSoort(v.sleutel) === "tekst")?.sleutel ?? "");
  const { velden, titels, rijen, zonderVeld } = geldig || !veldSleutel ? eerste : await laad(veldSleutel);
  const veld = velden.find((v) => v.sleutel === veldSleutel);
  const soort = veldSoort(veldSleutel);
  const { groepen, leeg } = groepeerOpInhoud(rijen);
  const leegSleutels = [...leeg.map((r) => r.type_sleutel), ...zonderVeld];
  const editorLink = (sleutel: string, sectieId?: string) =>
    `/admin/types/${encodeURIComponent(sleutel)}#${sectieId ? `sectie-${sectieId}` : `veld-${veldSleutel}`}`;
  const totaal = titels.size;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-6 sm:p-8">
      <AdminNav actief="/admin/types/velden" />
      <AdminKop
        terug={{ href: "/admin/types", label: "Alle hand-outs" }}
        titel="Teksten per onderdeel"
        beschrijving={
          <>
            Kies een onderdeel van de hand-out. Je ziet dan per tekst bij welke hand-outs (types) hij gebruikt wordt.
            Hand-outs met precies dezelfde tekst staan bij elkaar: pas je die tekst hier aan, dan verandert hij in al die
            hand-outs tegelijk. Wil je één hand-out anders maken, klik dan op de typecode en bewerk hem daar.
          </>
        }
      />

      <nav aria-label="Onderdelen van de hand-out" className={kaart}>
        {veldGroepen(velden).map((groep) => (
          <div key={groep} className="flex flex-col gap-1.5 sm:flex-row sm:items-baseline sm:gap-3">
            <span className="w-44 shrink-0 text-xs font-semibold uppercase tracking-wide text-accent">{groep}</span>
            <span className="flex flex-wrap gap-1.5">
              {velden
                .filter((v) => v.groep === groep)
                .map((v) => (
                  <Link
                    key={v.sleutel}
                    href={`/admin/types/velden?veld=${encodeURIComponent(v.sleutel)}`}
                    aria-current={v.sleutel === veldSleutel ? "page" : undefined}
                    className={`rounded-full px-3 py-1 text-sm ${
                      v.sleutel === veldSleutel
                        ? "bg-accent font-medium text-background"
                        : "border border-black/10 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/5"
                    }`}
                  >
                    {v.kop}
                    {veldSoort(v.sleutel) === "beeld" && " 📷"}
                  </Link>
                ))}
            </span>
          </div>
        ))}
      </nav>

      {veld && (
        <section className={kaart}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <h2 className="font-serif text-2xl">
                {veld.kop}
                <UitlegIcoon tekst="Rechts zie je waar dit in het advies staat. Hieronder staan alle versies van deze tekst." />
              </h2>
              <p className={`text-sm ${tekstZacht}`}>
                Onderdeel van &lsquo;{veld.groep}&rsquo;.{" "}
                {soort === "beeld" ? "Een fotovak: de foto's en een bijschrift." : null} {veld.hulptekst}
              </p>
              <p className="mt-2 text-sm">
                <strong>{groepen.length}</strong> verschillende {groepen.length === 1 ? "versie" : "versies"} in{" "}
                <strong>{totaal - leegSleutels.length}</strong> van de {totaal} hand-outs
                {leegSleutels.length > 0 && (
                  <>
                    {" "}
                    · bij <strong>{leegSleutels.length}</strong> leeg
                  </>
                )}
                .
              </p>
            </div>
            <PdfPlek veld={veld.sleutel} />
          </div>
        </section>
      )}

      {groepen.map((g, i) => {
        const leden = g.leden;
        const voorbeeld = leden[0];
        return (
          <section key={`${voorbeeld.sectie_id}`} className={`${kaartVlak} flex flex-col gap-4`} id={`versie-${i + 1}`}>
            <div className="flex flex-col gap-2">
              <h3 className="text-lg font-semibold">
                Versie {i + 1}{" "}
                <span className={`text-sm font-normal ${tekstZacht}`}>
                  · gebruikt in {leden.length} {leden.length === 1 ? "hand-out" : "hand-outs"}
                </span>
                <UitlegIcoon tekst="Deze hand-outs hebben precies dezelfde tekst. Sla je op, dan verandert hij in allemaal." />
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {leden.map((r) => (
                  <TypeChip
                    key={r.sectie_id}
                    sleutel={r.type_sleutel}
                    titel={titels.get(r.type_sleutel)}
                    href={editorLink(r.type_sleutel, r.sectie_id)}
                  />
                ))}
              </div>
            </div>

            {voorbeeld.plaatjes.length > 0 && (
              <div className="flex flex-col gap-2 border-t border-black/10 pt-3 dark:border-white/15">
                <p className="text-sm font-medium">
                  {soort === "beeld" ? "Foto's in dit vak" : "Beelden bij dit onderdeel"} ({voorbeeld.plaatjes.length})
                </p>
                <ul className="flex flex-wrap gap-3">
                  {voorbeeld.plaatjes.map((b) => (
                    <li key={`${b.volgorde}-${b.beeld_id}`} className="w-28">
                      <Link href={`/admin/beeldbank/${b.beeld_id}`} className="flex flex-col gap-1 text-xs hover:underline">
                        <span className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-black/10 bg-white">
                          {b.url ? (
                            <img src={b.url} alt={b.naam ?? b.code} loading="lazy" className="max-h-full max-w-full object-contain" />
                          ) : (
                            <span className="text-black/40">geen voorbeeld</span>
                          )}
                        </span>
                        <span className="font-mono">{b.code}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className={`text-xs ${tekstZacht}`}>
                  Foto&rsquo;s toevoegen of weghalen doe je per hand-out (klik op een typecode hierboven). Een foto zelf
                  vervangen doe je in de beeldbank (klik op de foto).
                </p>
              </div>
            )}

            <ActieFormulier
              actie={slaTekstOpVoorTypes}
              bewaakWijzigingen
              bevestig={
                leden.length > 1
                  ? `Deze tekst opslaan in alle ${leden.length} hand-outs van versie ${i + 1}?\n\n${leden
                      .map((r) => r.type_sleutel)
                      .join(", ")}`
                  : undefined
              }
              className="flex flex-col gap-3 border-t border-black/10 pt-3 dark:border-white/15"
            >
              <input type="hidden" name="veld" value={veldSleutel} />
              {leden.map((r) => (
                <input key={r.sectie_id} type="hidden" name="sectie_id" value={r.sectie_id} />
              ))}
              {soort === "tekst" ? (
                <TekstMetVoorbeeld
                  defaultValue={g.tekst}
                  kop={voorbeeld.kop}
                  soort={veldSleutel}
                  beelden={voorbeeld.plaatjes}
                />
              ) : (
                <label className="flex flex-col gap-1 text-sm font-medium">
                  <span>
                    {soort === "beeld" ? "Bijschrift (onder de foto's)" : "Tekst"}
                    <UitlegIcoon
                      tekst={
                        soort === "beeld"
                          ? "Een korte zin onder de foto's in het advies. Hij verandert in al deze hand-outs."
                          : "De klant leest dit in haar advies. Het verandert in al deze hand-outs."
                      }
                    />
                  </span>
                  <input name="tekst" defaultValue={g.tekst} maxLength={300} className={`${invoerBreed} font-normal`} />
                </label>
              )}
              <div>
                <button
                  className={knop}
                  data-uitleg={
                    leden.length === 1
                      ? `Bewaart deze tekst, alleen in ${voorbeeld.type_sleutel}. De foto's blijven hetzelfde.`
                      : `Bewaart deze tekst in alle ${leden.length} hand-outs tegelijk. De foto's blijven hetzelfde.`
                  }
                >
                  {leden.length === 1
                    ? `Opslaan voor ${voorbeeld.type_sleutel}`
                    : `Opslaan voor deze ${leden.length} hand-outs`}
                </button>
              </div>
            </ActieFormulier>
          </section>
        );
      })}

      {leegSleutels.length > 0 && (
        <section className="flex flex-col gap-2 rounded-2xl border border-dashed border-black/20 p-4 dark:border-white/25">
          <h3 className="font-medium">
            Leeg in {leegSleutels.length} {leegSleutels.length === 1 ? "hand-out" : "hand-outs"}{" "}
            <span className={`text-sm font-normal ${tekstZacht}`}>(komt daar niet in de PDF)</span>
            <UitlegIcoon tekst="Hier is dit stuk nog leeg. Klik op een code om het daar in te vullen." />
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {[...leegSleutels]
              .sort(vergelijkSleutels)
              .map((s) => (
                <TypeChip key={s} sleutel={s} titel={titels.get(s)} href={editorLink(s)} />
              ))}
          </div>
          <p className={`text-xs ${tekstZacht}`}>
            Klik op een typecode om het onderdeel daar in te vullen, of neem een versie hierboven over met
            &lsquo;Dit veld overnemen in andere types&rsquo; in de hand-out zelf.
          </p>
        </section>
      )}
    </main>
  );
}
