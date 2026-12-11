"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { heeftEigenVoettekst } from "@/lib/paginas/beheer";

/**
 * Toont de inhoud overal behalve in het beheer (/admin), dat een eigen navigatie
 * heeft, en op pagina's met een eigen voettekst in het ontwerp (de homepage).
 */
export function AlleenPubliek({ children }: { children: ReactNode }) {
  const pad = usePathname();
  if (pad === "/admin" || pad?.startsWith("/admin/") || heeftEigenVoettekst(pad)) return null;
  return children;
}
