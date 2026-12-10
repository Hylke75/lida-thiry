import type { ReactNode } from "react";
import type { Kant } from "./uitleg-plek";

/**
 * Een rond vraagteken met uitleg: beweeg erover, klik of tik erop en er
 * verschijnt een wolkje met de tekst (na een klik blijft het staan). Werkt via
 * `UitlegBel` (staat op elke beheerpagina in AdminNav). Bruikbaar in server- en
 * clientcomponenten.
 *
 * Zet het direct achter een veldnaam, kop of knop:
 * `<span>Titel <UitlegIcoon tekst="De kop bovenaan de pagina." /></span>`
 */
export function UitlegIcoon({ tekst, kant, className }: { tekst: string; kant?: Kant; className?: string }) {
  // Bewust een <span> en geen <button>: een <button> is "labelable", dus in een <label> zonder
  // htmlFor (<label>Naam <UitlegIcoon/> <input/></label>) werd het vraagteken het veld van het label:
  // een klik op de veldnaam kiest dan niet meer het invoerveld en dat veld verliest zijn naam.
  // UitlegBel regelt klik (en Enter/spatie) en voorkomt dat een klik hierop het veld kiest.
  return (
    <span
      role="button"
      tabIndex={0}
      data-uitleg={tekst}
      data-uitleg-kant={kant}
      data-uitleg-klik=""
      aria-label={`Uitleg: ${tekst}`}
      className={`ml-1 inline-flex size-[18px] shrink-0 cursor-help items-center justify-center rounded-full border border-current align-[-3px] font-sans text-[11px] font-bold leading-none text-foreground/55 hover:bg-accent hover:text-background focus-visible:bg-accent focus-visible:text-background ${className ?? ""}`}
    >
      ?
    </span>
  );
}

/**
 * Geeft een bestaand element (knop, link, kop) een uitlegwolkje bij hover,
 * zonder extra vraagteken. Voor gewone HTML-elementen kan ook direct het attribuut
 * `data-uitleg="…"` worden gebruikt.
 */
export function MetUitleg({ tekst, kant, children }: { tekst: string; kant?: Kant; children: ReactNode }) {
  return (
    <span data-uitleg={tekst} data-uitleg-kant={kant} className="inline-flex">
      {children}
    </span>
  );
}
