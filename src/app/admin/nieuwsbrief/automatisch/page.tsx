import type { Metadata } from "next";
import Link from "next/link";
import { vereisBeheerder } from "@/lib/admin-auth";
import { adminClient } from "@/lib/supabase/admin";
import { toonPercentage } from "@/lib/nieuwsbrief/rapport";
import { SJABLONEN, beschrijfMoment, type Trigger } from "@/lib/nieuwsbrief/sjablonen";
import { statistiekPerCampagne } from "@/lib/nieuwsbrief/campagne-statistiek";
import { Melding } from "../../AdminNav";
import { ActiefBadge, NieuwsbriefKop } from "../_editor/onderdelen";
import { VerwijderKnop } from "../_editor/VerwijderKnop";
import { maakAutomatisering, verwijderAutomatisering } from "./acties";
import { kaart, knopKlein, knopSecundair, tekstZacht } from "@/components/admin/stijl";
import { AdminKop } from "@/components/admin/AdminKop";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { laadFoutTekst } from "@/components/admin/editor/foutmelding";
import { WachtKnop } from "@/components/admin/WachtKnop";

export const metadata: Metadata = { title: "Automatische mails · Beheer" };

export const dynamic = "force-dynamic";

const FOUTEN: Record<string, string> = {
  aanmaken: "De automatische mail kon niet worden aangemaakt. Probeer het opnieuw.",
  verwijderen: "Zet de automatische mail eerst uit voordat je hem verwijdert.",
  onbekend: "Deze automatische mail bestaat niet (meer).",
};

interface Rij {
  id: string;
  naam: string;
  onderwerp: string;
  trigger: Trigger | null;
  trigger_tag: string | null;
  vertraging_dagen: number;
  actief: boolean;
}

export default async function AutomatischOverzicht({ searchParams }: { searchParams: Promise<{ fout?: string; verwijderd?: string }> }) {
  await vereisBeheerder("nieuwsbrief");
  const { fout, verwijderd } = await searchParams;
  const { data, error } = await adminClient()
    .from("nb_campagnes")
    .select("id, naam, onderwerp, trigger, trigger_tag, vertraging_dagen, actief")
    .eq("soort", "automatisch")
    .order("aangemaakt_op");
  const autos = (data ?? []) as Rij[];
  const stats = await statistiekPerCampagne(autos.map((a) => a.id));

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <NieuwsbriefKop actief="/admin/nieuwsbrief/automatisch" pad={[{ label: "Automatische mails" }]} />
      <AdminKop
        titel="Automatische mails"
        beschrijving={
          <>
            Mails die vanzelf worden verstuurd, bijvoorbeeld een welkomstmail na het aanmelden of tips een week nadat een
            klant haar advies heeft ontvangen. Iedereen krijgt elke automatische mail maar één keer.
          </>
        }
      />

      {fout && <Melding soort="fout">{FOUTEN[fout] ?? "Er ging iets mis."}</Melding>}
      {verwijderd && <Melding soort="ok">De automatische mail is verwijderd.</Melding>}
      {error && <Melding soort="fout">{laadFoutTekst("De automatische mails", error)}</Melding>}

      {autos.length === 0 && !error && (
        <p className={`rounded-2xl border border-dashed border-black/15 px-5 py-6 text-center text-sm dark:border-white/20 ${tekstZacht}`}>
          Nog geen automatische mails. Begin hieronder met een van de voorbeelden.
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {autos.map((a) => {
          const t = stats.get(a.id);
          return (
            <li key={a.id} className={kaart}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <Link href={`/admin/nieuwsbrief/automatisch/${a.id}`} className="break-words font-medium hover:text-accent hover:underline">
                    {a.naam}
                  </Link>
                  <p className={`break-words text-sm ${tekstZacht}`}>{a.onderwerp || "(nog geen onderwerp)"}</p>
                </div>
                <ActiefBadge actief={a.actief} />
              </div>
              <p className={`text-xs ${tekstZacht}`}>{beschrijfMoment(a.trigger, a.vertraging_dagen, a.trigger_tag)}</p>
              {t && (
                <dl className="grid grid-cols-3 gap-x-4 text-sm sm:max-w-md">
                  <div>
                    <dt className={`text-xs ${tekstZacht}`}>
                      Verzonden <UitlegIcoon tekst="Zoveel mensen hebben deze mail gekregen." />
                    </dt>
                    <dd>{t.verzonden.toLocaleString("nl-NL")}</dd>
                  </div>
                  <div>
                    <dt className={`text-xs ${tekstZacht}`}>
                      Geopend <UitlegIcoon tekst="Hoeveel procent de mail opende. Dit is een schatting." />
                    </dt>
                    <dd>{toonPercentage(t.geopend, t.verzonden)}</dd>
                  </div>
                  <div>
                    <dt className={`text-xs ${tekstZacht}`}>
                      Geklikt <UitlegIcoon tekst="Hoeveel procent op een link in de mail klikte." />
                    </dt>
                    <dd>{toonPercentage(t.geklikt, t.verzonden)}</dd>
                  </div>
                </dl>
              )}
              <div className="flex flex-wrap gap-1.5">
                <Link
                  href={`/admin/nieuwsbrief/automatisch/${a.id}`}
                  className={knopKlein}
                  data-uitleg="Pas de tekst aan, of zet de mail aan of uit."
                >
                  Bewerken
                </Link>
                <Link
                  href={`/admin/nieuwsbrief/campagnes/${a.id}/rapport`}
                  className={knopKlein}
                  data-uitleg="Zie hoeveel mensen deze mail kregen, openden en klikten."
                >
                  Rapport
                </Link>
                {!a.actief && (
                  <VerwijderKnop
                    id={a.id}
                    naam={a.naam}
                    actie={verwijderAutomatisering}
                    extra="De cijfers van deze mail verdwijnen ook."
                    uitleg="Gooit deze mail en zijn cijfers weg. Terughalen kan niet."
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <section className={kaart}>
        <h2 className="text-lg font-semibold">
          Nieuwe automatische mail <UitlegIcoon tekst="Maak een mail die vanzelf weggaat. Hij staat eerst uit." />
        </h2>
        <p className={`text-sm ${tekstZacht}`}>Kies een voorbeeld om mee te beginnen. Je kunt alles daarna aanpassen; de mail staat pas aan als jij hem aanzet.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {SJABLONEN.map((s) => (
            <form key={s.sleutel} action={maakAutomatisering} className="flex flex-col gap-2 rounded-xl border border-black/10 p-4 dark:border-white/15">
              <input type="hidden" name="sjabloon" value={s.sleutel} />
              <p className="font-medium">{s.titel}</p>
              <p className={`flex-1 text-sm ${tekstZacht}`}>{s.uitleg}</p>
              <WachtKnop
                className={`${knopSecundair} w-fit`}
                bezig="Even geduld…"
                data-uitleg="Maakt een nieuwe mail met deze tekst. Hij staat nog uit; er gaat niets weg."
              >
                Gebruik dit voorbeeld
              </WachtKnop>
            </form>
          ))}
        </div>
        <form action={maakAutomatisering}>
          <WachtKnop
            className="text-sm text-accent underline underline-offset-4"
            bezig="Even geduld…"
            data-uitleg="Maakt een lege mail die je zelf vult. Hij staat nog uit."
          >
            Of begin met een lege mail
          </WachtKnop>
        </form>
      </section>
    </main>
  );
}
