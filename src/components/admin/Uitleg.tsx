import type { ReactNode } from "react";
import type { Kant } from "./uitleg-plek";

/**
 * Een rond i-tje met uitleg: beweeg erover (of tik erop) en er verschijnt een
 * wolkje met de tekst. Werkt via `UitlegBel` (staat op elke beheerpagina in
 * AdminNav). Bruikbaar in server- en clientcomponenten.
 *
 * Zet het direct achter een veldnaam, kop of knop:
 * `<span>Titel <UitlegIcoon tekst="De kop bovenaan de pagina." /></span>`
 */
export function UitlegIcoon({ tekst, kant, className }: { tekst: string; kant?: Kant; className?: string }) {
  return (
    <button
      type="button"
      data-uitleg={tekst}
      data-uitleg-kant={kant}
      aria-label={`Uitleg: ${tekst}`}
      // Een klik op het i-tje in een <label> mag het veld niet kiezen of een formulier versturen.
      className={`ml-1 inline-flex size-[18px] shrink-0 cursor-help items-center justify-center rounded-full border border-current align-[-3px] font-serif text-[11px] italic leading-none text-foreground/55 hover:bg-accent hover:text-background focus-visible:bg-accent focus-visible:text-background ${className ?? ""}`}
    >
      i
    </button>
  );
}

/**
 * Geeft een bestaand element (knop, link, kop) een uitlegwolkje bij hover,
 * zonder extra i-tje. Voor gewone HTML-elementen kan ook direct het attribuut
 * `data-uitleg="…"` worden gebruikt.
 */
export function MetUitleg({ tekst, kant, children }: { tekst: string; kant?: Kant; children: ReactNode }) {
  return (
    <span data-uitleg={tekst} data-uitleg-kant={kant} className="inline-flex">
      {children}
    </span>
  );
}
