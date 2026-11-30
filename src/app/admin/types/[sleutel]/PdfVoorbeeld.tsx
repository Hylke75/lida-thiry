"use client";

import { useEffect, useState } from "react";
import { knopKlein } from "@/components/admin/stijl";

/** Gebeurtenis na elke opgeslagen wijziging in de hand-out-editor. */
export const OPGESLAGEN = "hand-out-opgeslagen";

/**
 * De echte PDF van deze hand-out naast de editor. Ververst vanzelf na elke
 * opgeslagen wijziging, zodat je direct ziet waar je wat hebt aangepast.
 */
export function PdfVoorbeeld({ sleutel }: { sleutel: string }) {
  const [versie, setVersie] = useState(0);
  // Uniek per bezoek, zodat een PDF uit de browsercache nooit van een eerder bezoek is.
  const [bezoek] = useState(() => Date.now().toString(36));
  // Het onderwerp waar je nu aan werkt (id van de kaart: "veld-broeken").
  const [veld, setVeld] = useState<string | null>(null);
  useEffect(() => {
    const ververs = () => setVersie((v) => v + 1);
    // Klikken of typen in een onderwerp: de PDF springt naar dat onderwerp.
    const kies = (e: Event) => {
      const kaart = (e.target as Element | null)?.closest?.('[id^="veld-"]');
      if (kaart) setVeld(kaart.id);
    };
    window.addEventListener(OPGESLAGEN, ververs);
    document.addEventListener("focusin", kies);
    document.addEventListener("pointerdown", kies);
    return () => {
      window.removeEventListener(OPGESLAGEN, ververs);
      document.removeEventListener("focusin", kies);
      document.removeEventListener("pointerdown", kies);
    };
  }, []);
  const src = `/admin/types/${encodeURIComponent(sleutel)}/voorbeeld?v=${bezoek}-${versie}`;
  // De PDF heeft per onderwerp een bestemming met dezelfde naam (zie document.tsx).
  const hash = veld ? `#nameddest=${veld}` : "#view=FitH";
  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Voorbeeld van de hand-out</h2>
        <span className="flex gap-1.5">
          <button type="button" className={knopKlein} onClick={() => setVersie((v) => v + 1)}>
            Vernieuwen
          </button>
          <a href={src} target="_blank" rel="noopener" className={knopKlein}>
            Groot ↗
          </a>
        </span>
      </div>
      <iframe
        // Opnieuw laden met de bestemming in de URL: dat volgt elke PDF-lezer. Dezelfde
        // versie komt dan uit de browsercache (zie de voorbeeldroute), dus dat is snel.
        key={`${versie}-${veld ?? ""}`}
        src={`${src}${hash}`}
        title={`Voorbeeld-PDF van ${sleutel}`}
        className="min-h-[70vh] w-full flex-1 rounded-lg border border-black/10 bg-white dark:border-white/15"
      />
      <p className="text-xs text-foreground/70">
        Springt naar het onderwerp waar je in klikt en ververst na elke opgeslagen wijziging. Het maken duurt een paar
        seconden.
      </p>
    </div>
  );
}
