"use client";

import { useId, useState, type ComponentProps } from "react";
import { useFormStatus } from "react-dom";

/** Verzendknop die eerst om bevestiging vraagt (bijv. bij verwijderen). */
export function BevestigKnop({ bevestiging, onClick, ...rest }: ComponentProps<"button"> & { bevestiging: string }) {
  return (
    <button
      {...rest}
      onClick={(e) => {
        if (!window.confirm(bevestiging)) e.preventDefault();
        else onClick?.(e);
      }}
    />
  );
}

/** Verzendknop die tijdens het versturen uitgeschakeld is. */
export function VerzendKnop({ children, bezig, ...rest }: ComponentProps<"button"> & { bezig: string }) {
  const { pending } = useFormStatus();
  return (
    <button {...rest} disabled={pending || rest.disabled}>
      {pending ? bezig : children}
    </button>
  );
}

/** Tekstvak met teller. De teller hoort via aria-describedby bij het veld, zodat een schermlezer hem ook noemt. */
export function Tekstvak({ max, begin = "", ...rest }: ComponentProps<"textarea"> & { max: number; begin?: string }) {
  const [lengte, setLengte] = useState(begin.length);
  const tellerId = useId();
  const beschrijving = [rest["aria-describedby"], tellerId].filter(Boolean).join(" ");
  return (
    <div className="flex flex-col gap-1">
      <textarea
        {...rest}
        aria-describedby={beschrijving}
        defaultValue={begin}
        maxLength={max}
        onChange={(e) => setLengte(e.currentTarget.value.length)}
      />
      <span id={tellerId} className="self-end text-xs tabular-nums text-foreground/70">
        {lengte.toLocaleString("nl-NL")} / {max.toLocaleString("nl-NL")}
        <span className="sr-only"> tekens gebruikt</span>
      </span>
    </div>
  );
}
