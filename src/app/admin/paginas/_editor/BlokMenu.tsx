"use client";

import { useRef, useState } from "react";
import type { FormulierKeuze } from "@/lib/paginas/beheer";
import { blokVoorFormulier, PAGINA_BLOKKEN } from "@/lib/paginas/regels";
import { REVIEW_ONDERWERP_LABEL, REVIEW_ONDERWERPEN, type ReviewOnderwerp } from "@/lib/reviews/regels";
import { REVIEWS_BLOK_MAX, REVIEWS_KEUZE_LABEL, REVIEWS_KEUZES, reviewsBlokNaam, type ReviewKeuze, type ReviewsKeuze } from "@/lib/reviews/blok";
import { knopKlein, tekstZacht } from "@/components/admin/stijl";

/** Uitklapmenu "Blok invoegen" in de opmaakwerkbalk: vaste blokken, reviews (instelbaar) en de nieuwsbriefformulieren. */
export function BlokMenu({ formulieren, reviews = [], onKies }: { formulieren: FormulierKeuze[]; reviews?: ReviewKeuze[]; onKies: (naam: string) => void }) {
  const blokMenu = useRef<HTMLDetailsElement>(null);

  function kies(naam: string) {
    onKies(naam);
    if (blokMenu.current) blokMenu.current.open = false;
  }

  return (
    <details ref={blokMenu} className="relative">
      <summary
        className={`${knopKlein} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
        onMouseDown={(e) => e.preventDefault()}
        data-uitleg="Zet iets extra's in de tekst, zoals een contactformulier. Het komt op de plek van de cursor."
      >
        ＋ Blok invoegen
      </summary>
      <div className="absolute left-0 z-30 mt-1 flex max-h-[70vh] w-80 max-w-[calc(100vw-2rem)] flex-col gap-0.5 overflow-y-auto rounded-xl border border-black/10 bg-kaart p-1.5 text-sm shadow-lg dark:border-white/15">
        {Object.entries(PAGINA_BLOKKEN)
          .filter(([naam]) => naam !== "reviews")
          .map(([naam, uitleg]) => (
            <button
              key={naam}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => kies(naam)}
              className="flex flex-col items-start rounded-lg px-2.5 py-1.5 text-left hover:bg-black/5 dark:hover:bg-white/5"
            >
              <code className="text-xs">{`{${naam}}`}</code>
              <span className={`text-xs ${tekstZacht}`}>{uitleg}</span>
            </button>
          ))}
        <ReviewsInstellen reviews={reviews} onKies={kies} />
        {formulieren.length > 0 && <p className={`px-2.5 pt-2 text-xs font-medium uppercase tracking-wide ${tekstZacht}`}>Nieuwsbriefformulieren</p>}
        {formulieren.map((f) => (
          <button
            key={f.slug}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => kies(blokVoorFormulier(f.slug))}
            className="flex flex-col items-start rounded-lg px-2.5 py-1.5 text-left hover:bg-black/5 dark:hover:bg-white/5"
          >
            <code className="break-all text-xs">{`{${blokVoorFormulier(f.slug)}}`}</code>
            <span className={`text-xs ${tekstZacht}`}>{f.naam}</span>
          </button>
        ))}
      </div>
    </details>
  );
}

/** Het reviewsblok instellen: hoeveel, welke (willekeurig, nieuwste of zelf kiezen) en over welk onderwerp. */
function ReviewsInstellen({ reviews, onKies }: { reviews: ReviewKeuze[]; onKies: (naam: string) => void }) {
  const [aantal, setAantal] = useState(3);
  const [keuze, setKeuze] = useState<ReviewsKeuze>("willekeurig");
  const [onderwerp, setOnderwerp] = useState<ReviewOnderwerp | "">("");
  const [gekozen, setGekozen] = useState<string[]>([]);
  const naam = reviewsBlokNaam({ aantal, keuze, onderwerp: onderwerp || null, ids: gekozen });
  const kanInvoegen = keuze !== "gekozen" || gekozen.length > 0;

  return (
    <fieldset className="mt-1 flex flex-col gap-2 rounded-lg border border-black/10 p-2.5 dark:border-white/15">
      <legend className={`px-1 text-xs font-medium uppercase tracking-wide ${tekstZacht}`}>Reviews van klanten</legend>
      <label className="flex items-center justify-between gap-2 text-xs" data-uitleg="Hoeveel reviews er op deze plek in de pagina komen.">
        Aantal reviews
        <select value={aantal} disabled={keuze === "gekozen"} onChange={(e) => setAantal(Number(e.target.value))} className="rounded border border-black/15 bg-transparent px-1 py-0.5 dark:border-white/20">
          {Array.from({ length: REVIEWS_BLOK_MAX }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label
        className="flex items-center justify-between gap-2 text-xs"
        data-uitleg={"Willekeurig: elke pagina laat andere reviews zien (wisselt per dag).\nNieuwste: de laatst ingevulde reviews.\nZelf kiezen: precies de reviews die je hieronder aanvinkt."}
      >
        Welke reviews
        <select value={keuze} onChange={(e) => setKeuze(e.target.value as ReviewsKeuze)} className="rounded border border-black/15 bg-transparent px-1 py-0.5 dark:border-white/20">
          {REVIEWS_KEUZES.map((k) => (
            <option key={k} value={k}>
              {REVIEWS_KEUZE_LABEL[k]}
            </option>
          ))}
        </select>
      </label>
      {keuze !== "gekozen" && (
        <label className="flex items-center justify-between gap-2 text-xs" data-uitleg="Laat bij voorkeur reviews over dit onderwerp zien. Zijn het er te weinig, dan worden ze aangevuld met andere reviews.">
          Onderwerp
          <select value={onderwerp} onChange={(e) => setOnderwerp(e.target.value as ReviewOnderwerp | "")} className="max-w-40 rounded border border-black/15 bg-transparent px-1 py-0.5 dark:border-white/20">
            <option value="">Alle onderwerpen</option>
            {REVIEW_ONDERWERPEN.map((o) => (
              <option key={o} value={o}>
                {REVIEW_ONDERWERP_LABEL[o]}
              </option>
            ))}
          </select>
        </label>
      )}
      {keuze === "gekozen" && (
        <div className="flex max-h-48 flex-col gap-1 overflow-y-auto" data-uitleg={`Vink de reviews aan die je wilt laten zien (hooguit ${REVIEWS_BLOK_MAX}). Ze komen in de volgorde waarin je ze aanvinkt.`}>
          {reviews.length === 0 && <p className={`text-xs ${tekstZacht}`}>Er zijn nog geen goedgekeurde reviews.</p>}
          {reviews.map((r) => {
            const aan = gekozen.includes(r.id);
            return (
              <label key={r.id} className="flex items-start gap-2 text-xs">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={aan}
                  disabled={!aan && gekozen.length >= REVIEWS_BLOK_MAX}
                  onChange={() => setGekozen((g) => (aan ? g.filter((x) => x !== r.id) : [...g, r.id]))}
                />
                <span>
                  <strong>{r.naam}</strong> <span className={tekstZacht}>{r.begin}…</span>
                </span>
              </label>
            );
          })}
        </div>
      )}
      <button
        type="button"
        disabled={!kanInvoegen}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onKies(naam)}
        className={`${knopKlein} self-start`}
        data-uitleg="Zet het reviewsblok in de tekst, op de plek van de cursor. In het voorbeeld zie je een vak; op de site de echte reviews."
      >
        Reviews invoegen
      </button>
      <code className={`break-all text-[11px] ${tekstZacht}`}>{`{${naam}}`}</code>
    </fieldset>
  );
}
