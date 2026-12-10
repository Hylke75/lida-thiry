"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Uitklapmenu voor telefoon en tablet (een <details>). Klapt vanzelf dicht als je een link kiest of op Escape drukt,
 * zodat je na het kiezen meteen de nieuwe pagina ziet en niet eerst het menu hoeft te sluiten.
 */
export function UitklapMenu({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    function klik(e: MouseEvent) {
      if (e.target instanceof Element && e.target.closest("a")) menu!.open = false;
    }
    function toets(e: KeyboardEvent) {
      if (e.key !== "Escape" || !menu!.open) return;
      menu!.open = false;
      menu!.querySelector("summary")?.focus();
    }
    menu.addEventListener("click", klik);
    document.addEventListener("keydown", toets);
    return () => {
      menu.removeEventListener("click", klik);
      document.removeEventListener("keydown", toets);
    };
  }, []);

  return (
    <details ref={ref} className={className}>
      {children}
    </details>
  );
}
