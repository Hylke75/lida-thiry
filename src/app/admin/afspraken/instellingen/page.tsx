import Link from "next/link";
import { vereisBeheerder } from "@/lib/admin-auth";
import { AdminNav } from "../../AdminNav";
import { afspraakInstellingen, haalBeschikbaarheid, haalBlokkades, haalSoorten } from "@/lib/afspraken/data";
import { bedragLabel, centNaarEuroInvoer, duurLabel, type AfspraakSoort } from "@/lib/afspraken/regels";
import { datumLabel, tijdLabel, vandaagAmsterdam } from "@/lib/datum";
import {
  bewaarAlgemeen,
  bewaarBeschikbaarheid,
  bewaarSoort,
  verwijderBlokkade,
  verwijderSoort,
  voegBlokkadeToe,
} from "../acties";
import { Meldingen, NAV_AFSPRAKEN_INSTELLINGEN } from "../onderdelen";
import { BeschikbaarheidEditor } from "./BeschikbaarheidEditor";
import { invoer, kaart, knop, knopGevaarKlein, knopSecundair, tekstZacht } from "@/components/admin/stijl";
import { AdminKop } from "@/components/admin/AdminKop";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { WachtKnop } from "@/components/admin/WachtKnop";
import { InvoerBewaarder } from "@/components/admin/InvoerBewaarder";

export const dynamic = "force-dynamic";

function SoortVelden({ s }: { s?: AfspraakSoort }) {
  return (
    <>
      {s && <input type="hidden" name="id" value={s.id} />}
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span className={tekstZacht}>
          Naam * <UitlegIcoon tekst="Deze naam ziet de klant als ze een afspraak kiest." />
        </span>
        <input name="naam" required maxLength={120} defaultValue={s?.naam} placeholder="Bijv. Kleuradvies" className={invoer} />
      </label>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span className={tekstZacht}>
          Omschrijving (zichtbaar bij het boeken)
          <UitlegIcoon tekst="Korte uitleg voor de klant over deze afspraak. Staat op de website." />
        </span>
        <textarea name="omschrijving" rows={2} maxLength={2000} defaultValue={s?.omschrijving} className={invoer} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className={tekstZacht}>
          Duur (minuten) * <UitlegIcoon tekst="Hoe lang de afspraak duurt. De klant ziet dit op de website." />
        </span>
        <input name="duur_minuten" type="number" inputMode="numeric" required min={10} max={480} step={5} defaultValue={s?.duur_minuten ?? 60} className={invoer} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className={tekstZacht}>
          Buffer erna (minuten)
          <UitlegIcoon tekst="Pauze na de afspraak, bijvoorbeeld om op te ruimen. Dan kan niemand anders boeken." />
        </span>
        <input name="buffer_minuten" type="number" inputMode="numeric" min={0} max={240} step={5} defaultValue={s?.buffer_minuten ?? 15} className={invoer} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className={tekstZacht}>
          Prijs (€, 0 = gratis/niet tonen)
          <UitlegIcoon tekst="Deze prijs ziet de klant op de website. Ze betaalt dit niet online." />
        </span>
        <input name="prijs" inputMode="decimal" defaultValue={s ? centNaarEuroInvoer(s.prijs_cent) : ""} placeholder="0,00" className={invoer} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className={tekstZacht}>
          Aanbetaling (€, 0 = geen)
          <UitlegIcoon tekst="Dit bedrag betaalt de klant meteen online bij het boeken. Pas daarna staat de afspraak vast." />
        </span>
        <input
          name="aanbetaling"
          inputMode="decimal"
          defaultValue={s ? centNaarEuroInvoer(s.aanbetaling_cent) : ""}
          placeholder="0,00"
          className={invoer}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className={tekstZacht}>
          Locatie <UitlegIcoon tekst="Waar de afspraak is. De klant ziet dit bij het boeken en in de mail." />
        </span>
        <input name="locatie" maxLength={300} defaultValue={s?.locatie} placeholder="Adres, of ‘Online (videobellen)’" className={invoer} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className={tekstZacht}>
          Volgorde
          <UitlegIcoon tekst="Bepaalt de plek in de lijst op de website. Een lager getal staat bovenaan." />
        </span>
        <input name="volgorde" type="number" defaultValue={s?.volgorde ?? 0} className={invoer} />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="online" defaultChecked={s?.online ?? false} className="accent-accent" />
        Online afspraak
        <UitlegIcoon tekst="Aanvinken als je via de computer met de klant praat, niet in het echt." />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="actief" defaultChecked={s?.actief ?? true} className="accent-accent" />
        Actief (te boeken)
        <UitlegIcoon tekst="Zonder vinkje kunnen klanten dit niet meer boeken. Oude afspraken blijven staan." />
      </label>
    </>
  );
}

export default async function AfspraakInstellingen({ searchParams }: { searchParams: Promise<{ ok?: string; fout?: string }> }) {
  await vereisBeheerder("afspraken");
  const { ok, fout } = await searchParams;
  const nu = new Date();
  const [soorten, beschikbaarheid, blokkades, inst] = await Promise.all([
    haalSoorten(false).catch(() => []),
    haalBeschikbaarheid().catch(() => []),
    haalBlokkades(new Date(nu.getTime() - 86_400_000), new Date(nu.getTime() + 5 * 365 * 86_400_000)).catch(() => []),
    afspraakInstellingen(),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 p-4 sm:p-8">
      <AdminNav actief={NAV_AFSPRAKEN_INSTELLINGEN} />
      <AdminKop
        terug={{ href: "/admin/afspraken", label: "Afspraken" }}
        titel="Instellingen voor afspraken"
        beschrijving={
          <>
            De teksten van het formulier en de mails pas je aan in{" "}
            <Link href="/admin/teksten/afspraken" className="underline underline-offset-4">
              Teksten → Afspraken
            </Link>
            . Alle tijden zijn Nederlandse tijd.
          </>
        }
      />

      <Meldingen ok={ok} fout={fout} />

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">
          Soorten afspraken
          <UitlegIcoon tekst="De afspraken die klanten kunnen kiezen. Klik op een soort om hem aan te passen." />
        </h2>
        {soorten.length === 0 && <p className={`text-sm ${tekstZacht}`}>Nog geen soorten. Voeg er hieronder een toe.</p>}
        <ul className="flex flex-col gap-2">
          {soorten.map((s) => (
            <li key={s.id}>
              <details className="rounded-xl border border-black/10 bg-kaart dark:border-white/15">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <span className="font-medium">
                    {s.naam}
                    {!s.actief && <span className={`ml-2 text-xs ${tekstZacht}`}>(inactief)</span>}
                  </span>
                  <span className={tekstZacht}>
                    {duurLabel(s.duur_minuten)}
                    {s.prijs_cent ? ` · ${bedragLabel(s.prijs_cent)}` : ""}
                    {s.aanbetaling_cent ? ` · aanbetaling ${bedragLabel(s.aanbetaling_cent)}` : ""}
                  </span>
                </summary>
                <div className="flex flex-col gap-3 border-t border-black/10 p-4 dark:border-white/15">
                  <form action={bewaarSoort} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <InvoerBewaarder sleutel={`afspraak-soort-${s.id}`} herstel={Boolean(fout)} />
                    <SoortVelden s={s} />
                    <div className="sm:col-span-2">
                      <WachtKnop
                        className={knop}
                        bezig="Opslaan…"
                        data-uitleg="Klanten zien je wijziging meteen op de website. Gemaakte afspraken veranderen niet."
                      >
                        Opslaan
                      </WachtKnop>
                    </div>
                  </form>
                  <form action={verwijderSoort} className="flex justify-end">
                    <input type="hidden" name="id" value={s.id} />
                    <WachtKnop
                      className={knopGevaarKlein}
                      bezig="Verwijderen…"
                      bevestiging={`De soort ‘${s.naam}’ verwijderen? Dit kun je niet terugdraaien.`}
                      data-uitleg="Lukt alleen als niemand dit ooit heeft geboekt. Anders: haal het vinkje bij ‘Actief’ weg."
                    >
                      Soort verwijderen
                    </WachtKnop>
                  </form>
                </div>
              </details>
            </li>
          ))}
        </ul>
        <details className={kaart}>
          <summary className="cursor-pointer font-medium" data-uitleg="Klik om een nieuwe soort afspraak te maken.">
            + Nieuwe soort afspraak
          </summary>
          <form action={bewaarSoort} className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InvoerBewaarder sleutel="afspraak-soort-nieuw" herstel={Boolean(fout)} />
            <SoortVelden />
            <div className="sm:col-span-2">
              <WachtKnop
                className={knop}
                bezig="Toevoegen…"
                data-uitleg="Maakt de nieuwe soort. Staat ‘Actief’ aan, dan kunnen klanten hem meteen boeken."
              >
                Toevoegen
              </WachtKnop>
            </div>
          </form>
        </details>
      </section>

      <section className={kaart}>
        <h2 className="text-lg font-semibold">
          Vaste beschikbaarheid
          <UitlegIcoon tekst="Op deze tijden kunnen klanten zelf een afspraak maken op de website." />
        </h2>
        <p className={`text-sm ${tekstZacht}`}>
          Per weekdag een of meer tijdblokken. Een afspraak moet helemaal binnen één blok passen; begintijden liggen op hele kwartieren.
        </p>
        <BeschikbaarheidEditor begin={beschikbaarheid} actie={bewaarBeschikbaarheid} />
      </section>

      <section className={kaart}>
        <h2 className="text-lg font-semibold">
          Vrije dagen en blokkades
          <UitlegIcoon tekst="Dagen of uren waarop klanten niet kunnen boeken. Afspraken die er al zijn blijven staan." />
        </h2>
        <p className={`text-sm ${tekstZacht}`}>Op deze momenten kan er niet geboekt worden (vakantie, cursus, …). Zonder tijden geldt de hele dag.</p>
        {blokkades.length > 0 && (
          <ul className="flex flex-col gap-2">
            {blokkades.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/10 px-3 py-2 text-sm dark:border-white/15">
                <span>
                  <span className="first-letter:uppercase">{datumLabel(b.van)}</span> {tijdLabel(b.van)} – {datumLabel(b.tot)} {tijdLabel(b.tot)}
                  {b.reden && <span className={tekstZacht}> · {b.reden}</span>}
                </span>
                <form action={verwijderBlokkade}>
                  <input type="hidden" name="id" value={b.id} />
                  <WachtKnop
                    className={knopGevaarKlein}
                    bezig="Verwijderen…"
                    data-uitleg="Haalt deze vrije dag weg. Klanten kunnen dan weer boeken op die tijd."
                  >
                    Verwijderen
                  </WachtKnop>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={voegBlokkadeToe} className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-4">
          <InvoerBewaarder sleutel="afspraak-blokkade-nieuw" herstel={Boolean(fout)} />
          <label className="flex flex-col gap-1 text-sm">
            <span className={tekstZacht}>
              Van datum * <UitlegIcoon tekst="De eerste dag dat klanten niet kunnen boeken." />
            </span>
            <input type="date" name="van_datum" required min={vandaagAmsterdam(nu)} className={invoer} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className={tekstZacht}>
              Vanaf tijd <UitlegIcoon tekst="Leeg laten is de hele dag. Of vul in vanaf hoe laat." />
            </span>
            <input type="time" name="van_tijd" className={invoer} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className={tekstZacht}>
              Tot en met datum <UitlegIcoon tekst="De laatste vrije dag. Leeg laten is maar één dag." />
            </span>
            <input type="date" name="tot_datum" min={vandaagAmsterdam(nu)} className={invoer} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className={tekstZacht}>
              Tot tijd <UitlegIcoon tekst="Tot hoe laat je niet kunt. Leeg laten is tot het eind van de dag." />
            </span>
            <input type="time" name="tot_tijd" className={invoer} />
          </label>
          <label className="flex flex-col gap-1 text-sm min-[420px]:col-span-2 sm:col-span-3">
            <span className={tekstZacht}>
              Reden (alleen voor jezelf) <UitlegIcoon tekst="Bijvoorbeeld ‘vakantie’. De klant ziet dit niet." />
            </span>
            <input name="reden" maxLength={200} placeholder="Bijv. vakantie" className={invoer} />
          </label>
          <div className="flex items-end min-[420px]:col-span-2 sm:col-span-1">
            <WachtKnop
              className={knopSecundair}
              bezig="Toevoegen…"
              data-uitleg="Klanten kunnen op deze tijd niet meer boeken. Afspraken die er al zijn blijven staan."
            >
              Toevoegen
            </WachtKnop>
          </div>
        </form>
      </section>

      <section className={kaart}>
        <h2 className="text-lg font-semibold">
          Boekingsregels
          <UitlegIcoon tekst="Regels voor klanten die zelf boeken op de website. Plan jij zelf in, dan gelden ze niet." />
        </h2>
        <form action={bewaarAlgemeen} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className={tekstZacht}>
              Minimaal vooraf boeken (uren)
              <UitlegIcoon tekst="Bijvoorbeeld 24: dan kan niemand voor morgen om deze tijd nog boeken." />
            </span>
            <input type="number" name="min_vooraf_uren" min={0} max={1440} required defaultValue={inst.minVoorafUren} className={invoer} />
            <span className={`text-xs ${tekstZacht}`}>Geldt ook voor zelf annuleren door de klant.</span>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className={tekstZacht}>
              Maximaal vooruit boeken (dagen)
              <UitlegIcoon tekst="Hoe ver vooruit klanten kunnen boeken. Bij 60 kan dat tot twee maanden vooruit." />
            </span>
            <input type="number" name="max_vooruit_dagen" min={1} max={730} required defaultValue={inst.maxVooruitDagen} className={invoer} />
          </label>
          <label className="flex items-start gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="handmatig" defaultChecked={inst.handmatigBevestigen} className="mt-1 accent-accent" />
            <span>
              Afspraken zonder aanbetaling handmatig bevestigen
              <UitlegIcoon tekst="Aan: jij zegt eerst ja voor de afspraak doorgaat. Uit: de afspraak staat meteen vast." />
              <span className={`block text-xs ${tekstZacht}`}>
                De klant krijgt dan eerst een ontvangstbevestiging; jij bevestigt de afspraak in het beheer. Met aanbetaling is een afspraak na betaling altijd bevestigd.
              </span>
            </span>
          </label>
          <div className="sm:col-span-2">
            <WachtKnop
              className={knop}
              bezig="Opslaan…"
              data-uitleg="Bewaart deze regels. Ze gelden meteen voor nieuwe boekingen op de website."
            >
              Opslaan
            </WachtKnop>
          </div>
        </form>
      </section>
    </main>
  );
}
