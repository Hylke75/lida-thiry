"use client";

import { useState } from "react";
import { knopSecundair, tekstZacht } from "@/components/admin/stijl";

/**
 * "Alle hand-outs bekijken": downloadt een zipbestand met een voorbeeld-PDF van elke hand-out (of
 * alleen die van het gekozen figuur), om alles in één keer na te lezen. Vraagt eerst of het mag,
 * want het duurt even.
 */
export function AlleHandoutsKnop({ letter, aantal }: { letter: string; aantal: number }) {
  const [gestart, setGestart] = useState(false);
  const href = `/admin/types/alle-pdfs${letter ? `?letter=${encodeURIComponent(letter)}` : ""}`;
  const minuten = Math.max(1, Math.ceil((aantal * 3) / 60));
  const wat = letter ? `de ${aantal} hand-outs van figuur ${letter}` : `alle ${aantal} hand-outs`;
  return (
    <span className="flex flex-col items-start gap-1">
      <a
        href={href}
        download
        className={knopSecundair}
        data-uitleg={
          `Maakt een voorbeeld-PDF van ${wat}, met een verzonnen klantnaam. Je krijgt ze samen in één zipbestand ` +
          "om na te lezen. Er gaat niets naar klanten. Kies hieronder eerst een figuur als je er minder wilt."
        }
        onClick={(e) => {
          const ok = window.confirm(
            `Voorbeeld-PDF's maken van ${wat}?\n\nDit duurt ongeveer ${minuten} ${minuten === 1 ? "minuut" : "minuten"}. ` +
              "Laat deze pagina open tot de download klaar is. Er gaat niets naar klanten.",
          );
          if (!ok) e.preventDefault();
          else setGestart(true);
        }}
      >
        {letter ? `Hand-outs ${letter} bekijken (zip)` : "Alle hand-outs bekijken (zip)"}
      </a>
      {gestart && (
        <span role="status" className={`text-xs ${tekstZacht}`}>
          De download loopt. Dit duurt ongeveer {minuten} {minuten === 1 ? "minuut" : "minuten"}.
        </span>
      )}
    </span>
  );
}
