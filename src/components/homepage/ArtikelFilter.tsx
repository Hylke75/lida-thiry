"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ONDERWERP_NAMEN, type Onderwerp } from "@/lib/blog/onderwerp";
import { Afbeelding } from "@/components/Afbeelding";

export interface ArtikelTegel {
  onderwerp: Onderwerp;
  label: string;
  href: string;
  /** Omslag van het blogbericht, of een beeld uit het ontwerppakket in /public. */
  beeld: string;
}

const KNOPPEN: readonly { filter: "all" | Onderwerp; label: string }[] = [
  { filter: "all", label: "Alles" },
  { filter: "pasvorm", label: "Pasvorm" },
  { filter: "kleur", label: "Kleur" },
  { filter: "stijl", label: "Stijl" },
];

/**
 * De artikeltegels met onderwerpfilter van de homepage (ontwerp: bron/homepage.js).
 * Knoppen voor een onderwerp zonder tegels staan er niet.
 * Zonder JavaScript staan alle tegels er en blijft de filterbalk verborgen;
 * na het laden verschijnt de balk. De gekozen knop krijgt aria-pressed="true",
 * tegels van een ander onderwerp krijgen `hidden`.
 */
export function ArtikelFilter({ tegels }: { tegels: readonly ArtikelTegel[] }) {
  const [onderwerp, setOnderwerp] = useState<"all" | Onderwerp>("all");
  const [klaar, setKlaar] = useState(false);
  // Pas na hydratatie tonen (zoals filters.hidden = false in het ontwerp).
  // eslint-disable-next-line react-hooks/set-state-in-effect -- eenmalig na het laden in de browser
  useEffect(() => setKlaar(true), []);

  return (
    <>
      <div className="filterbar">
        <div className="wrap filters" role="group" aria-label="Filter op onderwerp" hidden={!klaar}>
          {KNOPPEN.filter((k) => k.filter === "all" || tegels.some((t) => t.onderwerp === k.filter)).map((k) => (
            <button key={k.filter} type="button" data-filter={k.filter} aria-pressed={onderwerp === k.filter} onClick={() => setOnderwerp(k.filter)}>
              {k.label}
            </button>
          ))}
        </div>
      </div>
      <div className="wrap">
        <div className="tiles">
          {tegels.map((t) => {
            const verborgen = onderwerp !== "all" && t.onderwerp !== onderwerp;
            const inhoud = (
              <>
                {/* Decoratief: de titel staat in dezelfde link. Omslagen uit de opslag via next/image. */}
                <Afbeelding src={t.beeld} alt="" breedte={1400} hoogte={1050} sizes="(min-width: 981px) 400px, (min-width: 426px) 50vw, 100vw" />
                <span className="tile-copy">
                  <span className="tile-topic">{ONDERWERP_NAMEN[t.onderwerp]}</span>
                  <span className="tile-label">{t.label}</span>
                  <span className="tile-arrow" aria-hidden="true">
                    →
                  </span>
                </span>
              </>
            );
            return t.href.startsWith("#") ? (
              <a key={t.label} className="tile" data-topic={t.onderwerp} href={t.href} hidden={verborgen}>
                {inhoud}
              </a>
            ) : (
              <Link key={t.label} className="tile" data-topic={t.onderwerp} href={t.href} hidden={verborgen}>
                {inhoud}
              </Link>
            );
          })}
        </div>
      </div>
    </>
  );
}
