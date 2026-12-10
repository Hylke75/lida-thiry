"use client";

import { useEffect, useRef } from "react";
import { isOpslaanToets } from "./editor/regels";
import { isHulpToets, kiesOpslaanFormulier, OPSLAAN_ATTRIBUUT, SNELTOETSEN } from "./sneltoetsen";
import { knop, tekstZacht } from "./stijl";

/** Of de toets in een invoerveld is getypt (dan geen sneltoets). */
function inInvoer(doel: EventTarget | null): boolean {
  if (!(doel instanceof HTMLElement)) return false;
  return doel.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(doel.tagName);
}

/**
 * Ctrl+S / ⌘S voor formulieren met `data-sneltoets-opslaan`: verstuurt het juiste formulier via zijn
 * Opslaan-knop (staat die uit, dan is er niets te bewaren). De blog- en pagina-editor regelen Ctrl+S zelf
 * (useOpslaanSneltoets). Het venster "Pagina opslaan als…" van de browser komt in het beheer nooit.
 */
function opslaanMetSneltoets(e: KeyboardEvent) {
  const al = e.defaultPrevented;
  e.preventDefault();
  if (al || e.repeat) return;
  const formulieren = Array.from(document.querySelectorAll<HTMLFormElement>(`form[${OPSLAAN_ATTRIBUUT}]`));
  const actief = document.activeElement;
  const i = kiesOpslaanFormulier(
    formulieren.map((f) => ({ focus: Boolean(actief && f.contains(actief)), gewijzigd: f.dataset.gewijzigd === "ja" })),
  );
  const form = formulieren[i];
  if (!form) return;
  const knopje = form.querySelector<HTMLButtonElement>("button:not([type]), button[type=submit]");
  if (knopje?.disabled) return;
  form.requestSubmit(knopje ?? undefined);
}

/**
 * Sneltoetsen voor het hele beheer (staat in AdminNav): "?" opent een overzicht van alle sneltoetsen,
 * Ctrl+S slaat op (zie hierboven). Het overzicht is een gewoon <dialog>: Esc sluit het en de focus blijft erin.
 */
export function Sneltoetsen() {
  const venster = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    function toets(e: KeyboardEvent) {
      if (isOpslaanToets(e)) return opslaanMetSneltoets(e);
      const d = venster.current;
      if (!d || d.open || !isHulpToets(e) || inInvoer(e.target) || document.querySelector("dialog[open]")) return;
      e.preventDefault();
      d.showModal();
    }
    window.addEventListener("keydown", toets);
    return () => window.removeEventListener("keydown", toets);
  }, []);

  return (
    <dialog
      ref={venster}
      aria-labelledby="sneltoetsen-titel"
      onClick={(e) => {
        // Klik naast het venster (op de grijze achtergrond) = sluiten.
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl bg-background p-0 text-foreground backdrop:bg-black/40"
    >
      <div className="flex flex-col gap-4 p-6">
        <h2 id="sneltoetsen-titel" className="text-lg font-semibold">
          Sneltoetsen
        </h2>
        <p className={`text-sm ${tekstZacht}`}>Met deze toetsen gaat het werk sneller. Je hoeft ze niet te gebruiken.</p>
        <dl className="flex flex-col gap-3 text-sm">
          {SNELTOETSEN.map((s) => (
            <div key={s.wat} className="grid grid-cols-[7rem_1fr] gap-3">
              <dt className="flex flex-wrap items-start gap-1">
                {s.toetsen.map((t, i) => (
                  <span key={t} className="flex items-center gap-1">
                    {i > 0 && <span className={`text-xs ${tekstZacht}`}>of</span>}
                    <kbd className="rounded-md border border-black/20 bg-black/5 px-1.5 py-0.5 font-mono text-xs dark:border-white/25 dark:bg-white/10">
                      {t}
                    </kbd>
                  </span>
                ))}
              </dt>
              <dd>
                <span className="font-medium">{s.wat}</span>
                <span className={`block text-xs ${tekstZacht}`}>{s.uitleg}</span>
              </dd>
            </div>
          ))}
        </dl>
        <form method="dialog" className="flex justify-end">
          <button autoFocus className={knop} data-uitleg="Doet dit venster dicht. Dat kan ook met Esc.">
            Sluiten
          </button>
        </form>
      </div>
    </dialog>
  );
}
