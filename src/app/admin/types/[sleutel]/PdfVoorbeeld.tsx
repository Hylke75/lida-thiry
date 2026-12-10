"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { knopKlein } from "@/components/admin/stijl";
import { UitlegIcoon } from "@/components/admin/Uitleg";

/** Gebeurtenis na elke opgeslagen wijziging in de hand-out-editor. */
const OPGESLAGEN = "hand-out-opgeslagen";

/**
 * Instellingen voor de PDF-lezer van de browser (na het #-teken). Zonder
 * zijbalk met miniaturen en op paginabreedte, zodat de pagina zelf zo groot
 * mogelijk is. Lezers die een instelling niet kennen, slaan die over.
 */
export function pdfHash(veld: string | null): string {
  const delen = ["navpanes=0", "pagemode=none"];
  // De PDF heeft per onderwerp een bestemming met dezelfde naam (zie document.tsx).
  if (veld) delen.push(`nameddest=${veld}`);
  else delen.push("view=FitH", "zoom=page-width");
  return `#${delen.join("&")}`;
}

/** Vanaf deze breedte staat het voorbeeld naast de editor (Tailwind "xl", zie de editorpagina). */
const BREED = "(min-width: 80rem)";

function volgBreedte(melding: () => void) {
  const mq = window.matchMedia(BREED);
  mq.addEventListener("change", melding);
  return () => mq.removeEventListener("change", melding);
}

/**
 * Is het scherm breed genoeg voor het voorbeeld ernaast? Op de server (en tijdens het hydrateren)
 * altijd nee; daarna de echte stand. Zo laadt de verborgen kolom op smalle schermen geen PDF.
 */
const useBreedScherm = () =>
  useSyncExternalStore(
    volgBreedte,
    () => window.matchMedia(BREED).matches,
    () => false,
  );

/**
 * De echte PDF van deze hand-out naast de editor. Ververst vanzelf na elke
 * opgeslagen wijziging, zodat je direct ziet waar je wat hebt aangepast. Met
 * "Groot bekijken" vult hij het hele scherm, zonder de editor te verlaten.
 * Compact (smalle schermen): alleen de knoppen, de PDF opent dan groot.
 */
export function PdfVoorbeeld({
  sleutel,
  bezoek,
  compact = false,
}: {
  sleutel: string;
  /** Uniek per bezoek (van de server), zodat een PDF uit de browsercache nooit van een eerder bezoek is. */
  bezoek: string;
  compact?: boolean;
}) {
  const [versie, setVersie] = useState(0);

  // Het onderwerp waar je nu aan werkt (id van de kaart: "veld-broeken").
  const [veld, setVeld] = useState<string | null>(null);
  const [groot, setGroot] = useState(false);
  // De zijkolom is op smalle schermen alleen met CSS verborgen: laad daar dan ook geen PDF.
  const breed = useBreedScherm();
  const laadPdf = groot || (!compact && breed);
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
  useEffect(() => {
    if (!groot) return;
    const sluit = (e: KeyboardEvent) => {
      if (e.key === "Escape") setGroot(false);
    };
    document.addEventListener("keydown", sluit);
    const vorigeOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", sluit);
      document.body.style.overflow = vorigeOverflow;
    };
  }, [groot]);

  const src = `/admin/types/${encodeURIComponent(sleutel)}/voorbeeld?v=${bezoek}-${versie}`;
  const knoppen = (
    <span className="flex flex-wrap gap-1.5">
      <button
        type="button"
        className={knopKlein}
        onClick={() => setVersie((v) => v + 1)}
        data-uitleg="Laadt het voorbeeld opnieuw. Na opslaan gebeurt dit ook vanzelf."
      >
        Vernieuwen
      </button>
      {veld && (
        <button
          type="button"
          className={knopKlein}
          onClick={() => setVeld(null)}
          data-uitleg="Gaat terug naar de eerste bladzijde."
        >
          Naar begin
        </button>
      )}
      <button
        type="button"
        className={knopKlein}
        onClick={() => setGroot((g) => !g)}
        aria-pressed={groot}
        data-uitleg="Maakt het voorbeeld zo groot als je scherm. Nog een keer klikken maakt het weer klein."
      >
        {groot ? "Sluiten ✕" : "Groot bekijken ⤢"}
      </button>
      <a
        href={`${src}${pdfHash(veld)}`}
        target="_blank"
        rel="noopener"
        className={knopKlein}
        data-uitleg="Opent het voorbeeld apart, om te bewaren of te printen. Er gaat niets naar een klant."
      >
        Nieuw tabblad ↗
      </a>
    </span>
  );
  const kop = (
    <h2 className="text-sm font-medium">
      Voorbeeld van de hand-out
      <UitlegIcoon tekst="Zo krijgt de klant deze hand-out. Na elke keer opslaan wordt het vanzelf bijgewerkt." />
    </h2>
  );
  const pdf = laadPdf ? (
    <iframe
      // Opnieuw laden met de bestemming in de URL: dat volgt elke PDF-lezer. Dezelfde
      // versie komt dan uit de browsercache (zie de voorbeeldroute), dus dat is snel.
      key={`${versie}-${veld ?? ""}-${groot ? "groot" : "klein"}`}
      src={`${src}${pdfHash(veld)}`}
      title={`Voorbeeld-PDF van ${sleutel}`}
      className="min-h-0 w-full flex-1 rounded-lg border border-black/10 bg-white dark:border-white/15"
    />
  ) : (
    <div className="min-h-0 w-full flex-1 rounded-lg border border-black/10 bg-white dark:border-white/15" />
  );

  if (groot) {
    // Via een portal direct in <body>: de kolom ernaast is "sticky" en zou het
    // venster anders onder de zijbalk laten vallen.
    return createPortal(
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Voorbeeld van de hand-out, groot"
        className="fixed inset-0 z-50 flex flex-col gap-3 bg-black/80 p-3 backdrop-blur-sm sm:p-6"
        onClick={(e) => {
          if (e.target === e.currentTarget) setGroot(false);
        }}
      >
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-4 py-2">
          {kop}
          {knoppen}
        </div>
        <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1">{pdf}</div>
        <p className="text-center text-xs text-white/80">Esc of klik buiten de PDF om terug te gaan naar de editor.</p>
      </div>,
      document.body,
    );
  }

  if (compact) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/10 px-4 py-3 dark:border-white/15">
        {kop}
        {knoppen}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {kop}
        {knoppen}
      </div>
      {pdf}
      <p className="text-xs text-foreground/70">
        Springt naar het onderwerp waar je in klikt en ververst na elke opgeslagen wijziging. Het maken duurt een paar
        seconden.
      </p>
    </div>
  );
}
