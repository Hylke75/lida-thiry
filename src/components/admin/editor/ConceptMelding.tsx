"use client";

import { knopKlein, toon } from "../stijl";
import type { ConceptBewaren } from "./useConceptBewaren";

/** Melding bovenaan een editor als er in deze browser nog een niet-opgeslagen versie staat. */
export function ConceptMelding({ concept }: { concept: ConceptBewaren }) {
  if (!concept.gevonden) return null;
  return (
    <div role="alert" className={`flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3 text-sm ${toon.amber}`}>
      <p>
        Er is een niet-opgeslagen versie van <strong>{concept.gevonden.tijdTekst}</strong> gevonden.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={concept.terugzetten}
          className={`${knopKlein} border-current font-medium`}
          data-uitleg={"Zet de tekst terug die je toen had getypt.\nKlik daarna op Opslaan om hem echt te bewaren."}
        >
          Terugzetten
        </button>
        <button
          type="button"
          onClick={() => {
            if (confirm("Deze niet-opgeslagen versie weggooien? Dat kan niet ongedaan worden.")) concept.weggooien();
          }}
          className={`${knopKlein} border-current`}
          data-uitleg="Gooit die oude versie weg. Je houdt wat er nu staat."
        >
          Weggooien
        </button>
      </div>
    </div>
  );
}
