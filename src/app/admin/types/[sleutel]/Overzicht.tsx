import { ActieFormulier } from "../ActieFormulier";
import { slaTypeOp } from "../acties";
import { invoerBreed, kaart, knop } from "@/components/admin/stijl";
import { OpmaakUitleg, Verborgen } from "./onderdelen";
import { isLeeg, veldSoort, type Sectie, type Type, type Veld } from "./regels";
import { PDF_PAGINAS } from "@/lib/pdf/plekken";
import { MiniPagina } from "./PdfPlek";

/** Kaart "Gegevens": titel en de labels voor lengte en maat. */
export function GegevensKaart({ type }: { type: Type }) {
  return (
    <section className={kaart}>
      <h2 className="text-lg font-semibold">Gegevens</h2>
      <ActieFormulier
        actie={slaTypeOp}
        bewaakWijzigingen
        className="grid gap-3 sm:grid-cols-2"
      >
        <Verborgen waarden={{ sleutel: type.sleutel }} />
        <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
          Titel
          <input
            name="titel"
            required
            defaultValue={type.titel}
            className={`${invoerBreed} font-normal`}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Lengte (label)
          <input
            name="lengte_label"
            defaultValue={type.lengte_label ?? ""}
            className={`${invoerBreed} font-normal`}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Maat (label)
          <input
            name="maat_label"
            defaultValue={type.maat_label ?? ""}
            className={`${invoerBreed} font-normal`}
          />
        </label>
        <div className="sm:col-span-2">
          <button className={knop}>Gegevens opslaan</button>
        </div>
      </ActieFormulier>
    </section>
  );
}

/** Kaart "Inhoud": alle vaste velden met een link ernaartoe en hoeveel beelden ze hebben, plus de opmaakuitleg. */
export function InhoudKaart({ velden, perVeld }: { velden: Veld[]; perVeld: Map<string, Sectie> }) {
  return (
    <section className={kaart}>
      <h2 className="text-lg font-semibold">Inhoud</h2>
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
        <summary className="cursor-pointer text-black/70 dark:text-white/70">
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
