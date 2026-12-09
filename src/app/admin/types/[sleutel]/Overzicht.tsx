import { ActieFormulier } from "../ActieFormulier";
import { slaTypeOp } from "../acties";
import { invoerBreed, kaart, knop } from "@/components/admin/stijl";
import { OpmaakUitleg, Verborgen } from "./onderdelen";
import { isLeeg, veldSoort, type Sectie, type Type, type Veld } from "./regels";
import { PDF_PAGINAS } from "@/lib/pdf/plekken";
import { MiniPagina } from "./PdfPlek";
import Link from "next/link";
import { andereHandouts } from "@/lib/handout-vergelijk";
import { UitlegIcoon } from "@/components/admin/Uitleg";

/** Kaart "Gegevens": titel en de labels voor lengte en maat. */
export function GegevensKaart({ type }: { type: Type }) {
  return (
    <section className={kaart}>
      <h2 className="text-lg font-semibold">
        Gegevens
        <UitlegIcoon tekst="De naam van deze hand-out. Dit geldt alleen voor deze ene hand-out." />
      </h2>
      <ActieFormulier
        actie={slaTypeOp}
        bewaakWijzigingen
        className="grid gap-3 sm:grid-cols-2"
      >
        <Verborgen waarden={{ sleutel: type.sleutel }} />
        <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
          <span>
            Titel
            <UitlegIcoon tekst="De klant ziet dit als grote kop bij haar uitslag. Het staat ook in haar advies." />
          </span>
          <input
            name="titel"
            required
            defaultValue={type.titel}
            className={`${invoerBreed} font-normal`}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          <span>
            Lengte (label)
            <UitlegIcoon tekst="Een notitie over de lengte, alleen voor jou. De klant ziet dit niet." />
          </span>
          <input
            name="lengte_label"
            defaultValue={type.lengte_label ?? ""}
            className={`${invoerBreed} font-normal`}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          <span>
            Maat (label)
            <UitlegIcoon tekst="Een notitie over de kledingmaat, alleen voor jou. De klant ziet dit niet." />
          </span>
          <input
            name="maat_label"
            defaultValue={type.maat_label ?? ""}
            className={`${invoerBreed} font-normal`}
          />
        </label>
        <div className="sm:col-span-2">
          <button
            className={knop}
            data-uitleg="Bewaart je wijziging. Nieuwe klanten zien het, oude adviezen blijven hetzelfde."
          >
            Gegevens opslaan
          </button>
        </div>
      </ActieFormulier>
    </section>
  );
}

/** Kaart "Inhoud": alle vaste velden met een link ernaartoe en hoeveel beelden ze hebben, plus de opmaakuitleg. */
export function InhoudKaart({
  velden,
  perVeld,
  sleutel,
  zelfdeTekst,
}: {
  velden: Veld[];
  perVeld: Map<string, Sectie>;
  sleutel: string;
  /** Per veld de andere hand-outs met precies dezelfde tekst. */
  zelfdeTekst: Map<string, string[]>;
}) {
  const gedeeld = [...zelfdeTekst.values()].filter((t) => t.length > 0).length;
  const eigen = [...zelfdeTekst.values()].filter((t) => t.length === 0).length;
  return (
    <section className={kaart}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">
          Teksten in deze hand-out
          <UitlegIcoon tekst="Een lijstje van alle stukken tekst. Klik erop om erheen te gaan. Grijs is nog leeg." />
        </h2>
        <Link
          href="/admin/types/velden"
          className="text-sm text-accent underline underline-offset-4"
          data-uitleg="Hier zie je welke hand-outs dezelfde tekst hebben. Daar pas je die in één keer aan."
        >
          Teksten per onderdeel vergelijken
        </Link>
      </div>
      <p className="text-sm text-foreground/70">
        Alle teksten hieronder horen <strong>alleen bij {sleutel}</strong>: pas je er een aan, dan verandert alleen deze
        hand-out. {eigen} {eigen === 1 ? "tekst is" : "teksten zijn"} uniek voor {sleutel}; {gedeeld}{" "}
        {gedeeld === 1 ? "tekst staat" : "teksten staan"} precies zo ook in andere hand-outs (oranje gemarkeerd).
      </p>
      <ol className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {velden.map((v) => {
          const sec = perVeld.get(v.sleutel);
          return (
            <li
              key={v.sleutel}
              className={sec && !isLeeg(sec) ? "" : "text-black/40 dark:text-white/40"}
            >
              <a
                href={`#veld-${v.sleutel}`}
                className="underline-offset-4 hover:underline"
              >
                {v.volgorde}. {v.kop}
              </a>
              <span className="text-xs">
                {" "}
                ·{" "}
                {(zelfdeTekst.get(v.sleutel)?.length ?? 0) > 0 && (
                  <span
                    className="text-amber-800 dark:text-amber-300"
                    title={`Zelfde tekst in: ${zelfdeTekst.get(v.sleutel)!.join(", ")}`}
                  >
                    ook in {andereHandouts(zelfdeTekst.get(v.sleutel)!.length)} ·{" "}
                  </span>
                )}
                {sec && !isLeeg(sec)
                  ? veldSoort(v.sleutel) === "beeld" || sec.beelden.length
                    ? `${sec.beelden.length} ${sec.beelden.length === 1 ? "beeld" : "beelden"}`
                    : "ingevuld"
                  : "leeg"}
              </span>
            </li>
          );
        })}
      </ol>
      <details className="text-sm">
        <summary
          className="cursor-pointer text-black/70 dark:text-white/70"
          data-uitleg="Klik hier voor de trucjes: dikgedrukt, schuin, opsommingen en nieuwe alinea's."
        >
          Hoe werkt de opmaak van de tekst?
        </summary>
        <div className="mt-2">
          <OpmaakUitleg />
        </div>
      </details>
    </section>
  );
}

/**
 * "Zo is de PDF opgebouwd": alle pagina's van de hand-out in het klein, met per
 * pagina de velden die erop staan (klik om naar het veld te gaan).
 */
export function OpbouwKaart({ velden, perVeld }: { velden: Veld[]; perVeld: Map<string, Sectie> }) {
  const kop = new Map(velden.map((v) => [v.sleutel, v.kop]));
  return (
    <section className={kaart} aria-labelledby="opbouw-pdf">
      <h2 id="opbouw-pdf" className="text-lg font-semibold">
        Zo is de PDF opgebouwd
        <UitlegIcoon tekst="Zo ziet het advies eruit, bladzijde voor bladzijde. Klik op een naam om dat stuk te bewerken." />
      </h2>
      <p className="text-sm text-foreground/70">
        Elke pagina in het klein, met de velden die erop staan. Grijs = tekst, met een kruis = foto, groen = vaste
        vormgeving en titels (Beheer → Teksten → PDF-advies). Een veld zonder inhoud valt weg; een pagina zonder inhoud
        ook. Lange teksten lopen door op een volgende pagina.
      </p>
      <ol className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {PDF_PAGINAS.map((p) => {
          const eigen = [...new Set(p.vakken.map((v) => v.veld).filter((v): v is string => Boolean(v)))];
          return (
            <li key={p.sleutel} className="flex gap-2">
              <MiniPagina pagina={p} breedte={52} />
              <div className="min-w-0 text-xs">
                <p className="font-medium">
                  {p.nummer}. {p.titel}
                </p>
                <ul className="mt-1 flex flex-col gap-0.5">
                  {eigen.map((v) => {
                    const sec = perVeld.get(v);
                    const leeg = !sec || isLeeg(sec);
                    return (
                      <li key={v}>
                        <a
                          href={`#veld-${v}`}
                          className={`underline-offset-2 hover:underline ${leeg ? "text-black/40 dark:text-white/40" : ""}`}
                        >
                          {kop.get(v) ?? v}
                          {leeg ? " (leeg)" : ""}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/**
 * "Beelden in deze hand-out": elk beeld met het veld waarin het staat en in
 * hoeveel andere hand-outs het ook gebruikt wordt.
 */
export function BeeldenKaart({
  secties,
  velden,
  sleutel,
  beeldTypes,
}: {
  secties: Sectie[];
  velden: Veld[];
  sleutel: string;
  beeldTypes: Map<string, string[]>;
}) {
  const volgorde = new Map(velden.map((v) => [v.sleutel, v.volgorde]));
  const items = [...secties]
    .sort((a, b) => (volgorde.get(a.veld_sleutel ?? "") ?? 999) - (volgorde.get(b.veld_sleutel ?? "") ?? 999))
    .flatMap((s) => s.beelden.map((b) => ({ sectie: s, beeld: b })));
  return (
    <section className={kaart} aria-labelledby="beelden-handout">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="beelden-handout" className="text-lg font-semibold">
          Beelden in deze hand-out ({items.length})
          <UitlegIcoon tekst="Alle foto's in deze hand-out. Toevoegen of weghalen doe je verderop op deze pagina." />
        </h2>
        <Link
          href={`/admin/beeldbank?type=${encodeURIComponent(sleutel)}`}
          className="text-sm text-accent underline underline-offset-4"
          data-uitleg="Toont alleen de foto's van deze hand-out in de beeldbank. Daar kun je ze vervangen."
        >
          Bekijk in de beeldbank
        </Link>
      </div>
      <p className="text-sm text-foreground/70">
        Alle beelden die in de PDF van {sleutel} staan, in de volgorde van de PDF. Klik op een beeld om naar het veld te
        gaan. Staat een beeld ook in andere hand-outs, dan verandert het daar mee als je het in de beeldbank vervangt.
      </p>
      {items.length === 0 ? (
        <p className="text-sm text-foreground/70">Deze hand-out heeft nog geen beelden.</p>
      ) : (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {items.map(({ sectie, beeld }) => {
            const ook = (beeldTypes.get(beeld.beeld_id) ?? []).filter((t) => t !== sleutel);
            return (
              <li key={`${sectie.id}-${beeld.volgorde}`}>
                <a href={`#sectie-${sectie.id}`} className="flex flex-col gap-1 text-xs hover:underline">
                  <span className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-black/10 bg-white">
                    {beeld.url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- tijdelijke signed URL
                      <img
                        src={beeld.url}
                        alt={beeld.naam ?? beeld.code}
                        loading="lazy"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-black/40">geen voorbeeld</span>
                    )}
                  </span>
                  <span className="font-mono">{beeld.code}</span>
                  <span className="text-foreground/70">{sectie.kop}</span>
                  <span
                    className={ook.length ? "text-amber-800 dark:text-amber-300" : "text-foreground/70"}
                    title={ook.length ? `Ook in: ${ook.join(", ")}` : undefined}
                  >
                    {ook.length ? `ook in ${andereHandouts(ook.length)}` : `alleen in ${sleutel}`}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
