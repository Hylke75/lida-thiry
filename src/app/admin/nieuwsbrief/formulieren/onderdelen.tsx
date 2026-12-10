"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { knopKlein } from "@/components/admin/stijl";

/** Toont een stukje tekst (zoals een blokcode of link) met een kopieerknop. */
export function Kopieer({ tekst, label = "Kopieer" }: { tekst: string; label?: string }) {
  const [gekopieerd, setGekopieerd] = useState(false);

  async function kopieer() {
    try {
      await navigator.clipboard.writeText(tekst);
      setGekopieerd(true);
      window.setTimeout(() => setGekopieerd(false), 2000);
    } catch {
      window.prompt("Kopieer deze tekst:", tekst);
    }
  }

  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <code className="min-w-0 truncate rounded bg-black/5 px-1.5 py-0.5 text-xs dark:bg-white/10">{tekst}</code>
      <button
        type="button"
        onClick={kopieer}
        className={knopKlein}
        data-uitleg="Kopieert deze tekst. Plak hem daarna op een pagina of in een bericht."
      >
        <span aria-live="polite">{gekopieerd ? "Gekopieerd ✓" : label}</span>
      </button>
    </span>
  );
}

/** Verzendknop die eerst om bevestiging vraagt. Tijdens het verwerken staat hij uit (niet dubbel te klikken). */
export function BevestigVerzend({
  bevestiging,
  className,
  uitleg,
  children,
}: {
  bevestiging: string;
  className?: string;
  /** Uitlegwolkje bij de knop (optioneel). */
  uitleg?: string;
  children: React.ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      className={className}
      data-uitleg={uitleg}
      disabled={pending}
      aria-busy={pending || undefined}
      onClick={(e) => {
        if (!window.confirm(bevestiging)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
