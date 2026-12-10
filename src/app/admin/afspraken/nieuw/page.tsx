import Link from "next/link";
import { vereisBeheerder } from "@/lib/admin-auth";
import { AdminNav } from "../../AdminNav";
import { haalSoorten } from "@/lib/afspraken/data";
import { duurLabel, MAX } from "@/lib/afspraken/regels";
import { vandaagAmsterdam } from "@/lib/datum";
import { maakAfspraak } from "../acties";
import { Meldingen, NAV_AFSPRAKEN } from "../onderdelen";
import { invoer, kaartVlak, knop, tekstZacht } from "@/components/admin/stijl";
import { AdminKop } from "@/components/admin/AdminKop";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { WachtKnop } from "@/components/admin/WachtKnop";
import { InvoerBewaarder } from "@/components/admin/InvoerBewaarder";

export const dynamic = "force-dynamic";

export default async function NieuweAfspraak({ searchParams }: { searchParams: Promise<{ ok?: string; fout?: string }> }) {
  await vereisBeheerder("afspraken");
  const { ok, fout } = await searchParams;
  const soorten = await haalSoorten(false).catch(() => []);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <AdminNav actief={NAV_AFSPRAKEN} />
      <AdminKop
        terug={{ href: "/admin/afspraken", label: "Alle afspraken" }}
        titel="Afspraak inplannen"
        beschrijving={
          <>
            Bijvoorbeeld na een telefoontje. Je kunt hier ook buiten je vaste beschikbaarheid plannen; er komt geen aanbetaling bij.
          </>
        }
      />
      <Meldingen ok={ok} fout={fout} />

      {soorten.length === 0 ? (
        <p className="text-sm">
          Maak eerst een soort afspraak aan bij{" "}
          <Link href="/admin/afspraken/instellingen" className="text-accent underline underline-offset-4">
            Instellingen
          </Link>
          .
        </p>
      ) : (
        <form action={maakAfspraak} className={`${kaartVlak} grid grid-cols-1 gap-4 sm:grid-cols-2`}>
          {/* Bij een foutmelding (bijv. overlap) blijft alles wat je invulde staan. */}
          <InvoerBewaarder sleutel="afspraak-nieuw" herstel={Boolean(fout)} />
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className={tekstZacht}>Soort afspraak *</span>
            <select name="soort" required className={invoer} defaultValue={soorten.find((s) => s.actief)?.id ?? soorten[0].id}>
              {soorten.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.naam} ({duurLabel(s.duur_minuten)}){s.actief ? "" : " – inactief"}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className={tekstZacht}>Datum *</span>
            <input type="date" name="datum" required min={vandaagAmsterdam(new Date())} className={invoer} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className={tekstZacht}>Begintijd *</span>
            <input type="time" name="tijd" required step={300} className={invoer} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className={tekstZacht}>Duur in minuten (leeg = duur van de soort)</span>
            <input type="number" name="duur" inputMode="numeric" min={5} max={720} step={5} className={invoer} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className={tekstZacht}>
              Status
              <UitlegIcoon tekst="‘Bevestigd’ betekent: de afspraak staat vast. Bij ‘Aangevraagd’ bevestig je hem later zelf." />
            </span>
            <select name="status" defaultValue="bevestigd" className={invoer}>
              <option value="bevestigd">Bevestigd</option>
              <option value="aangevraagd">Aangevraagd (nog bevestigen)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className={tekstZacht}>Naam *</span>
            <input name="naam" required maxLength={MAX.naam} className={invoer} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className={tekstZacht}>
              E-mailadres *
              <UitlegIcoon tekst="Hier gaat de mail naartoe. De klant komt ook in je adresboek." />
            </span>
            <input name="email" type="email" required maxLength={MAX.email} className={invoer} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className={tekstZacht}>Telefoon</span>
            <input name="telefoon" type="tel" autoComplete="off" maxLength={MAX.telefoon} className={invoer} />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className={tekstZacht}>Opmerking (bijv. wat de klant al vertelde)</span>
            <textarea name="opmerking" rows={3} maxLength={MAX.opmerking} className={invoer} />
          </label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="mail" defaultChecked className="accent-accent" />
            Stuur de klant een bevestiging met agendabestand (alleen bij ‘Bevestigd’)
          </label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="toch" className="accent-accent" />
            Toch inplannen als de tijd overlapt met een andere afspraak of blokkade
            <UitlegIcoon tekst="Zonder vinkje krijg je een waarschuwing als die tijd al bezet is." />
          </label>
          <div className="sm:col-span-2">
            <WachtKnop
              className={knop}
              bezig="Inplannen…"
              data-uitleg="Zet de afspraak in je agenda. De klant krijgt alleen een mail als je dat aanvinkt."
            >
              Inplannen
            </WachtKnop>
          </div>
        </form>
      )}
    </main>
  );
}
