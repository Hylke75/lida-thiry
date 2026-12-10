import type { Volledigheid } from "@/lib/handout-volledigheid";

/**
 * "X van Y velden ingevuld" met een klein balkje. Groen als alles is ingevuld.
 * `kort`: alleen "X van Y" (voor in een tabel).
 */
export function Voortgang({ v, kort = false, className }: { v: Volledigheid; kort?: boolean; className?: string }) {
  const klaar = v.totaal > 0 && v.ingevuld === v.totaal;
  const tekst = kort ? `${v.ingevuld} van ${v.totaal}` : `${v.ingevuld} van ${v.totaal} velden ingevuld`;
  return (
    <span
      className={`inline-flex flex-col gap-1 ${className ?? ""}`}
      data-uitleg={
        klaar
          ? "Alle vaste stukken van deze hand-out zijn ingevuld."
          : `Nog ${v.leeg.length} ${v.leeg.length === 1 ? "stuk is" : "stukken zijn"} leeg. Lege stukken ziet de klant niet.`
      }
    >
      <span className="text-xs tabular-nums">{tekst}</span>
      <span
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={v.totaal}
        aria-valuenow={v.ingevuld}
        aria-label={`${v.ingevuld} van ${v.totaal} velden ingevuld`}
        className="block h-1.5 w-full min-w-16 overflow-hidden rounded-full bg-black/10 dark:bg-white/15"
      >
        <span
          className={`block h-full rounded-full ${klaar ? "bg-emerald-600" : "bg-accent"}`}
          style={{ width: `${v.procent}%` }}
        />
      </span>
    </span>
  );
}
