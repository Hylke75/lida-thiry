import Link from "next/link";
import { notFound } from "next/navigation";
import { vereisBeheerder } from "@/lib/admin-auth";
import { UUID_PATROON } from "@/lib/nieuwsbrief/links";
import { datumTijd } from "@/lib/nieuwsbrief/contactregels";
import { STATUS_LABEL as NB_STATUS_LABEL, type ContactStatus } from "@/lib/nieuwsbrief/doelgroep";
import { ontleedSleutel } from "@/lib/adviestypes-beheer";
import { haalLichaamstypes } from "@/lib/lichaamstypes";
import { formatteerBedrag } from "@/lib/prijs";
import { RELATIE_BRON_LABEL } from "@/lib/relaties/regels";
import { alleRelatieTags, geschiedenis, relatieOpId } from "@/lib/relaties/beheer";
import { bouwTijdlijn } from "@/lib/relaties/tijdlijn";
import { weergaveNaam } from "@/lib/relaties/zoeken";
import { alleenToegestaan, bouwKlantTijdlijn, voegTijdlijnenSamen, type KlantSoort } from "@/lib/relaties/klant-tijdlijn";
import { STATUS_LABEL as AFSPRAAK_STATUS_LABEL, type AfspraakStatus } from "@/lib/afspraken/regels";
import { REVIEW_STATUS_LABEL, type ReviewStatus } from "@/lib/reviews/regels";
import { magPad } from "@/lib/rollen";
import { BETAALDE_STATUSSEN, statusLabel } from "@/lib/admin/status";
import { AdminNav, Melding } from "../../AdminNav";
import { meldAanVoorNieuwsbriefActie, vergeetActie, voegNotitieToeActie } from "../acties";
import { KopieerKnop } from "../Knoppen";
import { RelatieFormulier } from "../RelatieFormulier";
import { BERICHT_STATUS_LABEL, Badges, PAD } from "../ui";
import { invoer, kaart, knop, knopGevaarKlein, knopKlein, tekstZacht } from "@/components/admin/stijl";
import { datum } from "@/lib/datum";
import { AdminKop } from "@/components/admin/AdminKop";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { WachtKnop } from "@/components/admin/WachtKnop";
import { klantExtra } from "./klantgegevens";

export const dynamic = "force-dynamic";

const SOORT_STIJL: Record<KlantSoort, { label: string; kleur: string }> = {
  relatie: { label: "Adresboek", kleur: "bg-black/30 dark:bg-white/40" },
  bestelling: { label: "Bestelling", kleur: "bg-emerald-500" },
  advies: { label: "Advies", kleur: "bg-emerald-300" },
  terugbetaling: { label: "Terugbetaling", kleur: "bg-red-500" },
  nieuwsbrief: { label: "Nieuwsbrief", kleur: "bg-sky-500" },
  mail: { label: "Nieuwsbrief", kleur: "bg-sky-300" },
  bericht: { label: "Bericht", kleur: "bg-amber-500" },
  afspraak: { label: "Afspraak", kleur: "bg-violet-500" },
  review: { label: "Review", kleur: "bg-yellow-400" },
  cadeaubon: { label: "Cadeaubon", kleur: "bg-pink-500" },
};

export default async function RelatiePagina({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; fout?: string }>;
}) {
  const ik = await vereisBeheerder("adresboek");
  const mag = (pad: string) => magPad(ik.rol, pad);
  const [{ id }, { ok, fout }] = await Promise.all([params, searchParams]);
  if (!UUID_PATROON.test(id)) notFound();
  const r = await relatieOpId(id);
  if (!r) notFound();

  const [g, tags, lichaamstypes] = await Promise.all([
    geschiedenis(r),
    alleRelatieTags().catch(() => [] as string[]),
    haalLichaamstypes().catch(() => []),
  ]);
  const typeNaam = new Map(lichaamstypes.map((t) => [t.code, t.naam]));
  const figuurtype = (sleutel: string) => {
    const o = ontleedSleutel(sleutel);
    const naam = o ? typeNaam.get(o.letter) : undefined;
    return naam ? `${sleutel} (${naam})` : sleutel;
  };

  const extra = await klantExtra({
    relatieId: r.id,
    email: r.email,
    orderIds: g.bestellingen.map((o) => o.id),
    mag: {
      afspraken: mag("/admin/afspraken"),
      reviews: mag("/admin/reviews"),
      cadeaubonnen: mag("/admin/cadeaubonnen"),
      bestellingen: mag("/admin/order"),
    },
  });

  const basisTijdlijn = bouwTijdlijn({
    relatie: { aangemaakt_op: r.aangemaakt_op, bijgewerkt_op: r.bijgewerkt_op, bronLabel: RELATIE_BRON_LABEL[r.bron] ?? r.bron },
    ...g,
    labels: {
      orderStatus: statusLabel,
      bedrag: (cent, valuta) => formatteerBedrag(cent, valuta ?? "EUR"),
      figuurtype,
      nieuwsbriefStatus: (s) => NB_STATUS_LABEL[s as ContactStatus] ?? s,
      berichtStatus: (s) => BERICHT_STATUS_LABEL[s] ?? s,
    },
  });
  const klantTijdlijn = bouwKlantTijdlijn({
    adviezen: g.bestellingen,
    ...extra,
    labels: {
      bedrag: (cent, valuta) => formatteerBedrag(cent, valuta ?? "EUR"),
      afspraakStatus: (s) => AFSPRAAK_STATUS_LABEL[s as AfspraakStatus] ?? s,
      reviewStatus: (s) => REVIEW_STATUS_LABEL[s as ReviewStatus] ?? s,
      datumTijd,
    },
  });
  // Alleen onderdelen die deze beheerder mag openen (zie Beheerders → Wie mag wat?).
  const tijdlijn = alleenToegestaan(voegTijdlijnenSamen(basisTijdlijn, klantTijdlijn), mag);

  const naam = weergaveNaam(r);
  const k = {
    klant: g.bestellingen.some((o) => BETAALDE_STATUSSEN.includes(o.status)),
    nieuwsbrief: g.nieuwsbrief?.status === "aangemeld",
    bericht: g.berichten.some((b) => b.status !== "spam"),
  };
  const adres = [r.straat, [r.postcode, r.plaats].filter(Boolean).join("  "), r.land && r.land !== "Nederland" ? r.land : null]
    .filter(Boolean)
    .join("\n");
  const adresMetNaam = [naam, r.bedrijf && r.bedrijf !== naam ? r.bedrijf : null, adres].filter(Boolean).join("\n");
  const tel = r.telefoon?.replace(/[^\d+]/g, "");

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <AdminNav actief="/admin/adresboek" />
      <AdminKop
        terug={{ href: PAD, label: "Adresboek" }}
        titel={naam}
        naastTitel={<Badges k={k} />}
        beschrijving={
          <>
            {RELATIE_BRON_LABEL[r.bron]} · in het adresboek sinds {datum(r.aangemaakt_op)}
            {r.tags.length > 0 && (
              <>
                {" · "}
                {r.tags.map((t) => (
                  <Link key={t} href={`${PAD}?tag=${encodeURIComponent(t)}`} className="mr-1 rounded-full bg-accent-zacht px-2 py-0.5 text-xs text-accent">
                    {t}
                  </Link>
                ))}
              </>
            )}
          </>
        }
      >
        <div className="mt-1 flex flex-wrap gap-2">
          {r.email && (
            <a href={`mailto:${r.email}`} className={knopKlein} data-uitleg="Opent je eigen mailprogramma met dit adres al ingevuld.">
              Mail sturen
            </a>
          )}
          {tel && (
            <a href={`tel:${tel}`} className={knopKlein} data-uitleg="Op je telefoon belt dit meteen dit nummer.">
              Bel {r.telefoon}
            </a>
          )}
          {adres && (
            <KopieerKnop tekst={adresMetNaam} className={knopKlein} uitleg="Kopieert naam en adres. Plak het daarna bijvoorbeeld op een envelop-etiket.">
              Adres kopiëren
            </KopieerKnop>
          )}
          <Link
            href={`${PAD}/dubbel?a=${r.id}`}
            className={knopKlein}
            data-uitleg="Staat deze persoon er twee keer in? Voeg de twee dan samen tot één."
          >
            Samenvoegen met…
          </Link>
        </div>
      </AdminKop>

      {ok && <Melding soort="ok">{ok}</Melding>}
      {fout && <Melding soort="fout">{fout}</Melding>}

      <section className={kaart}>
        <h2 className="text-lg font-semibold">
          Gegevens <UitlegIcoon tekst="Wat je over deze persoon weet. Alleen jij ziet dit." />
        </h2>
        {/* key: na opslaan of een nieuwe notitie opnieuw beginnen met de actuele waarden. */}
        <RelatieFormulier key={r.bijgewerkt_op} relatie={r} tags={tags} />
      </section>

      <section className={kaart}>
        <h2 className="text-lg font-semibold">
          Notitie toevoegen <UitlegIcoon tekst="Schrijf iets op over deze persoon. De datum komt er vanzelf bij." />
        </h2>
        <form action={voegNotitieToeActie} className="flex flex-col gap-2">
          <input type="hidden" name="id" value={r.id} />
          <textarea
            name="notitie"
            rows={3}
            required
            maxLength={5000}
            placeholder="Bijvoorbeeld: belde over een kleuradvies, terugbellen in november."
            aria-label="Nieuwe notitie"
            className={invoer}
          />
          <p className={`text-xs ${tekstZacht}`}>Komt bovenaan de notities, met de datum en je naam.</p>
          <div>
            <WachtKnop className={knop} bezig="Opslaan…" data-uitleg="Bewaart je notitie bij deze persoon. Zij ziet dit nooit.">
              Notitie toevoegen
            </WachtKnop>
          </div>
        </form>
      </section>

      {r.email && g.nieuwsbrief?.status !== "aangemeld" && (
        <section className={kaart}>
          <h2 className="text-lg font-semibold">
            Nieuwsbrief{" "}
            <UitlegIcoon tekst="Zet deze persoon op de nieuwsbrieflijst, net als een contact toevoegen in Mailchimp. Haar tags uit het adresboek gaan mee." />
          </h2>
          <p className={`text-sm ${tekstZacht}`}>
            {g.nieuwsbrief
              ? `Status bij de nieuwsbrief: ${NB_STATUS_LABEL[g.nieuwsbrief.status as ContactStatus] ?? g.nieuwsbrief.status}.`
              : "Deze persoon krijgt de nieuwsbrief nog niet."}
          </p>
          {g.nieuwsbrief && ["afgemeld", "gebounced", "klacht"].includes(g.nieuwsbrief.status) ? (
            <p className={`text-sm ${tekstZacht}`}>
              Wie zich afmeldde, onbestelbaar bleek of de mail als spam meldde, kun je niet zelf weer aanmelden. Zij kan zich wel zelf opnieuw aanmelden via het formulier op de website.
            </p>
          ) : (
            <form action={meldAanVoorNieuwsbriefActie} className="flex flex-col gap-2">
              <input type="hidden" name="id" value={r.id} />
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="toestemming" required className="mt-1 accent-accent" />
                <span>Deze persoon heeft toestemming gegeven om de nieuwsbrief te ontvangen.</span>
              </label>
              <div>
                <WachtKnop className={knop} bezig="Aanmelden…" data-uitleg="Zet deze persoon op de nieuwsbrieflijst. Ze krijgt vanaf nu je campagnes.">
                  Aanmelden voor de nieuwsbrief
                </WachtKnop>
              </div>
            </form>
          )}
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className={`text-sm font-semibold uppercase tracking-wide ${tekstZacht}`}>
          Geschiedenis
          <UitlegIcoon tekst="Alles met deze persoon op een rij, nieuwste bovenaan: bestellingen, test en advies, terugbetalingen, afspraken, reviews, cadeaubonnen, berichten en nieuwsbrief. Klik op een regel om die te openen. Hier kun je niets veranderen." />
        </h2>
        {!r.email && (
          <p className={`text-sm ${tekstZacht}`}>
            Deze relatie heeft geen e-mailadres, dus bestellingen en de nieuwsbrief kunnen niet gekoppeld worden.
          </p>
        )}
        <ol className="flex flex-col">
          {tijdlijn.map((item, i) => (
            <li key={item.sleutel} className="relative flex gap-3 pb-4 pl-1">
              {i < tijdlijn.length - 1 && <span aria-hidden className="absolute left-[0.6rem] top-4 bottom-0 w-px bg-black/10 dark:bg-white/15" />}
              <span aria-hidden className={`relative mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${SOORT_STIJL[item.soort].kleur}`} />
              <div className="flex min-w-0 flex-col gap-0.5 text-sm">
                <span className={`text-xs ${tekstZacht}`}>
                  {datumTijd(item.op)} · {SOORT_STIJL[item.soort].label}
                </span>
                {item.link ? (
                  <Link href={item.link} className="break-words font-medium hover:text-accent hover:underline">
                    {item.titel}
                  </Link>
                ) : (
                  <span className="break-words font-medium">{item.titel}</span>
                )}
                {item.details.length > 0 && <span className={tekstZacht}>{item.details.join(" · ")}</span>}
              </div>
            </li>
          ))}
        </ol>
        {r.email && tijdlijn.every((i) => i.soort === "relatie") && (
          <p className={`text-sm ${tekstZacht}`}>Nog niets gevonden bij dit e-mailadres: geen bestellingen, afspraken, berichten of nieuwsbrief.</p>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-black/10 p-5 dark:border-white/15">
        <h2 className="text-lg font-semibold">
          Privacy (AVG)
          <UitlegIcoon tekst="Wil iemand weten wat je over haar bewaart, of wil ze gewist worden? Dat doe je hier." />
        </h2>
        <p className={`text-sm ${tekstZacht}`}>
          Bij een inzageverzoek download je alles wat over deze persoon is opgeslagen: de gegevens in het adresboek,
          bestellingen en testresultaten, de nieuwsbrief (met ontvangen mails), contactberichten en afspraken.
        </p>
        <div>
          <a
            href={`${PAD}/${r.id}/gegevens`}
            className={knopKlein}
            data-uitleg="Download een bestand met alles over deze persoon. Stuur dat zelf naar haar op. Er verandert niets."
          >
            Gegevens downloaden (JSON)
          </a>
        </div>
        <form action={vergeetActie} className="flex flex-col gap-2 border-t border-black/10 pt-3 text-sm dark:border-white/15">
          <input type="hidden" name="id" value={r.id} />
          <p className={tekstZacht}>
            Bij een verzoek om vergeten te worden verwijder je de relatie uit het adresboek. Kies wat er nog meer weg moet.
            Bij afspraken worden naam, e-mailadres, telefoon en opmerkingen altijd gewist (datum en betaling blijven).{" "}
            <strong>Bestellingen en facturen blijven bewaard</strong>: daarvoor geldt een wettelijke bewaarplicht van
            zeven jaar (Belastingdienst).
          </p>
          {g.nieuwsbrief && (
            <label className="flex items-start gap-2">
              <input type="checkbox" name="nieuwsbrief" defaultChecked className="mt-1 accent-accent" />
              <span>
                Ook het nieuwsbriefcontact verwijderen (het adres verdwijnt ook uit de verzendgeschiedenis)
                <UitlegIcoon tekst="Met vinkje krijgt ze nooit meer de nieuwsbrief en is ze daar helemaal weg." />
              </span>
            </label>
          )}
          {g.berichten.length > 0 && (
            <label className="flex items-start gap-2">
              <input type="checkbox" name="berichten" defaultChecked className="mt-1 accent-accent" />
              <span>
                Ook {g.berichten.length === 1 ? "het contactbericht" : `de ${g.berichten.length} contactberichten`} (met
                antwoorden) verwijderen
              </span>
            </label>
          )}
          <div>
            <WachtKnop
              bezig="Verwijderen…"
              bevestiging={`${naam} definitief vergeten? Dit kan niet ongedaan worden gemaakt.`}
              className={knopGevaarKlein}
              data-uitleg="Wist deze persoon voor altijd. Bestellingen en facturen blijven wel bewaard, dat moet van de wet."
            >
              Vergeten (verwijderen)
            </WachtKnop>
          </div>
        </form>
      </section>
    </main>
  );
}
