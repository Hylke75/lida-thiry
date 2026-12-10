import { Paginering } from "./Paginering";
import { knopKlein, tekstZacht } from "./stijl";
import { aantalTekst } from "./bladeren";

/**
 * Onder een lange lijst in het beheer: "123 resultaten" en, bij meer dan één
 * pagina, "← Vorige · Pagina 2 van 7 · Volgende →". Het zijn gewone links, dus
 * terug/vooruit in de browser werkt. De pure rekenhulpjes staan in ./bladeren.
 */
export function Bladeren({
  totaal,
  pagina,
  paginas,
  href,
  enkel,
  meer,
}: {
  totaal: number;
  pagina: number;
  paginas: number;
  /** Adres van een pagina (1-gebaseerd), met de huidige filters erin. */
  href: (pagina: number) => string;
  /** Woord voor 1 rij (standaard "resultaat") en voor meer rijen (standaard "resultaten"). */
  enkel?: string;
  meer?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
      <span className={tekstZacht}>{aantalTekst(totaal, enkel, meer)}</span>
      <Paginering
        pagina={pagina}
        paginas={paginas}
        href={href}
        linkKlasse={knopKlein}
        uitKlasse={`${knopKlein} pointer-events-none opacity-40`}
        navKlasse="flex flex-wrap items-center gap-2"
        tekstKlasse={`px-1 tabular-nums ${tekstZacht}`}
      />
    </div>
  );
}
