"use client";

import { useState, useTransition } from "react";
import { versiesVanVeld, zetVersieTerug } from "../acties";
import type { TerugzetUitkomst } from "../uitkomst";
import { OORZAAK_TEKST, voorproefje, type HandoutVersie } from "@/lib/handout-versies";
import { toonDatumTijd } from "@/lib/datum";
import { knopKlein, tekstFout, tekstSucces, tekstZacht } from "@/components/admin/stijl";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { WachtKnop } from "@/components/admin/WachtKnop";
import { TERUGGEZET_EVENT, type TeruggezetDetail } from "./TekstMetVoorbeeld";

const fotos = (n: number) => (n === 1 ? "1 foto" : `${n} foto's`);

/** Zet de teruggezette kop en tekst in de invoervelden van de sectie (zonder de pagina te herladen). */
function werkFormulierBij(u: TerugzetUitkomst) {
  if (!u.sectieId || u.tekst === undefined) return;
  const sectie = document.getElementById(`sectie-${u.sectieId}`);
  // Losse invoervelden (kop, korte regel, bijschrift) zijn niet gekoppeld aan React-state: direct invullen.
  const kop = sectie?.querySelector<HTMLInputElement>('input[name="kop"]');
  if (kop && u.kop !== undefined) kop.value = u.kop;
  const regel = sectie?.querySelector<HTMLInputElement>('input[name="tekst"]');
  if (regel) regel.value = u.tekst;
  // Het grote tekstvak luistert zelf (TekstMetVoorbeeld).
  window.dispatchEvent(
    new CustomEvent<TeruggezetDetail>(TERUGGEZET_EVENT, { detail: { sectieId: u.sectieId, tekst: u.tekst } }),
  );
  // Laat het PDF-voorbeeld verversen (zie PdfVoorbeeld).
  window.dispatchEvent(new Event("hand-out-opgeslagen"));
}

/**
 * "Eerdere versies": de laatste versies van dit veld (zoals het er stond vóór opslaan, kopiëren of
 * leegmaken), met per versie een knop om hem terug te zetten.
 */
export function EerdereVersies({ sleutel, veld, kop }: { sleutel: string; veld: string; kop: string }) {
  const [versies, setVersies] = useState<HandoutVersie[] | null>(null);
  const [laadFout, setLaadFout] = useState<string | null>(null);
  const [uitkomst, setUitkomst] = useState<TerugzetUitkomst | null>(null);
  const [laden, startLaden] = useTransition();

  function haal() {
    startLaden(async () => {
      const r = await versiesVanVeld(sleutel, veld);
      if (r.fout !== undefined) setLaadFout(r.fout);
      else {
        setLaadFout(null);
        setVersies(r.versies);
      }
    });
  }

  async function zetTerug(id: string) {
    const u = await zetVersieTerug(sleutel, id);
    setUitkomst(u);
    if (u.ok) {
      werkFormulierBij(u);
      haal();
    }
  }

  return (
    <details
      className="group relative"
      onToggle={(e) => {
        if (e.currentTarget.open) {
          setUitkomst(null);
          haal();
        }
      }}
    >
      <summary
        className={`${knopKlein} cursor-pointer list-none select-none [&::-webkit-details-marker]:hidden`}
        data-uitleg="Bekijk hoe dit stuk er eerder uitzag, en zet zo nodig een oudere versie terug."
      >
        Eerdere versies
      </summary>
      <div className="absolute right-0 z-30 mt-2 flex w-[min(32rem,85vw)] flex-col gap-3 rounded-xl border border-black/10 bg-kaart p-4 shadow-lg dark:border-white/15">
        <p className="text-sm font-medium">
          Eerdere versies van &lsquo;{kop}&rsquo;
          <UitlegIcoon tekst="Elke keer dat dit stuk verandert (opslaan, kopiëren, leegmaken), bewaren we hoe het ervoor was. De laatste 10 blijven bewaard." />
        </p>
        {laadFout ? (
          <p role="alert" className={`text-sm ${tekstFout}`}>
            {laadFout}
          </p>
        ) : versies === null ? (
          <p className={`text-sm ${tekstZacht}`}>Even ophalen…</p>
        ) : versies.length === 0 ? (
          <p className={`text-sm ${tekstZacht}`}>
            Er zijn nog geen eerdere versies. Die komen er vanzelf bij als je dit stuk aanpast.
          </p>
        ) : (
          <ol className={`flex max-h-[26rem] flex-col gap-2 overflow-y-auto ${laden ? "opacity-60" : ""}`}>
            {versies.map((v) => (
              <li key={v.id} className="flex flex-col gap-1.5 rounded-lg border border-black/10 p-3 dark:border-white/15">
                <p className={`text-xs ${tekstZacht}`}>
                  <strong className="font-medium text-foreground">{toonDatumTijd(v.op)}</strong> · {OORZAAK_TEKST[v.oorzaak]}
                  {v.gemaakt_door ? ` · door ${v.gemaakt_door}` : ""}
                </p>
                <p className="line-clamp-3 whitespace-pre-line text-sm" title={v.tekst}>
                  {voorproefje(v.tekst, 280)}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`text-xs ${tekstZacht}`}>
                    {v.met_beelden ? `Met ${fotos(v.beeld_ids.length)}` : "Alleen de tekst"}
                  </span>
                  <form action={() => zetTerug(v.id)}>
                    <WachtKnop
                      className={knopKlein}
                      bezig="Bezig…"
                      bevestiging={
                        `Deze versie van '${kop}' terugzetten?\n\n` +
                        (v.met_beelden ? "De tekst en de foto's worden zoals ze toen waren." : "De tekst wordt zoals hij toen was.") +
                        " Wat er nu staat, wordt eerst bewaard. Dat vind je daarna hier terug."
                      }
                      data-uitleg={
                        v.met_beelden
                          ? "Zet de tekst en de foto's terug zoals ze toen waren. Wat er nu staat, wordt eerst bewaard."
                          : "Zet de tekst terug zoals hij toen was. De foto's blijven zoals ze nu zijn."
                      }
                    >
                      Terugzetten
                    </WachtKnop>
                  </form>
                </div>
              </li>
            ))}
          </ol>
        )}
        {uitkomst && (
          <p role={uitkomst.ok ? "status" : "alert"} className={`text-sm ${uitkomst.ok ? tekstSucces : tekstFout}`}>
            {uitkomst.ok ? "✓ " : ""}
            {uitkomst.melding}
          </p>
        )}
      </div>
    </details>
  );
}
