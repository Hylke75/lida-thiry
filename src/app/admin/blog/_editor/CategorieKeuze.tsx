"use client";

import { useId, useState } from "react";
import { invoerBreed, knopSecundair, tekstZacht } from "@/components/admin/stijl";
import { MAX_CATEGORIE_LENGTE, MAX_CATEGORIEEN } from "@/lib/blog/regels";
import { maakHoofdcategorie, wisselCategorie, type Velden } from "./velden";

export interface CategorieOptie {
  naam: string;
  /** Hoofdcategorie van deze categorie, of null. */
  ouder: string | null;
}

/**
 * Categorieën van een bericht: aanvinken uit de lijst (subcategorieën ingesprongen
 * onder hun hoofdcategorie, zoals op de oude site), de hoofdcategorie kiezen en
 * eventueel een nieuwe categorie toevoegen.
 */
export function CategorieKeuze({
  id,
  waarde,
  opties,
  onChange,
}: {
  id: string;
  waarde: Pick<Velden, "categorie" | "categorieen">;
  opties: CategorieOptie[];
  onChange: (w: Pick<Velden, "categorie" | "categorieen">) => void;
}) {
  const [nieuw, setNieuw] = useState("");
  const hoofdId = useId();
  const aan = new Set(waarde.categorieen.map((c) => c.toLowerCase()));
  const bekend = new Set(opties.map((o) => o.naam.toLowerCase()));
  // Ook categorieën van dit bericht die (nog) niet in de lijst staan.
  const alle: CategorieOptie[] = [...opties, ...waarde.categorieen.filter((c) => !bekend.has(c.toLowerCase())).map((naam) => ({ naam, ouder: null }))];
  const hoofden = alle.filter((o) => !o.ouder || !alle.some((x) => x.naam === o.ouder));
  const vol = waarde.categorieen.length >= MAX_CATEGORIEEN;

  const vinkje = (o: CategorieOptie, sub: boolean) => (
    <label key={o.naam} className={`flex items-center gap-2 text-sm ${sub ? "pl-6" : ""}`}>
      <input
        type="checkbox"
        checked={aan.has(o.naam.toLowerCase())}
        disabled={vol && !aan.has(o.naam.toLowerCase())}
        onChange={(e) => onChange(wisselCategorie(waarde, o.naam, e.target.checked))}
      />
      {o.naam}
    </label>
  );
  const voegToe = () => {
    const naam = nieuw.replace(/\s+/g, " ").trim().slice(0, MAX_CATEGORIE_LENGTE);
    if (naam && !vol) onChange(wisselCategorie(waarde, alle.find((o) => o.naam.toLowerCase() === naam.toLowerCase())?.naam ?? naam, true));
    setNieuw("");
  };

  return (
    <div className="flex flex-col gap-3">
      <fieldset id={id} className="grid max-h-64 gap-1 overflow-y-auto rounded-md border border-black/10 p-3 sm:grid-cols-2 dark:border-white/15">
        <legend className="sr-only">Categorieën</legend>
        {hoofden.map((h) => (
          <div key={h.naam} className="flex flex-col gap-1">
            {vinkje(h, false)}
            {alle.filter((o) => o.ouder === h.naam).map((o) => vinkje(o, true))}
          </div>
        ))}
      </fieldset>
      {waarde.categorieen.length > 1 && (
        <div className="flex flex-col gap-1">
          <label htmlFor={hoofdId} className="text-sm font-medium">
            Hoofdcategorie
          </label>
          <select id={hoofdId} value={waarde.categorie} onChange={(e) => onChange(maakHoofdcategorie(waarde, e.target.value))} className={invoerBreed}>
            {waarde.categorieen.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <p className={`text-xs ${tekstZacht}`}>Deze staat op de kaart in het blogoverzicht en in het kruimelpad.</p>
        </div>
      )}
      <div className="flex gap-2">
        <input
          aria-label="Nieuwe categorie"
          value={nieuw}
          maxLength={MAX_CATEGORIE_LENGTE}
          disabled={vol}
          onChange={(e) => setNieuw(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              voegToe();
            }
          }}
          className={invoerBreed}
          placeholder="Nieuwe categorie"
        />
        <button type="button" onClick={voegToe} disabled={!nieuw.trim() || vol} className={`${knopSecundair} shrink-0`} data-uitleg="Voegt een nieuwe categorie toe aan dit bericht.">
          Toevoegen
        </button>
      </div>
    </div>
  );
}
