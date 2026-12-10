"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { WachtKnop } from "@/components/admin/WachtKnop";
import { UitlegIcoon } from "@/components/admin/Uitleg";
import { invoer, kaart, knopGevaarKlein, knopKlein, tekstFout, tekstSucces, tekstZacht } from "@/components/admin/stijl";
import { ONDERDELEN } from "@/lib/beeldbank-regels";
import { STATUSSEN, STATUS_LABELS } from "@/lib/beeldbank-beheer";
import { bulkBeelden } from "./acties";

/** Id van het formulier; de vinkjes bij de beelden horen er via `form=` bij. */
export const SELECTIE_FORM = "beeldbank-selectie";

/** Vinkje bij één beeld in het raster (staat buiten de link, zodat klikken niet naar het beeld gaat). */
export function SelectieVakje({ id, code }: { id: string; code: string }) {
  return (
    <label
      className="absolute left-2 top-2 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-black/15 bg-white/90 shadow-sm dark:border-white/20 dark:bg-black/70"
      data-uitleg="Vink aan om dit beeld samen met andere tegelijk aan te passen of weg te gooien."
    >
      <input type="checkbox" name="id" value={id} form={SELECTIE_FORM} className="h-4 w-4 accent-accent" />
      <span className="sr-only">Beeld {code} kiezen</span>
    </label>
  );
}

function vakjes(): HTMLInputElement[] {
  return [...document.querySelectorAll<HTMLInputElement>(`input[type=checkbox][name=id][form=${SELECTIE_FORM}]`)];
}

/**
 * Balk boven het raster: meerdere beelden kiezen en dan in één keer weggooien of onderdeel/status aanpassen.
 * Met `ongebruikteIds` (alleen bij het filter "nergens gebruikt") komt er ook een knop om die allemaal weg te gooien.
 */
export function BulkBalk({ ongebruikteIds = [] }: { ongebruikteIds?: string[] }) {
  const [status, actie] = useActionState(bulkBeelden, null);
  const [gekozen, setGekozen] = useState(0);
  const [opPagina, setOpPagina] = useState(0);
  const formulier = useRef<HTMLFormElement>(null);

  // Tellen hoeveel vakjes aan staan; ook na het verversen van de lijst (er kunnen beelden weg zijn).
  useEffect(() => {
    const tel = () => {
      const alle = vakjes();
      setOpPagina(alle.length);
      setGekozen(alle.filter((v) => v.checked).length);
    };
    tel();
    const bijWijziging = (e: Event) => {
      if (e.target instanceof HTMLInputElement && e.target.getAttribute("form") === SELECTIE_FORM) tel();
    };
    // Na een actie zet React het formulier terug (alle vakjes uit); dan opnieuw tellen.
    const bijReset = () => setTimeout(tel, 0);
    const f = formulier.current;
    document.addEventListener("change", bijWijziging);
    f?.addEventListener("reset", bijReset);
    return () => {
      document.removeEventListener("change", bijWijziging);
      f?.removeEventListener("reset", bijReset);
    };
  }, [status]);

  function kiesAlles(aan: boolean) {
    for (const v of vakjes()) v.checked = aan;
    setGekozen(aan ? vakjes().length : 0);
  }

  const allesGekozen = opPagina > 0 && gekozen === opPagina;
  const geen = gekozen === 0;

  return (
    <form ref={formulier} id={SELECTIE_FORM} action={actie} className={kaart}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <label className="flex items-center gap-2 font-medium">
          <input
            type="checkbox"
            checked={allesGekozen}
            onChange={(e) => kiesAlles(e.currentTarget.checked)}
            disabled={opPagina === 0}
            className="h-4 w-4 accent-accent"
          />
          Alles op deze pagina kiezen
          <UitlegIcoon tekst="Zet een vinkje bij alle foto's die je nu ziet. Daarna kun je ze samen aanpassen of weggooien." />
        </label>
        <span className={tekstZacht} aria-live="polite">
          {geen ? "Nog niets gekozen. Vink een of meer beelden aan." : `${gekozen} gekozen`}
        </span>
        {!geen && (
          <button type="button" className={knopKlein} onClick={() => kiesAlles(false)} data-uitleg="Haalt alle vinkjes weg.">
            Niets kiezen
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1 text-xs font-medium">
          <span>
            Nieuw onderdeel
            <UitlegIcoon tekst="Geef alle gekozen foto's hetzelfde onderdeel, zoals broeken. Laat leeg om niets te veranderen." />
          </span>
          <select name="onderdeel" defaultValue="" className={invoer} disabled={geen}>
            <option value="">(niet veranderen)</option>
            {ONDERDELEN.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
            <option value="-">(geen onderdeel)</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          <span>
            Nieuwe status
            <UitlegIcoon tekst="Geef alle gekozen foto's dezelfde status, bijvoorbeeld goedgekeurd. Laat leeg om niets te veranderen." />
          </span>
          <select name="status" defaultValue="" className={invoer} disabled={geen}>
            <option value="">(niet veranderen)</option>
            {STATUSSEN.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <WachtKnop
          name="actie"
          value="wijzig"
          bezig="Bezig met aanpassen…"
          className={knopKlein}
          disabled={geen}
          data-uitleg="Past het onderdeel en/of de status aan van alle gekozen foto's."
        >
          Gekozen beelden aanpassen
        </WachtKnop>
        <WachtKnop
          name="actie"
          value="verwijder"
          bezig="Bezig met weggooien…"
          className={knopGevaarKlein}
          disabled={geen}
          bevestiging={`${gekozen === 1 ? "Dit beeld" : `Deze ${gekozen} beelden`} voor altijd weggooien? Dit kun je niet terugdraaien. Beelden die nog in een hand-out staan, blijven bewaard.`}
          data-uitleg="Gooit de gekozen foto's voor altijd weg. Foto's die nog in een hand-out staan, blijven bewaard."
        >
          Gekozen beelden weggooien
        </WachtKnop>
      </div>

      {ongebruikteIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-t border-black/10 pt-3 text-sm dark:border-white/15">
          {ongebruikteIds.map((id) => (
            <input key={id} type="hidden" name="alleId" value={id} />
          ))}
          <span className={tekstZacht}>
            {ongebruikteIds.length === 1
              ? "1 beeld staat in geen enkele hand-out."
              : `${ongebruikteIds.length} beelden staan in geen enkele hand-out.`}
          </span>
          <WachtKnop
            name="actie"
            value="verwijder-alle"
            bezig="Bezig met weggooien…"
            className={knopGevaarKlein}
            bevestiging={`Alle ${ongebruikteIds.length} ongebruikte beelden voor altijd weggooien (ook op de andere pagina's)? Dit kun je niet terugdraaien.`}
            data-uitleg="Gooit alle foto's uit deze lijst weg, ook die op de volgende pagina's. Ze staan in geen enkele hand-out."
          >
            Alle {ongebruikteIds.length} ongebruikte beelden weggooien
          </WachtKnop>
        </div>
      )}

      {status && (
        <p className={status.ok ? tekstSucces : tekstFout} role="status">
          {status.melding}
        </p>
      )}
    </form>
  );
}
