"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** Knop van de inloglink: toont "Even geduld…" en kan niet twee keer worden ingedrukt (de link werkt maar één keer). */
export function BevestigKnop({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      autoFocus
      className="rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background hover:opacity-90 disabled:opacity-60"
    >
      {pending ? "Even geduld…" : children}
    </button>
  );
}
