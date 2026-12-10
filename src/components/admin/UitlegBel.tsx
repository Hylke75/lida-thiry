"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { plaatsBel, type Kant } from "./uitleg-plek";

/**
 * Toont de uitleg van elk element met `data-uitleg="…"` in een wolkje zodra je
 * erover beweegt of het met het toetsenbord kiest (en op een telefoon: aantikt).
 * Eén keer per pagina geplaatst (in AdminNav); elk element, ook in een
 * servercomponent, krijgt zo uitleg met alleen een attribuut. Het wolkje staat
 * `fixed` boven alles, zodat het nooit wegvalt achter een zijbalk of kaartrand.
 *
 * - `data-uitleg`: de tekst (regels met "\n" worden aparte regels).
 * - `data-uitleg-kant`: "onder" (standaard), "boven" of "rechts".
 */
export function UitlegBel() {
  const [doel, setDoel] = useState<{ el: Element; tekst: string } | null>(null);
  const belRef = useRef<HTMLDivElement>(null);
  const wacht = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Vastgezet met een klik op een vraagteken: blijft staan tot je ergens anders klikt.
  const vast = useRef<Element | null>(null);

  useEffect(() => {
    const zoek = (e: Event) => (e.target as Element | null)?.closest?.("[data-uitleg]") ?? null;
    const toon = (el: Element, direct: boolean) => {
      if (wacht.current) clearTimeout(wacht.current);
      const tekst = el.getAttribute("data-uitleg")?.trim();
      if (!tekst) return;
      const zet = () => setDoel({ el, tekst });
      if (direct) zet();
      else wacht.current = setTimeout(zet, 200);
    };
    const verberg = () => {
      if (wacht.current) clearTimeout(wacht.current);
      vast.current = null;
      setDoel(null);
    };
    const over = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = zoek(e);
      if (el) toon(el, false);
    };
    const uit = (e: PointerEvent) => {
      // Na een tik volgt direct een "pointerout": dan moet het wolkje juist blijven staan.
      if (e.pointerType === "touch") return;
      const el = zoek(e);
      const naar = (e.relatedTarget as Element | null)?.closest?.("[data-uitleg]");
      if (el && naar !== el && vast.current !== el) {
        if (vast.current) {
          // Een ander wolkje staat vast: laat dat staan.
          if (wacht.current) clearTimeout(wacht.current);
          const v = vast.current;
          setDoel({ el: v, tekst: v.getAttribute("data-uitleg") ?? "" });
        } else verberg();
      }
    };
    const focus = (e: FocusEvent) => {
      const el = zoek(e);
      // Alleen bij toetsenbordgebruik: na een muisklik blijft de focus anders hangen.
      if (el && (e.target as Element).matches?.(":focus-visible")) toon(el, true);
    };
    // Alleen sluiten als het element met uitleg zelf de focus verliest.
    const blur = (e: FocusEvent) => {
      if (zoek(e) && !vast.current) verberg();
    };
    // Aantikken op een telefoon: wolkje aan bij een uitleg-element, uit bij al het andere.
    // Met de muis: een klik op een vraagteken zet het wolkje vast (nog een klik: weg).
    const tik = (e: PointerEvent) => {
      const el = zoek(e);
      if (e.pointerType === "touch") {
        if (el) toon(el, true);
        else verberg();
        return;
      }
      if (el?.hasAttribute("data-uitleg-klik")) wissel(el);
      else if (vast.current && el !== vast.current) {
        verberg();
      }
    };
    const wissel = (el: Element) => {
      if (vast.current === el) verberg();
      else {
        toon(el, true);
        vast.current = el;
      }
    };
    // Een klik op een vraagteken in een <label> mag het veld van dat label niet kiezen.
    const klik = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.("[data-uitleg-klik]");
      if (el?.closest("label")) e.preventDefault();
    };
    const toets = (e: KeyboardEvent) => {
      if (e.key === "Escape") verberg();
      // Het vraagteken is een <span role="button">: Enter of spatie werkt als een klik.
      const el = e.target as Element | null;
      if ((e.key === "Enter" || e.key === " ") && el?.matches?.("span[data-uitleg-klik]")) {
        e.preventDefault();
        wissel(el);
      }
    };
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerout", uit);
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", blur);
    document.addEventListener("pointerdown", tik);
    document.addEventListener("keydown", toets);
    document.addEventListener("click", klik);
    window.addEventListener("scroll", verberg, true);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerout", uit);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", blur);
      document.removeEventListener("pointerdown", tik);
      document.removeEventListener("keydown", toets);
      document.removeEventListener("click", klik);
      window.removeEventListener("scroll", verberg, true);
      if (wacht.current) clearTimeout(wacht.current);
    };
  }, []);

  // Na het tekenen meten en neerzetten (direct op het element, vóór de browser het toont).
  useLayoutEffect(() => {
    const bel = belRef.current;
    if (!doel || !bel) return;
    const voorkeur = (doel.el.getAttribute("data-uitleg-kant") as Kant | null) ?? "onder";
    const m = bel.getBoundingClientRect();
    const p = plaatsBel(
      doel.el.getBoundingClientRect(),
      { breedte: m.width, hoogte: m.height },
      { breedte: window.innerWidth, hoogte: window.innerHeight },
      voorkeur,
    );
    bel.style.left = `${p.x}px`;
    bel.style.top = `${p.y}px`;
    bel.style.visibility = "visible";
  }, [doel]);

  if (!doel) return null;
  return createPortal(
    <div
      ref={belRef}
      role="tooltip"
      style={{ left: 0, top: 0, visibility: "hidden" }}
      className="pointer-events-none fixed z-[100] w-max max-w-80 rounded-xl bg-foreground px-3.5 py-2.5 text-left font-sans text-[13px] font-normal normal-case leading-relaxed tracking-normal text-background shadow-lg"
    >
      <UitlegRegels tekst={doel.tekst} />
    </div>,
    document.body,
  );
}

/**
 * De tekst van het wolkje, regel voor regel. "• " wordt een ingesprongen
 * punt; een kop vooraan ("Hand-outs: …" of een regel zonder punt) wordt vet.
 */
function UitlegRegels({ tekst }: { tekst: string }) {
  const regels = tekst.split("\n");
  return (
    <span className="flex flex-col gap-1">
      {regels.map((r, i) => {
        if (r.startsWith("• ")) {
          return (
            <span key={i} className="flex gap-1.5 pl-1">
              <span aria-hidden="true">•</span>
              <span>{r.slice(2)}</span>
            </span>
          );
        }
        const kop = /^([^:.]{1,30}): (.+)$/.exec(r);
        if (kop) {
          return (
            <span key={i}>
              <strong className="font-semibold">{kop[1]}:</strong> {kop[2]}
            </span>
          );
        }
        if (i === 0 && regels.length > 1 && !/[.?!]$/.test(r)) {
          return (
            <strong key={i} className="font-semibold">
              {r}
            </strong>
          );
        }
        return <span key={i}>{r}</span>;
      })}
    </span>
  );
}
