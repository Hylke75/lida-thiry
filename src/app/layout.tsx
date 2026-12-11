import type { Metadata } from "next";
import { Bezoekersstatistiek } from "@/components/Bezoekersstatistiek";
import { FoutRapporteur } from "@/components/FoutRapporteur";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { InhoudAnker } from "@/components/site/InhoudAnker";
import { SnelMenu } from "@/components/site/SnelMenu";
import { siteUrl } from "@/lib/site";
import { leesWebsite } from "@/lib/website/lees";
import { bouwSiteMetadata } from "@/lib/website/metadata";
import "./globals.css";

// Lettertypen (ontwerp december 2026): koppen in Georgia, lopende tekst in de
// systeemletter (system-ui). Beide staan op het apparaat zelf: geen webfonts.

/**
 * Standaard-metadata voor alle pagina's, uit Beheer → Website → Instellingen
 * (naam, omschrijving, favicon, deelafbeelding). Zonder instellingen of zonder
 * database gelden de standaardwaarden uit de code. Pagina's die zelf een titel of
 * deelafbeelding opgeven, gaan voor (zie lib/website/metadata.ts).
 */
export async function generateMetadata(): Promise<Metadata> {
  return bouwSiteMetadata(await leesWebsite(), siteUrl());
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="nl"
      data-scroll-behavior="smooth"
      className="h-full antialiased"
    >
      <body className="flex min-h-full flex-col">
        {/* Met "Ga naar inhoud"; verbergt zich zelf in het beheer, bij inloggen en in de test. */}
        <SiteHeader />
        {/* Doel van de link "Ga naar inhoud" (niet op de homepage: die heeft een eigen kop). */}
        <InhoudAnker />
        {children}
        {/* Niet in het beheer (dat heeft een eigen navigatie). */}
        <SiteFooter />
        {/* Zwevend menu van het ontwerp (niet op de homepage: die heeft een eigen; niet in het beheer). */}
        <SnelMenu />
        {/* Anoniem en zonder cookies; uit in het beheer (zie Bezoekersstatistiek). */}
        <Bezoekersstatistiek />
        {/* Browserfouten naar de eigen foutlog (Beheer → Instellingen → Fouten). */}
        <FoutRapporteur />
      </body>
    </html>
  );
}
