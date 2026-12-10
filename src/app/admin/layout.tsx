import type { Metadata } from "next";

/**
 * Standaardtitel voor beheerpagina's zonder eigen titel: zo staat er in het tabblad van de browser in elk geval
 * "Beheer" en niet de titel van de homepage. Het beheer hoort ook nooit in zoekmachines.
 */
export const metadata: Metadata = {
  title: "Beheer",
  robots: { index: false, follow: false },
};

/**
 * Markeert het beheer (data-thema="beheer"): alleen hier geldt de donkere modus
 * (zie src/app/globals.css). De publieke site is altijd licht. `display: contents`
 * laat de opmaak van de pagina's ongemoeid.
 */
export default function BeheerLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div data-thema="beheer" className="contents">
      {children}
    </div>
  );
}
