"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export type Onderwerp = "pasvorm" | "kleur" | "stijl";

export interface ArtikelTegel {
  onderwerp: Onderwerp;
  label: string;
  href: string;
  /** Pad in /public (byte voor byte uit het ontwerppakket). */
  beeld: string;
}

const KNOPPEN: readonly { filter: "all" | Onderwerp; label: string }[] = [
  { filter: "all", label: "Alles" },
  { filter: "pasvorm", label: "Pasvorm" },
  { filter: "kleur", label: "Kleur" },
  { filter: "stijl", label: "Stijl" },
];

const NAMEN: Record<Onderwerp, string> = { pasvorm: "Pasvorm", kleur: "Kleur", stijl: "Stijl" };

/**
 * De artikeltegels met onderwerpfilter van de homepage (ontwerp: bron/homepage.js).
 * Zonder JavaScript staan alle zes tegels er en blijft de filterbalk verborgen;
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
          {KNOPPEN.map((k) => (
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
                {/* Gewone <img>: de beelden zijn al klein (WebP, 640×420) en blijven byte voor byte gelijk. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.beeld} alt="" width={640} height={420} loading="lazy" decoding="async" />
                <span className="tile-copy">
                  <span className="tile-topic">{NAMEN[t.onderwerp]}</span>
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
