"use client";

import { useEffect, useRef } from "react";
import { knopKlein } from "@/components/admin/stijl";
import { volgendLeegVeld } from "@/lib/handout-volledigheid";

/** Het veld (sleutel) van de kaart rond dit element, of null. Kaarten hebben id "veld-<sleutel>". */
const veldVan = (el: Element | null) => el?.closest?.('[id^="veld-"]')?.id.slice("veld-".length) ?? null;

/** Het veld dat nu bovenaan in beeld staat (de laatste kaart waarvan de bovenkant al voorbij is). */
function veldInBeeld(volgorde: readonly string[]): string | null {
  let huidig: string | null = null;
  for (const sleutel of volgorde) {
    const kaart = document.getElementById(`veld-${sleutel}`);
    if (kaart && kaart.getBoundingClientRect().top <= 120) huidig = sleutel;
  }
  return huidig;
}

/**
 * "Ga naar het volgende lege veld": scrolt naar het eerstvolgende lege veld na het veld waar je
 * het laatst in zat (of dat in beeld staat) en zet de cursor erin.
 */
export function VolgendLeegVeld({ volgorde, leeg }: { volgorde: string[]; leeg: string[] }) {
  // Het laatste veld waarin je klikte of typte; los van de knop zelf (die staat bovenaan).
  const laatste = useRef<string | null>(null);
  useEffect(() => {
    const onthoud = (e: FocusEvent) => {
      const veld = veldVan(e.target as Element | null);
      if (veld) laatste.current = veld;
    };
    document.addEventListener("focusin", onthoud);
    return () => document.removeEventListener("focusin", onthoud);
  }, []);

  if (leeg.length === 0) return null;

  function ga() {
    const doel = volgendLeegVeld(volgorde, leeg, laatste.current ?? veldInBeeld(volgorde));
    const kaart = doel ? document.getElementById(`veld-${doel}`) : null;
    if (!kaart) return;
    kaart.scrollIntoView({ behavior: "smooth", block: "start" });
    // Eerst het tekstvak, anders de knop om het veld te vullen.
    const plek =
      kaart.querySelector<HTMLElement>('[name="tekst"]') ??
      kaart.querySelector<HTMLElement>("textarea, input:not([type=hidden])") ??
      kaart.querySelector<HTMLElement>("form button");
    plek?.focus({ preventScroll: true });
    laatste.current = doel;
  }

  return (
    <button
      type="button"
      onClick={ga}
      className={knopKlein}
      data-uitleg="Brengt je naar het volgende stuk dat nog leeg is. Klik nog een keer voor het stuk daarna."
    >
      Ga naar het volgende lege veld ↓
    </button>
  );
}
