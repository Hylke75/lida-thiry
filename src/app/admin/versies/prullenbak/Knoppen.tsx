"use client";

import { herstelUitPrullenbak, wisUitPrullenbak } from "../acties";
import { knop, knopSecundair } from "@/components/admin/stijl";
import { VerzendKnop } from "../../berichten/Knoppen";

/** "Herstellen" en "Definitief wissen" voor één verwijderde pagina of één verwijderd bericht. */
export function PrullenbakKnoppen({ versieId, soort, refId, titel }: { versieId: string; soort: "pagina" | "blog"; refId: string; titel: string }) {
  const wat = soort === "pagina" ? "pagina" : "bericht";
  return (
    <div className="flex flex-wrap gap-2">
      <form
        action={herstelUitPrullenbak}
        onSubmit={(e) => {
          if (!confirm(`"${titel}" herstellen? Het ${wat === "pagina" ? "wordt een conceptpagina" : "wordt een conceptbericht"}; je kunt het daarna weer publiceren.`)) e.preventDefault();
        }}
      >
        <input type="hidden" name="versie" value={versieId} />
        <VerzendKnop
          bezig="Bezig met herstellen…"
          className={knop}
          data-uitleg="Haalt het terug als concept. Bezoekers zien het pas als je het weer publiceert."
        >
          Herstellen
        </VerzendKnop>
      </form>
      <form
        action={wisUitPrullenbak}
        onSubmit={(e) => {
          if (!confirm(`"${titel}" voor altijd wissen? Daarna kun je deze ${wat} nooit meer terughalen.`)) e.preventDefault();
        }}
      >
        <input type="hidden" name="soort" value={soort} />
        <input type="hidden" name="ref" value={refId} />
        <VerzendKnop
          bezig="Bezig met wissen…"
          className={`${knopSecundair} text-red-700 dark:text-red-300`}
          data-uitleg="Gooit het voor altijd weg. Daarna kun je het nooit meer terughalen."
        >
          Definitief wissen
        </VerzendKnop>
      </form>
    </div>
  );
}
