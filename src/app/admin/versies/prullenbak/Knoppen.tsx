"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { herstelUitPrullenbak, wisUitPrullenbak } from "../acties";
import { knop, knopKlein, knopSecundair, toon } from "@/components/admin/stijl";
import { VerzendKnop } from "../../berichten/Knoppen";

/** "Herstellen" en "Definitief wissen" voor één verwijderde pagina of één verwijderd bericht. */
export function PrullenbakKnoppen({ versieId, soort, refId, titel }: { versieId: string; soort: "pagina" | "blog"; refId: string; titel: string }) {
  const wat = soort === "pagina" ? "pagina" : "bericht";
  return (
    <div className="flex flex-wrap gap-2">
      <form
        action={herstelUitPrullenbak}
        onSubmit={(e) => {
          if (!confirm(`"${titel}" herstellen? Het ${wat === "pagina" ? "wordt een conceptpagina" : "wordt een conceptbericht"}; je kunt het daarna weer publiceren.`)) e.preventDefault();
        }}
      >
        <input type="hidden" name="versie" value={versieId} />
        <VerzendKnop
          bezig="Bezig met herstellen…"
          className={knop}
          data-uitleg="Haalt het terug als concept. Bezoekers zien het pas als je het weer publiceert."
        >
          Herstellen
        </VerzendKnop>
      </form>
      <form
        action={wisUitPrullenbak}
        onSubmit={(e) => {
          if (!confirm(`"${titel}" voor altijd wissen? Daarna kun je deze ${wat} nooit meer terughalen.`)) e.preventDefault();
        }}
      >
        <input type="hidden" name="soort" value={soort} />
        <input type="hidden" name="ref" value={refId} />
        <VerzendKnop
          bezig="Bezig met wissen…"
          className={`${knopSecundair} text-red-700 dark:text-red-300`}
          data-uitleg="Gooit het voor altijd weg. Daarna kun je het nooit meer terughalen."
        >
          Definitief wissen
        </VerzendKnop>
      </form>
    </div>
  );
}

/** Hoe lang de knop "Ongedaan maken" na het verwijderen zichtbaar blijft. */
const ONGEDAAN_MS = 10_000;

/**
 * Groene melding na het verwijderen, met ~10 seconden een knop "Ongedaan maken". Die zet het onderdeel meteen
 * terug uit de prullenbak (zelfde actie als "Herstellen" daar). Daarna verwijst de melding naar de prullenbak.
 * Een eigen <div> i.p.v. <Melding>: een formulier mag niet in een <p> staan.
 */
export function OngedaanMelding({ versieId, wat }: { versieId: string | null; wat: "pagina" | "bericht" }) {
  const [kan, setKan] = useState(Boolean(versieId));
  const [bezig, setBezig] = useState(false);
  useEffect(() => {
    if (!versieId || bezig) return;
    const t = window.setTimeout(() => setKan(false), ONGEDAAN_MS);
    return () => window.clearTimeout(t);
  }, [versieId, bezig]);
  const hem = wat === "pagina" ? "hem" : "het";
  return (
    <div role="status" className={`flex flex-wrap items-center gap-3 rounded-lg px-4 py-3 text-sm ${toon.groen}`}>
      <span>{wat === "pagina" ? "De pagina is verwijderd." : "Het bericht is verwijderd."}</span>
      {kan && versieId ? (
        <form action={herstelUitPrullenbak} onSubmit={() => setBezig(true)}>
          <input type="hidden" name="versie" value={versieId} />
          <VerzendKnop
            bezig="Bezig met terugzetten…"
            className={knopKlein}
            data-uitleg={`Zet ${hem} meteen terug, als concept. Bezoekers zien ${hem} pas als je weer publiceert.`}
          >
            Ongedaan maken
          </VerzendKnop>
        </form>
      ) : (
        <span>
          Per ongeluk? Zet {hem} terug via de{" "}
          <Link href="/admin/versies/prullenbak" className="underline underline-offset-4">
            prullenbak
          </Link>
          .
        </span>
      )}
    </div>
  );
}
