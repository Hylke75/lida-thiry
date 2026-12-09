"use client";

import { knopKlein } from "@/components/admin/stijl";

/** Verwijderknop met bevestiging; roept een server action aan met het id. */
export function VerwijderKnop({
  id,
  naam,
  actie,
  extra,
  uitleg,
  terugTeZetten = false,
}: {
  id: string;
  naam: string;
  actie: (formData: FormData) => Promise<void>;
  extra?: string;
  /** Uitlegwolkje bij de knop (optioneel). */
  uitleg?: string;
  /** Gaat het naar de prullenbak (terug te zetten)? Dan zegt de bevestiging dat, in plaats van "niet ongedaan maken". */
  terugTeZetten?: boolean;
}) {
  const slot = terugTeZetten
    ? "Het gaat naar de prullenbak; daar kun je het terugzetten."
    : "Dit kun je niet ongedaan maken.";
  return (
    <form
      action={actie}
      onSubmit={(e) => {
        if (!confirm(`"${naam}" verwijderen? ${extra ? `${extra} ` : ""}${slot}`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button className={`${knopKlein} text-red-700 dark:text-red-300`} data-uitleg={uitleg}>
        Verwijderen
      </button>
    </form>
  );
}
