"use client";

import { knopKlein } from "@/components/admin/stijl";

/** Verwijderknop met bevestiging; roept een server action aan met het id. */
export function VerwijderKnop({
  id,
  naam,
  actie,
  extra,
  uitleg,
}: {
  id: string;
  naam: string;
  actie: (formData: FormData) => Promise<void>;
  extra?: string;
  /** Uitlegwolkje bij de knop (optioneel). */
  uitleg?: string;
}) {
  return (
    <form
      action={actie}
      onSubmit={(e) => {
        if (!confirm(`"${naam}" verwijderen? ${extra ? `${extra} ` : ""}Dit kun je niet ongedaan maken.`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button className={`${knopKlein} text-red-700 dark:text-red-300`} data-uitleg={uitleg}>
        Verwijderen
      </button>
    </form>
  );
}
