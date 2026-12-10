"use client";

import { useActionState } from "react";
import { VerzendKnop } from "../berichten/Knoppen";
import { neemOudePaginasOver, type OverneemUitkomst } from "./acties";
import { kaart, knopSecundair, tekstZacht } from "@/components/admin/stijl";
import { UitlegIcoon } from "@/components/admin/Uitleg";

const STATUS: Record<string, string> = { aangemaakt: "Overgenomen", overgeslagen: "Overgeslagen", fout: "Niet gelukt" };

/** "Pagina van oude website overnemen": adressen plakken, overnemen, en een overzicht van wat er gebeurde. */
export function OudePaginaOvernemen({ magReviews }: { magReviews: boolean }) {
  const [uitkomst, actie] = useActionState<OverneemUitkomst | null, FormData>(neemOudePaginasOver, null);

  return (
    <details className={kaart}>
      <summary className="cursor-pointer text-lg font-semibold" data-uitleg="Haal een pagina van je oude website (lidathiry.nl) naar deze website: tekst, foto's en zoekmachinegegevens.">
        Pagina van oude website overnemen
      </summary>
      <form action={actie} className="mt-3 flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">
            Adres(sen) op de oude website
            <UitlegIcoon tekst="Plak het adres zoals het in de adresbalk staat, bijvoorbeeld https://lidathiry.nl/kleuradvies/. Meerdere adressen: één per regel (hooguit 10)." />
          </span>
          <textarea
            name="urls"
            rows={3}
            placeholder="https://lidathiry.nl/kleuradvies/"
            className="rounded-lg border border-black/15 bg-transparent p-2 font-mono text-xs dark:border-white/20"
            data-uitleg="Alleen adressen van lidathiry.nl kunnen worden overgenomen."
          />
        </label>
        <label className="flex items-start gap-2 text-sm" data-uitleg="Aangevinkt: de pagina komt eerst als concept, zodat je hem kunt nalezen voordat bezoekers hem zien. Niet aangevinkt: de pagina staat meteen online.">
          <input type="checkbox" name="concept" className="mt-1" />
          <span>Eerst als concept (niet meteen online zetten)</span>
        </label>
        {magReviews && (
          <label className="flex items-start gap-2 text-sm" data-uitleg="Neemt ook de reviews over van de reviewspagina en de homepage van de oude website. Reviews die er al zijn, komen er niet dubbel in.">
            <input type="checkbox" name="reviews" className="mt-1" />
            <span>Ook de reviews van de oude website overnemen</span>
          </label>
        )}
        <p className={`text-xs ${tekstZacht}`}>
          Een pagina die hier al bestaat (zelfde webadres) wordt nooit overschreven. Onderaan elke overgenomen pagina komt een blok met een paar reviews.
        </p>
        <div>
          <VerzendKnop bezig="Bezig met overnemen… (dit kan een minuut duren)" className={knopSecundair} data-uitleg="Start het overnemen. Je ziet hieronder per pagina wat er is gebeurd.">
            Overnemen
          </VerzendKnop>
        </div>
      </form>

      {uitkomst && !uitkomst.ok && (
        <ul role="alert" className="mt-3 list-disc pl-5 text-sm text-red-700 dark:text-red-400">
          {uitkomst.fouten.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      )}
      {uitkomst?.ok && (
        <div role="status" className="mt-4 flex flex-col gap-3 text-sm">
          {uitkomst.reviews && (
            <p>
              Reviews: {uitkomst.reviews.gevonden} gevonden, {uitkomst.reviews.nieuw} nieuw overgenomen, {uitkomst.reviews.alAanwezig} waren er al.
              {uitkomst.reviews.bronnen.filter((b) => b.fout).map((b) => ` ${b.url}: ${b.fout}.`)}
            </p>
          )}
          {uitkomst.reviewsFout && <p className="text-red-700 dark:text-red-400">{uitkomst.reviewsFout}</p>}
          <ul className="flex flex-col gap-2">
            {uitkomst.paginas.map((p) => (
              <li key={p.url} className="rounded-lg border border-black/10 p-3 dark:border-white/15">
                <p className="font-medium">
                  {STATUS[p.status]}: {p.url}
                  {p.slug && (
                    <>
                      {" "}→ /{p.slug} {p.status === "aangemaakt" && (p.gepubliceerd ? "(online)" : "(concept)")}
                    </>
                  )}
                </p>
                {p.status === "aangemaakt" && (
                  <p className={`text-xs ${tekstZacht}`}>
                    Foto&apos;s: {p.afbeeldingen.nieuw} nieuw, {p.afbeeldingen.hergebruikt} al in de bibliotheek
                    {p.afbeeldingen.overgeslagen ? `, ${p.afbeeldingen.overgeslagen} overgeslagen` : ""}
                    {p.doorverwijzing && <> · doorverwijzing {p.doorverwijzing}</>}
                  </p>
                )}
                {p.meldingen.length > 0 && (
                  <ul className={`mt-1 list-disc pl-5 text-xs ${tekstZacht}`}>
                    {p.meldingen.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </details>
  );
}
