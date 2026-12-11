import { eersteBestaandeLink, linkBestaat } from "@/lib/website/links";
import { SiteDock, type DockItem } from "./SiteDock";

/**
 * Het zwevende menu van het ontwerp voor alle publieke pagina's (zie SiteDock).
 * Alleen naar pagina's die bestaan: Advies gaat naar stijladvies op afstand
 * (anders afspraak of contact), Over Lida naar de pagina over-mij.
 */
export async function SnelMenu() {
  const [advies, overLida, overBestaat] = await Promise.all([
    eersteBestaandeLink("/stijladvies-op-afstand", "/kleuradvies-op-afstand", "/afspraak", "/contact"),
    eersteBestaandeLink("/over-mij", "/contact"),
    linkBestaat("/over-mij"),
  ]);
  const items: DockItem[] = [
    { label: "Figuurtest", href: "/figuurtest" },
    { label: "Advies", href: advies },
    { label: "Artikelen", href: "/blog" },
    ...(overBestaat || overLida !== advies ? [{ label: "Over Lida", href: overLida }] : []),
  ];
  return <SiteDock items={items} />;
}
