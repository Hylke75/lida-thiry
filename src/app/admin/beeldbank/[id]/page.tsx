import Link from "next/link";
import { notFound } from "next/navigation";
import { vereisBeheerder } from "@/lib/admin-auth";
import { adminClient } from "@/lib/supabase/admin";
import { BEELD_KOLOMMEN, beeldUrls, downloadUrl, gebruikVan, type Beeld } from "@/lib/beeldbank";
import {
  IDEAAL_FORMAAT,
  STANDAARD_EISEN,
  bronProcent,
  isSterkVergroot,
  isTeKlein,
  isVergroot,
  verhoudingLabel,
} from "@/lib/beeldbank-regels";
import { afmetingTekst, gebruikZin, groepeerGebruik } from "@/lib/beeldbank-beheer";
import { AdminNav, Melding } from "../../AdminNav";
import { BeeldUpload } from "../BeeldUpload";
import { StatusBadge, SterkVergrootBadge, TeKleinBadge, VergrootBadge } from "../badges";
import { vergroot, zetTerug } from "../acties";
import { GegevensFormulier } from "./GegevensFormulier";
import { haalLichaamstypes } from "@/lib/lichaamstypes";
import { VerwijderKnop } from "./VerwijderKnop";
import { VerzendKnop } from "../../berichten/Knoppen";
import { kaart, knop, tekstFout, tekstZacht } from "@/components/admin/stijl";
import { AdminKop } from "@/components/admin/AdminKop";
import { UitlegIcoon } from "@/components/admin/Uitleg";

export const dynamic = "force-dynamic";
// Afmetingen bepalen en uploads verwerken (sharp) kan even duren.
export const maxDuration = 120;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FOUTEN: Record<string, string> = {
  terugzetten: "De vorige versie kon niet worden teruggezet. Probeer het nog een keer.",
  "in-gebruik": "Dit beeld wordt nog gebruikt en kan daarom niet worden verwijderd.",
  verwijderen: "Verwijderen is niet gelukt. Probeer het opnieuw.",
  vergroten: "Vergroten is niet gelukt. Probeer het opnieuw, of vervang het beeld door een grotere versie.",
};

export default async function BeeldPagina({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ nieuw?: string; teruggezet?: string; fout?: string; vergroot?: string }>;
}) {
  await vereisBeheerder("advies");
  const { id } = await params;
  const { nieuw, teruggezet, fout, vergroot: isNetVergroot } = await searchParams;
  if (!UUID.test(id)) notFound();

  const { data } = await adminClient().from("beelden").select(BEELD_KOLOMMEN).eq("id", id).maybeSingle();
  const beeld = data as Beeld | null;
  if (!beeld) notFound();

  const downloadPad = beeld.origineel_pad ?? beeld.pad;
  const extensie = downloadPad.split(".").pop() ?? "jpg";
  const [urls, download, gebruik] = await Promise.all([
    beeldUrls([beeld.pad, beeld.vorige_pad ?? ""]),
    downloadUrl(downloadPad, `${beeld.naam ?? beeld.code}.${extensie}`),
    gebruikVan(beeld.id),
  ]);
  const groepen = groepeerGebruik(gebruik);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-6 sm:p-8">
      <AdminNav actief="/admin/beeldbank" />

      <AdminKop
        terug={{ href: "/admin/beeldbank", label: "Terug naar de beeldbank" }}
        titel={beeld.code}
        titelKlasse="font-mono"
        naastTitel={
          <>
            <StatusBadge status={beeld.status} />
            {isTeKlein(beeld) && <TeKleinBadge />}
            {isSterkVergroot(beeld) ? (
              <SterkVergrootBadge procent={bronProcent(beeld.vergroot_factor)} />
            ) : (
              isVergroot(beeld.pad) && <VergrootBadge />
            )}
          </>
        }
      >
        <p className={`break-all text-sm ${beeld.naam ? "" : `italic ${tekstZacht}`}`}>{beeld.naam ?? "(nog geen naam)"}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
          {groepen.length === 0 ? (
            <span className={tekstZacht}>Nog bij geen enkel type in gebruik.</span>
          ) : (
            <>
              <span className="font-medium">
                Gebruikt bij {groepen.length === 1 ? "type" : `${groepen.length} types`}:
              </span>
              {groepen.map((g) => (
                <a
                  key={g.type_sleutel}
                  href="#gebruik"
                  title={g.type_titel}
                  className="rounded-full bg-accent-zacht px-2 py-0.5 font-mono text-xs hover:underline"
                >
                  {g.type_sleutel}
                </a>
              ))}
            </>
          )}
        </div>
      </AdminKop>

      {nieuw && (
        <Melding soort="ok">
          Het nieuwe beeld is toegevoegd als {beeld.code}. Geef het hieronder een naam en vul de gegevens aan.
        </Melding>
      )}
      {teruggezet && <Melding soort="ok">De vorige versie is teruggezet.</Melding>}
      {isNetVergroot && (
        <Melding soort="ok">
          Het beeld is vergroot tot {afmetingTekst(beeld.breedte, beeld.hoogte)} en staat zo in alle hand-outs. Niet
          tevreden? Zet hieronder de vorige versie terug.
        </Melding>
      )}
      {fout && FOUTEN[fout] && <Melding soort="fout">{FOUTEN[fout]}</Melding>}

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className={kaart}>
          <div className="flex min-h-64 items-center justify-center rounded-xl bg-white p-4">
            {urls[beeld.pad] ? (
              // eslint-disable-next-line @next/next/no-img-element -- tijdelijke signed URL
              <img src={urls[beeld.pad]} alt={beeld.naam ?? beeld.code} className="max-h-[28rem] max-w-full object-contain" />
            ) : (
              <span className="text-sm text-black/40">Geen voorbeeld beschikbaar</span>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="flex flex-wrap items-center gap-2">
              Huidig bestand: <strong>{afmetingTekst(beeld.breedte, beeld.hoogte)}</strong>
              {isTeKlein(beeld) && <TeKleinBadge />}
            </span>
            {download && (
              <a
                href={download}
                className="text-accent underline underline-offset-4"
                data-uitleg="Bewaart deze foto op je computer."
              >
                Origineel downloaden
              </a>
            )}
          </div>
          {isTeKlein(beeld) && (
            <form action={vergroot} className="flex flex-col gap-2 rounded-xl border border-red-200 p-3 dark:border-red-900">
              <input type="hidden" name="id" value={beeld.id} />
              <p className={`text-sm ${tekstFout}`}>
                Dit beeld is kleiner dan het minimum ({STANDAARD_EISEN.min_breedte} × {STANDAARD_EISEN.min_hoogte} px) en
                kan in de PDF onscherp worden.
              </p>
              <p className="text-sm text-foreground/70">
                Vergroot het automatisch: het wordt scherp vergroot (met lichte verscherping) en de huidige versie blijft
                bewaard. Het beste resultaat geeft nog steeds een grotere foto (hiernaast vervangen).
              </p>
              <VerzendKnop
                bezig="Bezig met vergroten… (dit kan even duren)"
                className={`${knop} w-fit`}
                data-uitleg="De computer maakt de foto groter. De oude foto bewaren we, dus je kunt terug."
              >
                Vergroten naar {STANDAARD_EISEN.min_breedte} × {STANDAARD_EISEN.min_hoogte} px
              </VerzendKnop>
            </form>
          )}
          {isSterkVergroot(beeld) ? (
            <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">
              Dit beeld is flink vergroot: de oude foto was maar {bronProcent(beeld.vergroot_factor)}% van de maat die
              nodig is. Daardoor kan het wat wazig zijn. Vervang het liefst door een scherpere, grotere foto via ‘Beeld vervangen’.
            </p>
          ) : (
            isVergroot(beeld.pad) && (
              <p className="text-sm text-foreground/70">
                Dit beeld is automatisch vergroot. Oogt het in de PDF onscherp, vervang het dan door een grotere versie.
              </p>
            )
          )}
        </section>

        <section className={kaart}>
          <h2 className="text-lg font-semibold">
            Beeld vervangen
            <UitlegIcoon tekst="Zet een nieuwe foto in plaats van deze. Hij verandert dan in alle hand-outs tegelijk." />
          </h2>
          <div className="rounded-xl bg-accent-zacht p-4 text-sm leading-relaxed">
            <p className="mb-2 font-medium">Zo lever je een beeld aan</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Verhouding: <strong>{verhoudingLabel(STANDAARD_EISEN.verhouding_b, STANDAARD_EISEN.verhouding_h)}</strong>{" "}
                — de standaard voor alle beelden, zodat ze in de PDF even groot in een raster staan
              </li>
              <li>
                Ideaal formaat: <strong>{IDEAAL_FORMAAT.breedte} × {IDEAAL_FORMAAT.hoogte} px</strong>; minimaal{" "}
                {STANDAARD_EISEN.min_breedte} × {STANDAARD_EISEN.min_hoogte} px
              </li>
              <li>Niet precies 2:3? Dan vullen we het beeld zonder bijsnijden aan met wit</li>
              <li>Bestandstype: JPG, PNG of WebP, maximaal 15 MB</li>
              <li>Tip: teken op een wit of transparant canvas, met wat ruimte rondom</li>
            </ul>
          </div>
          <p className="text-sm text-foreground/70">
            We controleren het beeld eerst. Is het te klein, dan zie je meteen waarom en blijft het huidige beeld staan.
          </p>
          <BeeldUpload beeldId={beeld.id} label="Kies een nieuw bestand" />

          {beeld.vorige_pad && (
            <form action={zetTerug} className="flex flex-col gap-2 border-t border-black/10 pt-4 dark:border-white/15">
              <input type="hidden" name="id" value={beeld.id} />
              <div className="flex items-center gap-3">
                {urls[beeld.vorige_pad] && (
                  // eslint-disable-next-line @next/next/no-img-element -- tijdelijke signed URL
                  <img src={urls[beeld.vorige_pad]} alt="Vorige versie" className="h-16 w-16 rounded bg-white object-contain" />
                )}
                <p className="text-sm text-foreground/70">
                  Niet tevreden met de nieuwe versie? Zet de vorige versie terug.
                </p>
              </div>
              <VerzendKnop
                bezig="Bezig met terugzetten…"
                className="w-fit rounded-full border border-black/20 px-5 py-2 text-sm hover:border-accent disabled:opacity-50 dark:border-white/25"
                data-uitleg="Zet de foto van vóór de laatste wijziging terug, in alle hand-outs."
              >
                Vorige versie terugzetten
              </VerzendKnop>
            </form>
          )}
        </section>
      </div>

      <section className={kaart}>
        <h2 className="text-lg font-semibold">
          Gegevens
          <UitlegIcoon tekst="Hiermee vind je de foto terug. Alleen het bijschrift ziet de klant." />
        </h2>
        <GegevensFormulier
          beeld={beeld}
          figuren={(await haalLichaamstypes()).map((t) => ({ code: t.code, naam: t.naam }))}
        />
      </section>

      <section className={kaart} id="gebruik">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">
            Waar wordt dit beeld gebruikt?
            <UitlegIcoon tekst="In deze hand-outs staat de foto. Klik op een naam om daarheen te gaan." />
          </h2>
          <p className="text-sm text-foreground/70">
            {gebruik.length === 0
              ? "Dit beeld wordt (nog) in geen enkel adviestype gebruikt."
              : `Dit beeld staat ${gebruikZin(gebruik.length, groepen.length)}. Vervang je het beeld, dan krijgen ze allemaal automatisch de nieuwe versie.`}
          </p>
        </div>
        {groepen.length > 0 && (
          <ul className="grid gap-2 sm:grid-cols-2">
            {groepen.map((g) => (
              <li key={g.type_sleutel} className="rounded-lg border border-black/10 px-3 py-2 text-sm dark:border-white/15">
                <Link
                  href={`/admin/types/${encodeURIComponent(g.type_sleutel)}`}
                  className="font-medium hover:underline"
                >
                  <span className="font-mono">{g.type_sleutel}</span> · {g.type_titel}
                </Link>
                <ul className="mt-1 flex flex-col gap-0.5">
                  {g.secties.map((s) => (
                    <li key={s.sectie_id}>
                      <Link
                        href={`/admin/types/${encodeURIComponent(s.type_sleutel)}#sectie-${s.sectie_id}`}
                        className="text-accent underline underline-offset-4"
                      >
                        {s.kop}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={kaart}>
        <h2 className="text-lg font-semibold">
          Beeld verwijderen
          <UitlegIcoon tekst="Weggooien kan alleen als geen enkele hand-out de foto nog gebruikt." />
        </h2>
        {gebruik.length === 0 ? (
          <>
            <p className="text-sm text-foreground/70">
              Dit beeld wordt nergens gebruikt en kan dus veilig worden verwijderd. Dit kan niet ongedaan worden
              gemaakt.
            </p>
            <VerwijderKnop id={beeld.id} code={beeld.code} />
          </>
        ) : (
          <p className="text-sm text-foreground/70">
            Verwijderen kan alleen als een beeld nergens meer gebruikt wordt. Haal het eerst weg uit de adviestypes
            hierboven.
          </p>
        )}
      </section>
    </main>
  );
}
