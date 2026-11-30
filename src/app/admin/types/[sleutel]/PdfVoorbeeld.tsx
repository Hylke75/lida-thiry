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
  useEffect(() => {
    const ververs = () => setVersie((v) => v + 1);
    window.addEventListener(OPGESLAGEN, ververs);
    return () => window.removeEventListener(OPGESLAGEN, ververs);
  }, []);
  const src = `/admin/types/${encodeURIComponent(sleutel)}/voorbeeld?v=${versie}`;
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
        key={versie}
        src={`${src}#view=FitH`}
        title={`Voorbeeld-PDF van ${sleutel}`}
        className="min-h-[70vh] w-full flex-1 rounded-lg border border-black/10 bg-white dark:border-white/15"
      />
      <p className="text-xs text-foreground/70">Ververst na elke opgeslagen wijziging. Het maken duurt een paar seconden.</p>
    </div>
  );
}
