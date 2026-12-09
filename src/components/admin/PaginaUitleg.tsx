"use client";

import { usePathname } from "next/navigation";
import { uitlegTekst, uitlegVoorPad } from "@/lib/admin-uitleg";

/**
 * Knop "Uitleg bij deze pagina" bovenaan elke beheerpagina: beweeg erover (of
 * tik erop) en je ziet wat je op deze pagina kunt aanpassen. Leest het echte
 * adres, zodat ook detailpagina's (één hand-out, één beeld) eigen uitleg tonen.
 */
export function PaginaUitleg() {
  const u = uitlegVoorPad(usePathname());
  if (!u) return null;
  const tekst = uitlegTekst(u);
  return (
    <button
      type="button"
      data-uitleg={`Op deze pagina\n${tekst}`}
      data-uitleg-klik=""
      aria-label={`Uitleg bij deze pagina: ${tekst}`}
      className="inline-flex w-fit shrink-0 cursor-help items-center gap-1.5 rounded-full border border-accent/40 bg-accent-zacht px-3 py-1 text-sm font-medium text-accent hover:border-accent"
    >
      <span
        aria-hidden="true"
        className="inline-flex size-4 items-center justify-center rounded-full border border-current font-sans text-[10px] font-bold leading-none"
      >
        ?
      </span>
      Uitleg bij deze pagina
    </button>
  );
}
