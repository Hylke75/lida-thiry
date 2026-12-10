"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";

/**
 * Verzendknop voor een formulier met een serveractie (`<form action={…}>`).
 * - Zolang het formulier bezig is, is de knop uitgeschakeld: zo kun je niet per ongeluk twee keer klikken
 *   (bijvoorbeeld twee mails of twee bestellingen).
 * - De aangeklikte knop toont dan `bezig` (standaard ‘Bezig…’). Heeft de knop een name/value, dan toont alleen
 *   de knop waarop geklikt is die tekst; de andere knoppen in hetzelfde formulier zijn wel uitgeschakeld.
 * - Met `bevestiging` wordt eerst gevraagd of het echt moet (bij verwijderen en andere onomkeerbare acties).
 */
export function WachtKnop({
  bezig = "Bezig…",
  bevestiging,
  children,
  onClick,
  disabled,
  ...rest
}: ComponentProps<"button"> & { bezig?: string; bevestiging?: string }) {
  const { pending, data } = useFormStatus();
  const naam = typeof rest.name === "string" && rest.name ? rest.name : null;
  const dezeKnop = pending && (!naam || data?.get(naam) === String(rest.value ?? ""));
  return (
    <button
      {...rest}
      disabled={pending || disabled}
      aria-busy={dezeKnop || undefined}
      onClick={(e) => {
        if (bevestiging && !window.confirm(bevestiging)) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
    >
      {dezeKnop ? bezig : children}
    </button>
  );
}
