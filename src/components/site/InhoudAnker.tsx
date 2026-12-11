"use client";

import { usePathname } from "next/navigation";
import { heeftEigenKop } from "@/lib/paginas/beheer";

/**
 * Doel van de link "Ga naar inhoud" in de gewone kop (elke pagina heeft een
 * eigen <main>). Niet op pagina's met een eigen kop (de homepage): daar is de
 * hoofdinhoud zelf het doel #inhoud.
 */
export function InhoudAnker() {
  const pad = usePathname();
  if (heeftEigenKop(pad)) return null;
  return <span id="inhoud" tabIndex={-1} className="block scroll-mt-24 outline-none" />;
}
