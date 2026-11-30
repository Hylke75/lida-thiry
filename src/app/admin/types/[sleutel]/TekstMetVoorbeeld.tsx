"use client";

import { useState } from "react";
import { blokken, inlineDelen, type Blok } from "@/lib/pdf/opmaak";
import { BREDE_VELDEN, NIEUWE_PAGINA } from "@/lib/pdf/indeling";
import { GroeiendTekstvak } from "../ActieFormulier";
import { invoerBreed } from "@/components/admin/stijl";
import type { SectieBeeld } from "./regels";

/** Een alinea die helemaal cursief is: een tip (roze in de PDF). */
function isTip(b: Blok): boolean {
  if (b.type !== "para") return false;
  const d = inlineDelen(b.tekst);
  return d.length === 1 && d[0].cursief;
}

function Opgemaakt({ tekst }: { tekst: string }) {
  return (
    <>
      {inlineDelen(tekst).map((d, i) =>
        d.vet ? (
          <span key={i} className="underline">
            {d.tekst}
          </span>
        ) : d.cursief ? (
          <em key={i}>{d.tekst}</em>
        ) : (
          <span key={i}>{d.tekst}</span>
        ),
      )}
    </>
  );
}

function Tekst({ items }: { items: Blok[] }) {
  return (
    <>
      {items.map((b, i) =>
        b.type === "bullet" ? (
          <p key={i} className="flex gap-2 pl-2">
            <span>•</span>
            <span>
              <Opgemaakt tekst={b.tekst} />
            </span>
          </p>
        ) : (
          <p key={i} className="mb-1.5">
            <Opgemaakt tekst={b.tekst} />
          </p>
        ),
      )}
    </>
  );
}

/**
 * Het tekstvak met eronder een voorbeeld in de opmaak van de PDF, dat meeloopt
 * terwijl je typt: kop, tekst, tips in roze en de beelden op hun plek (links
 * naast de tekst, of in een rij eronder vanaf "Je kleuren en dessins").
 */
export function TekstMetVoorbeeld({
  defaultValue,
  kop,
  soort,
  beelden,
}: {
  defaultValue: string;
  kop: string;
  soort: string | null;
  beelden: SectieBeeld[];
}) {
  const [tekst, setTekst] = useState(defaultValue);
  const alles = blokken(tekst);
  const gewoon = alles.filter((b) => !isTip(b));
  const tips = alles.filter(isTip).map((b) => inlineDelen(b.tekst)[0].tekst);
  const breed = soort ? BREDE_VELDEN.has(soort) : false;
  const metUrl = beelden.filter((b) => b.url);

  const plaatjes = (klasse: string) =>
    metUrl.map((b) => (
      // eslint-disable-next-line @next/next/no-img-element
      <img key={b.beeld_id} src={b.url!} alt={b.bijschrift ?? b.code} className={klasse} />
    ));

  return (
    <>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Tekst
        <GroeiendTekstvak
          name="tekst"
          value={tekst}
          onChange={(e) => setTekst(e.target.value)}
          rows={6}
          className={`${invoerBreed} resize-y font-normal leading-relaxed`}
        />
      </label>
      <p className="text-xs text-foreground/70">
        Lege regel = nieuwe alinea · regel beginnen met &ldquo;- &rdquo; = opsommingsteken · **vet** (onderstreept in de
        PDF) · een hele alinea *cursief* = tip in roze
      </p>

      <div className="flex flex-col gap-1">
        <p className="text-xs font-medium text-foreground/70">
          Zo staat dit in de hand-out
          {soort && NIEUWE_PAGINA.has(soort) ? " (begint op een nieuwe pagina)" : ""}:
        </p>
        <div
          aria-label={`Voorbeeld van ${kop}`}
          className="rounded-lg border border-black/10 bg-white p-5 text-[13px] leading-snug text-black shadow-sm"
          style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
        >
          {breed ? (
            <div>
              <p className="mb-2 font-bold uppercase">{kop}</p>
              <Tekst items={gewoon} />
              {tips.length > 0 && (
                <div className="mt-2 italic text-[#FF4F79]">
                  {tips.map((t, i) => (
                    <p key={i}>• {t}</p>
                  ))}
                </div>
              )}
              {metUrl.length > 0 && (
                <div className="mt-3 flex flex-wrap items-end justify-center gap-3">{plaatjes("h-28 w-auto object-contain")}</div>
              )}
            </div>
          ) : (
            <div className="flex gap-4">
              <div className="flex w-24 shrink-0 flex-col items-center gap-2">
                {plaatjes("h-32 w-24 object-contain")}
                {tips.map((t, i) => (
                  <p key={i} className="text-[11px] italic text-[#FF4F79]">
                    {t}
                  </p>
                ))}
              </div>
              <div className="min-w-0 flex-1">
                {soort !== "silhouet" && <p className="font-bold">{kop}</p>}
                <div className={soort === "silhouet" ? "font-bold" : undefined}>
                  <Tekst items={gewoon} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
