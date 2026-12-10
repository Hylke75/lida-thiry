"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

// Invoer bewaren na een fout: er zijn twee hulpjes, elk voor een ander soort formulier.
//
// - Deze (InvoerBewaarder): formulieren op een serverpagina waarvan de actie bij een fout DOORSTUURT naar de
//   pagina met `?fout=…` (redirect). De pagina wordt dan opnieuw opgebouwd, dus het formulier kan niets
//   onthouden; daarom bewaren we de invoer bij het versturen in sessionStorage en zetten we hem daarna terug.
// - `verstuurZonderLegen` (editor/behoudInvoer.ts): client-formulieren met `useActionState`, waarvan de actie
//   de fout TERUGGEEFT (geen redirect). Daar blijft de pagina staan; alleen het automatisch leegmaken door React
//   moet worden voorkomen. Geen opslag nodig.
//
// Vuistregel: stuurt de actie door met `?fout=`? Dan deze. Geeft hij `{ ok: false, … }` terug? Dan die andere.

type Opslag = Record<string, string[]>;
type Veld = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

const OVERSLAAN = new Set(["hidden", "file", "password", "submit", "button", "reset", "image"]);

function velden(form: HTMLFormElement): Veld[] {
  return Array.from(form.elements).filter(
    (el): el is Veld =>
      (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) &&
      Boolean(el.name) &&
      !OVERSLAAN.has(el.type),
  );
}

function lees(form: HTMLFormElement): Opslag {
  const uit: Opslag = {};
  for (const el of velden(form)) {
    uit[el.name] ??= [];
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
      if (el.checked) uit[el.name].push(el.value);
    } else {
      uit[el.name].push(el.value);
    }
  }
  return uit;
}

/** Zet een waarde zo terug dat React het ook merkt (gecontroleerde velden, tellers). */
function zetWaarde(el: Veld, waarde: string) {
  if (el.value === waarde) return;
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, waarde);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
}

function zetTerug(form: HTMLFormElement, opslag: Opslag) {
  const plek: Record<string, number> = {};
  for (const el of velden(form)) {
    const lijst = opslag[el.name];
    if (!lijst) continue;
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
      el.checked = lijst.includes(el.value);
    } else {
      const i = plek[el.name] ?? 0;
      plek[el.name] = i + 1;
      if (lijst[i] !== undefined) zetWaarde(el, lijst[i]);
    }
  }
}

/**
 * Onthoudt wat er in het omringende formulier is ingevuld, en zet het terug als de pagina na het versturen
 * een foutmelding toont (`herstel`). Zonder fout wordt het bewaarde weggegooid. Alleen in deze browsertab
 * (sessionStorage); verborgen velden, wachtwoorden en bestanden worden nooit bewaard.
 */
export function InvoerBewaarder({ sleutel, herstel }: { sleutel: string; herstel: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const herstelRef = useRef(herstel);
  const opslagSleutel = `invoer-bewaarder:${sleutel}`;

  useLayoutEffect(() => {
    herstelRef.current = herstel;
  }, [herstel]);

  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const terugzetten = () => {
      if (!herstelRef.current) return;
      try {
        const ruw = sessionStorage.getItem(opslagSleutel);
        if (ruw) zetTerug(form, JSON.parse(ruw) as Opslag);
      } catch {
        // Geen opslag beschikbaar: dan blijft het formulier gewoon leeg.
      }
    };
    const bewaar = () => {
      try {
        sessionStorage.setItem(opslagSleutel, JSON.stringify(lees(form)));
      } catch {
        // Idem.
      }
    };
    // React maakt het formulier na de actie leeg (reset); daarna zetten we het weer terug.
    const naReset = () => window.setTimeout(terugzetten, 0);
    form.addEventListener("submit", bewaar);
    form.addEventListener("reset", naReset);
    return () => {
      form.removeEventListener("submit", bewaar);
      form.removeEventListener("reset", naReset);
    };
  }, [opslagSleutel]);

  useEffect(() => {
    const form = ref.current?.closest("form");
    try {
      if (!herstel) {
        sessionStorage.removeItem(opslagSleutel);
        return;
      }
      const ruw = sessionStorage.getItem(opslagSleutel);
      if (form && ruw) zetTerug(form, JSON.parse(ruw) as Opslag);
    } catch {
      // Geen opslag beschikbaar.
    }
  }, [herstel, opslagSleutel]);

  return <span ref={ref} hidden />;
}
