"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { conceptSleutel, conceptTijdTekst, leesConcept, moetConceptTonen, schrijfConcept, type Concept } from "./concept";

// Reservekopie van niet-opgeslagen werk in deze browser (localStorage), voor als de browser of computer
// vastloopt. Dit is géén automatisch opslaan: er gaat niets naar de server.

const WACHTTIJD = 1000;
const GEWIJZIGD_EVENT = "concept-bewaren";

type Momentopname = { ruw: string | null; concept: Concept<unknown> | null; tijdTekst: string };
const LEEG: Momentopname = { ruw: null, concept: null, tijdTekst: "" };

// Per sleutel de laatst gelezen kopie, zodat useSyncExternalStore steeds hetzelfde object terugkrijgt.
const gelezen = new Map<string, Momentopname>();

function leesOpslag(sleutel: string): Momentopname {
  let ruw: string | null = null;
  try {
    ruw = localStorage.getItem(sleutel);
  } catch {
    // Geen opslag beschikbaar (privévenster, uitgezet): dan geen reservekopie.
  }
  if (!ruw) return LEEG;
  const oud = gelezen.get(sleutel);
  if (oud?.ruw === ruw) return oud;
  const nu = Date.now();
  const concept = leesConcept<unknown>(ruw, nu);
  const nieuw = { ruw, concept, tijdTekst: concept ? conceptTijdTekst(concept.tijd, nu) : "" };
  gelezen.set(sleutel, nieuw);
  return nieuw;
}

function wijzigOpslag(sleutel: string, ruw: string | null) {
  try {
    if (ruw === null) localStorage.removeItem(sleutel);
    else localStorage.setItem(sleutel, ruw);
  } catch {
    // Vol of niet beschikbaar: niets aan te doen, het gewone opslaan werkt nog steeds.
  }
  window.dispatchEvent(new Event(GEWIJZIGD_EVENT));
}

function luister(melden: () => void) {
  window.addEventListener("storage", melden);
  window.addEventListener(GEWIJZIGD_EVENT, melden);
  return () => {
    window.removeEventListener("storage", melden);
    window.removeEventListener(GEWIJZIGD_EVENT, melden);
  };
}

/**
 * Bewaart niet-opgeslagen invoer van een editor in de browser en biedt bij het openen aan om een eerder
 * achtergebleven versie terug te zetten.
 *
 * - `soort` + `id`: welke editor (bijv. "blog" + bericht-id).
 * - `waarden`: wat er nu in de editor staat; `gewijzigd`: of dat afwijkt van de opgeslagen versie.
 * - `opgeslagen` / `opgeslagenOp`: de opgeslagen versie en wanneer die is bewaard (null = onbekend).
 * - `herstel`: zet bewaarde waarden terug in de editor (en markeert hem als gewijzigd).
 *
 * Roep `wis()` aan na geslaagd opslaan. `gevonden` is gezet zolang de keuze Terugzetten/Weggooien openstaat;
 * zolang wordt er niets overschreven.
 */
export function useConceptBewaren<T>({
  soort,
  id,
  waarden,
  gewijzigd,
  opgeslagen,
  opgeslagenOp,
  herstel,
}: {
  soort: string;
  id: string;
  waarden: T;
  gewijzigd: boolean;
  opgeslagen: T;
  opgeslagenOp: string | null;
  herstel: (waarden: T) => void;
}) {
  const sleutel = conceptSleutel(soort, id);
  const opname = useSyncExternalStore(
    luister,
    () => leesOpslag(sleutel),
    () => LEEG,
  );
  // Wordt true zodra deze editor zelf een kopie bewaart of er een terugzet: daarna geen melding meer.
  const [afgehandeld, setAfgehandeld] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  const concept = opname.concept as Concept<T> | null;
  const wachtOpKeuze = useMemo(
    () => !afgehandeld && moetConceptTonen(concept, opgeslagenOp, opgeslagen),
    [afgehandeld, concept, opgeslagenOp, opgeslagen],
  );

  const bewaar = useEffectEvent(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    wijzigOpslag(sleutel, schrijfConcept(waarden, Date.now()));
    setAfgehandeld(true);
  });

  // Even na het typen bewaren (niet bij elke letter); niet zolang er nog een keuze openstaat.
  useEffect(() => {
    if (!gewijzigd || wachtOpKeuze) return;
    const t = window.setTimeout(bewaar, WACHTTIJD);
    timer.current = t;
    return () => {
      window.clearTimeout(t);
      if (timer.current === t) timer.current = undefined;
    };
  }, [gewijzigd, wachtOpKeuze, waarden, sleutel]);

  // Gaat het tabblad dicht of naar de achtergrond terwijl er nog iets wacht: meteen bewaren.
  useEffect(() => {
    const nuBewaren = () => {
      if (timer.current !== undefined) bewaar();
    };
    const verborgen = () => document.visibilityState === "hidden" && nuBewaren();
    window.addEventListener("pagehide", nuBewaren);
    document.addEventListener("visibilitychange", verborgen);
    return () => {
      window.removeEventListener("pagehide", nuBewaren);
      document.removeEventListener("visibilitychange", verborgen);
    };
  }, []);

  return {
    /** De gevonden versie (met het moment in gewone taal), of null. */
    gevonden: wachtOpKeuze && concept ? { tijdTekst: opname.tijdTekst } : null,
    terugzetten() {
      if (!concept) return;
      setAfgehandeld(true);
      herstel(concept.waarden);
    },
    weggooien() {
      wijzigOpslag(sleutel, null);
    },
    /** Na geslaagd opslaan: de reservekopie is niet meer nodig. */
    wis() {
      window.clearTimeout(timer.current);
      timer.current = undefined;
      wijzigOpslag(sleutel, null);
    },
  };
}

export type ConceptBewaren = ReturnType<typeof useConceptBewaren>;
