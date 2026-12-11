import Link from "next/link";
import { SocialIconen } from "@/components/SocialIconen";
import { leesSectie } from "@/lib/inhoud/lees";
import { WEBSITE_KOP } from "@/lib/inhoud/groepen/website";
import { telefoonLink } from "@/lib/website/instellingen";
import { bestaandeLinks, linkBestaat } from "@/lib/website/links";
import { kiesMenu, zonderDubbele } from "@/lib/website/weergave";
import { AlleenPubliek } from "./AlleenPubliek";
import { leesSiteNavigatie } from "./navigatie";
import { CONTAINER } from "./stijl";
import { Woordmerk } from "./Woordmerk";

const META_LINK = "inline-flex min-h-11 items-center underline-offset-4 hover:text-ink-soft hover:underline";

/**
 * Voettekst van de publieke site (docs/ontwerp: .site-footer): woordmerk, de
 * menulinks plus pagina's met "in footer" en de vaste voettekstlinks (Beheer →
 * Teksten → Kop en voettekst), een optionele korte zin en contactregel, en een
 * regel met ©, privacy, voorwaarden en contact (een beheerlink alleen als die in
 * Beheer → Website → Instellingen aan staat; standaard uit); plus de social-media-links en het
 * telefoonnummer uit Beheer → Website → Instellingen. Niet in het beheer zelf.
 */
export async function SiteFooter() {
  const jaar = new Date().getFullYear();
  const [nav, kop, contact] = await Promise.all([leesSiteNavigatie(), leesSectie(WEBSITE_KOP), linkBestaat("/contact")]);
  const vast = await bestaandeLinks(kiesMenu([], kop.voetLinks));
  const links = zonderDubbele(nav.menu, nav.footer, vast);
  const label = (tekst: string, standaard: string) => tekst.trim() || standaard;
  const tagline = kop.voetTagline.trim();
  const contactregel = kop.voetContactregel.trim();
  const { telefoon } = nav.site;
  return (
    <AlleenPubliek>
      <footer className="mt-16 border-t border-line bg-white py-8">
        <div
          className={`${CONTAINER} grid grid-cols-1 items-center justify-items-center gap-8 text-center desktop:grid-cols-[auto_1fr_auto] desktop:justify-items-stretch desktop:text-left`}
        >
          <div className="flex flex-col items-center gap-2 desktop:items-start">
            <Woordmerk naam={nav.site.korteNaam} subregel={nav.subregel} logo={nav.logo} />
            {tagline && <p className="m-0 max-w-[34ch] text-[17px] text-ink-soft">{tagline}</p>}
          </div>
          <nav aria-label="Voettekst">
            <ul className="flex flex-wrap justify-center gap-x-6 text-[15px] font-semibold text-ink">
              {links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="inline-flex min-h-11 items-center underline-offset-4 hover:text-ink-soft hover:underline">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex flex-col items-center gap-1 text-[15px] text-ink-soft desktop:items-end">
            <SocialIconen links={nav.site.social} siteNaam={nav.site.korteNaam} />
            {(contactregel || telefoon) && (
              <p className="m-0 flex flex-wrap items-center justify-center gap-x-1.5">
                {contactregel && <span>{contactregel}</span>}
                {contactregel && telefoon && <span aria-hidden="true">·</span>}
                {telefoon && (
                  <a href={telefoonLink(telefoon)} className={META_LINK}>
                    {telefoon}
                  </a>
                )}
              </p>
            )}
            <p className="m-0 flex flex-wrap items-center justify-center gap-x-1.5">
              <span>
                © {jaar} {nav.site.volledigeNaam}
              </span>
              <span aria-hidden="true">·</span>
              <Link href="/privacy" className={META_LINK}>
                {label(kop.voetPrivacy, "Privacy")}
              </Link>
              <span aria-hidden="true">·</span>
              <Link href="/voorwaarden" className={META_LINK}>
                {label(kop.voetVoorwaarden, "Voorwaarden")}
              </Link>
              {contact && (
                <>
                  <span aria-hidden="true">·</span>
                  <Link href="/contact" className={META_LINK}>
                    {label(kop.voetContact, "Contact")}
                  </Link>
                </>
              )}
              {nav.site.beheerlinkInFooter && (
                <>
                  <span aria-hidden="true">·</span>
                  <Link href="/admin/inloggen" className={META_LINK}>
                    Beheer
                  </Link>
                </>
              )}
            </p>
          </div>
        </div>
      </footer>
    </AlleenPubliek>
  );
}
