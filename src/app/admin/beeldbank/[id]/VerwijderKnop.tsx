"use client";

import { verwijderBeeld } from "../acties";
import { VerzendKnop } from "../../berichten/Knoppen";
import { knopGevaar } from "@/components/admin/stijl";

export function VerwijderKnop({ id, code }: { id: string; code: string }) {
  return (
    <form
      action={verwijderBeeld}
      onSubmit={(e) => {
        if (!confirm(`Beeld ${code} voor altijd weggooien? Dit kun je niet terugdraaien.`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <VerzendKnop
        bezig="Bezig met weggooien…"
        className={knopGevaar}
        data-uitleg="Gooit deze foto voor altijd weg. Dit kun je niet terugdraaien."
      >
        Beeld verwijderen
      </VerzendKnop>
    </form>
  );
}
