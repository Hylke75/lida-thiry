"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { heeftEigenVoettekst, isActief, toonSiteKop } from "@/lib/paginas/beheer";

export interface DockItem {
  label: string;
  href: string;
}

/**
 * Het zwevende menu uit het ontwerp (.dock), onderaan elke publieke pagina:
 * Figuurtest, Advies, Artikelen en Over Lida. De homepage heeft een eigen dock
 * met ankers; in het beheer, bij inloggen en in de test staat het er niet.
 * Een lege strook eronder houdt de laatste inhoud vrij van het menu.
 */
export function SiteDock({ items }: { items: readonly DockItem[] }) {
  const pad = usePathname();
  if (!toonSiteKop(pad) || heeftEigenVoettekst(pad) || items.length === 0) return null;
  return (
    <>
      <div aria-hidden="true" className="h-[5.5rem]" />
      <nav
        aria-label="Snelmenu"
        className="fixed bottom-[max(15px,env(safe-area-inset-bottom))] left-1/2 z-40 flex w-max max-w-[calc(100%-18px)] -translate-x-1/2 items-center justify-center gap-[0.12rem] rounded-full border border-white/25 bg-[#242527ee] p-[0.32rem] text-white shadow-[0_10px_36px_#272a2a3d] backdrop-blur-[14px]"
      >
        {items.map((i) => {
          const actief = isActief(i.href, pad);
          return (
            <Link
              key={i.href}
              href={i.href}
              aria-current={actief ? "page" : undefined}
              className={`rounded-full px-[0.46rem] py-[0.61rem] text-center text-[0.73rem] font-semibold text-white no-underline hover:bg-white/15 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-focus min-[731px]:px-[0.8rem] min-[731px]:py-[0.55rem] min-[731px]:text-[0.87rem] ${actief ? "bg-white/15" : ""}`}
            >
              {i.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
