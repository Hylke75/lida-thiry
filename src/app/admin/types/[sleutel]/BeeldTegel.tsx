/* eslint-disable @next/next/no-img-element -- tijdelijke (signed) URLs uit de beeldbank */
import Link from "next/link";
import { ActieFormulier } from "../ActieFormulier";
import { verplaatsBeeld, verwijderBeeld } from "../acties";
import { knopKlein } from "@/components/admin/stijl";
import { Verborgen } from "./onderdelen";
import type { SectieBeeld } from "./regels";

/** Eén beeld in een sectie: voorbeeld, code/naam/bijschrift, verplaatsen, uit de sectie halen en naar de beeldbank. */
export function BeeldTegel({
  beeld: b,
  sleutel,
  sectieId,
  sectieKop,
  ookIn,
  eerste,
  laatste,
}: {
  beeld: SectieBeeld;
  sleutel: string;
  sectieId: string;
  sectieKop: string;
  /** De andere hand-outs waarin dit beeld ook staat. */
  ookIn: string[];
  eerste: boolean;
  laatste: boolean;
}) {
  const waarden = {
    sleutel,
    sectie_id: sectieId,
    volgorde: b.volgorde,
    beeld_id: b.beeld_id,
  };
  return (
    <div className="flex w-40 flex-col gap-1.5 rounded-xl border border-black/10 bg-background p-2 dark:border-white/15">
      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-white">
        {b.url ? (
          <img
            src={b.url}
            alt={b.naam ?? b.code}
            loading="lazy"
            className="max-h-full max-w-full object-contain"
          />
        ) : (
          <span className="text-xs text-black/40">
            geen voorbeeld
          </span>
        )}
      </div>
      <p className="text-xs">
        <span className="font-medium">{b.code}</span>
        {b.naam && (
          <span className="block break-all text-foreground/70">
            {b.naam}
          </span>
        )}
      </p>
      {b.bijschrift && (
        <p
          className="line-clamp-2 text-xs italic text-foreground/70"
          title={b.bijschrift}
        >
          &ldquo;{b.bijschrift}&rdquo;
        </p>
      )}
      <p
        className={`text-xs ${ookIn.length ? "text-amber-800 dark:text-amber-300" : "text-foreground/70"}`}
        title={ookIn.length ? `Ook in: ${ookIn.join(", ")}` : undefined}
      >
        {ookIn.length === 0 ? (
          <>Alleen in {sleutel}</>
        ) : (
          <>
            Ook in {ookIn.length} andere: <span className="font-mono">{ookIn.slice(0, 6).join(", ")}</span>
            {ookIn.length > 6 && ` + ${ookIn.length - 6}`}
          </>
        )}
      </p>
      <div className="mt-auto flex items-center gap-1">
        <ActieFormulier actie={verplaatsBeeld} stil>
          <Verborgen
            waarden={{ ...waarden, richting: "links" }}
          />
          <button
            className={knopKlein}
            disabled={eerste}
            aria-label="Naar links"
            data-uitleg="Schuift deze foto één plek naar voren."
          >
            ←
          </button>
        </ActieFormulier>
        <ActieFormulier actie={verplaatsBeeld} stil>
          <Verborgen
            waarden={{ ...waarden, richting: "rechts" }}
          />
          <button
            className={knopKlein}
            disabled={laatste}
            aria-label="Naar rechts"
            data-uitleg="Schuift deze foto één plek naar achteren."
          >
            →
          </button>
        </ActieFormulier>
        <ActieFormulier
          actie={verwijderBeeld}
          stil
          bevestig={`Beeld ${b.code} uit de sectie '${sectieKop}' halen?\n\nHet beeld blijft in de beeldbank staan en in andere hand-outs.`}
        >
          <Verborgen waarden={waarden} />
          <button
            className={`${knopKlein} hover:!border-red-600 hover:!text-red-700`}
            data-uitleg={`Haalt de foto hier weg, alleen in ${sleutel}. Hij blijft in de beeldbank.`}
          >
            Uit sectie halen
          </button>
        </ActieFormulier>
      </div>
      <Link
        href={`/admin/beeldbank/${b.beeld_id}`}
        className="text-xs text-accent underline-offset-4 hover:underline"
        data-uitleg="Opent de foto in de beeldbank. Vervang je hem daar, dan verandert hij overal."
      >
        {ookIn.length
          ? `Vervangen in beeldbank (verandert in ${ookIn.length + 1} hand-outs)`
          : "Bewerken/vervangen in beeldbank"}
      </Link>
    </div>
  );
}
