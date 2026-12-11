import Link from "next/link";
import type { ReactNode } from "react";
import { huidigeBeheerder } from "@/lib/admin-auth";
import { magPad, type Rol } from "@/lib/rollen";
import { BerichtenTeller } from "./BerichtenTeller";
import { PreviewWaarschuwing } from "./PreviewWaarschuwing";
import { PwaRegistratie } from "./PwaRegistratie";
import { UitklapMenu } from "./UitklapMenu";
import { ZoekVeld } from "./ZoekVeld";
import { UitlegBel } from "@/components/admin/UitlegBel";
import { PaginaUitleg } from "@/components/admin/PaginaUitleg";
import { Sneltoetsen } from "@/components/admin/Sneltoetsen";
import { PAGINA_UITLEG } from "@/lib/admin-uitleg";

interface NavLink {
  href: string;
  label: string;
}

type IcoonNaam = "huis" | "mensen" | "agenda" | "tas" | "advies" | "beeld" | "wereld" | "post" | "instellingen";

interface NavGroep {
  label: string;
  /** Kopje in de zijbalk waaronder de groep staat; `null` = bovenaan zonder kopje, "onder" = onderaan. */
  sectie: string | null;
  icoon: IcoonNaam;
  links: readonly NavLink[];
}

/**
 * De beheernavigatie in groepen. In de zijbalk staat elke groep als één regel
 * met icoon; van de groep waarin je zit klappen de pagina's eronder open.
 */
const GROEPEN = [
  {
    label: "Overzicht",
    sectie: null,
    icoon: "huis",
    links: [
      { href: "/admin", label: "Overzicht" },
      { href: "/admin/rondleiding", label: "Rondleiding" },
      { href: "/admin/statistieken", label: "Statistieken" },
    ],
  },
  {
    label: "Relaties",
    sectie: "Klanten",
    icoon: "mensen",
    links: [
      { href: "/admin/adresboek", label: "Adresboek" },
      { href: "/admin/berichten", label: "Berichten" },
      { href: "/admin/reviews", label: "Reviews" },
    ],
  },
  {
    label: "Afspraken",
    sectie: "Klanten",
    icoon: "agenda",
    links: [
      { href: "/admin/afspraken", label: "Agenda" },
      { href: "/admin/afspraken/instellingen", label: "Instellingen" },
    ],
  },
  {
    label: "Verkoop",
    sectie: "Klanten",
    icoon: "tas",
    links: [
      { href: "/admin/bestellingen", label: "Bestellingen" },
      { href: "/admin/kortingscodes", label: "Kortingscodes" },
      { href: "/admin/cadeaubonnen", label: "Cadeaubonnen" },
      { href: "/admin/cadeaubonnen/instellingen", label: "Cadeaubon-instellingen" },
    ],
  },
  {
    label: "Advies",
    sectie: "Kledingadvies",
    icoon: "advies",
    links: [
      { href: "/admin/types", label: "Hand-outs" },
      { href: "/admin/types/velden", label: "Teksten per onderdeel" },
      { href: "/admin/lichaamstypes", label: "Lichaamstypes" },
      { href: "/admin/rekentool", label: "Rekentool" },
      { href: "/admin/meetinstructies", label: "Meetinstructies" },
    ],
  },
  {
    label: "Beeldbank",
    sectie: "Kledingadvies",
    icoon: "beeld",
    links: [{ href: "/admin/beeldbank", label: "Beeldbank" }],
  },
  {
    label: "Website",
    sectie: "Website en nieuwsbrief",
    icoon: "wereld",
    links: [
      { href: "/admin/paginas", label: "Pagina's" },
      { href: "/admin/website/homepage", label: "Homepage" },
      { href: "/admin/blog", label: "Blog" },
      { href: "/admin/blog/ai", label: "Schrijven met AI" },
      { href: "/admin/teksten", label: "Teksten" },
      { href: "/admin/media", label: "Media" },
      { href: "/admin/website/seo", label: "SEO" },
      { href: "/admin/doorverwijzingen", label: "Doorverwijzingen" },
      { href: "/admin/versies/prullenbak", label: "Prullenbak" },
      { href: "/admin/website", label: "Instellingen" },
    ],
  },
  {
    label: "Nieuwsbrief",
    sectie: "Website en nieuwsbrief",
    icoon: "post",
    links: [
      { href: "/admin/nieuwsbrief", label: "Overzicht" },
      { href: "/admin/nieuwsbrief/campagnes", label: "Campagnes" },
      { href: "/admin/nieuwsbrief/contacten", label: "Contacten" },
      { href: "/admin/nieuwsbrief/formulieren", label: "Formulieren" },
      { href: "/admin/nieuwsbrief/automatisch", label: "Automatisch" },
      { href: "/admin/nieuwsbrief/afleverbaarheid", label: "Afleverbaarheid" },
    ],
  },
  {
    label: "Instellingen",
    sectie: "onder",
    icoon: "instellingen",
    links: [
      { href: "/admin/instellingen", label: "Algemeen" },
      { href: "/admin/beheerders", label: "Beheerders" },
      { href: "/admin/meldingen", label: "Meldingen" },
      { href: "/admin/fouten", label: "Fouten" },
      { href: "/admin/backup", label: "Back-up" },
      { href: "/admin/beveiliging", label: "Beveiliging" },
      { href: "/admin/logboek", label: "Logboek" },
    ],
  },
] as const satisfies readonly NavGroep[];

export type AdminPagina = (typeof GROEPEN)[number]["links"][number]["href"];

/** Een beheerpagina of een pagina daaronder (bijv. "/admin/nieuwsbrief/campagnes/123"). */
export type AdminPad = AdminPagina | `${AdminPagina}/${string}`;

const ALLE_HREFS: readonly string[] = GROEPEN.flatMap((g) => g.links.map((l) => l.href));

/**
 * De navigatielink die bij `pad` hoort: een exacte match, anders de langste link
 * waar het pad onder valt ("/admin/nieuwsbrief/campagnes/123" → Campagnes).
 */
function actieveLink(pad: string | undefined): string | undefined {
  if (!pad) return undefined;
  if (ALLE_HREFS.includes(pad)) return pad;
  return ALLE_HREFS.filter((h) => h !== "/admin" && pad.startsWith(`${h}/`)).sort((a, b) => b.length - a.length)[0];
}

/** Korte uitleg bij een menulink (het wolkje bij hover). */
function linkUitleg(href: string): string | undefined {
  return (PAGINA_UITLEG as Record<string, { kort: string }>)[href]?.kort;
}

/** Uitleg bij een groep in de zijbalk: wat je onder elke link vindt. */
function groepUitleg(g: NavGroep): string {
  if (g.links.length === 1) return linkUitleg(g.links[0].href) ?? g.label;
  return g.links.map((l) => `${l.label}: ${linkUitleg(l.href) ?? ""}`).join("\n");
}

function groepIsActief(g: NavGroep, actief: string | undefined): boolean {
  return g.links.some((l) => l.href === actief);
}

function pil(actief: boolean): string {
  return `inline-flex min-h-10 items-center rounded-full px-3 py-2 ${
    actief
      ? "bg-accent-zacht font-medium text-accent"
      : "text-foreground/70 hover:bg-black/5 dark:hover:bg-white/5"
  }`;
}

/** Lijn-iconen (24×24, in de tekstkleur) voor de zijbalk. */
const ICONEN: Record<IcoonNaam | "uit", ReactNode> = {
  huis: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  mensen: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  agenda: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </>
  ),
  tas: (
    <>
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
      <path d="M3 6h18M16 10a4 4 0 0 1-8 0" />
    </>
  ),
  advies: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
    </>
  ),
  beeld: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-5-5L5 21" />
    </>
  ),
  wereld: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20" />
    </>
  ),
  post: (
    <>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-10 6L2 7" />
    </>
  ),
  instellingen: <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />,
  uit: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
};

function Icoon({ naam }: { naam: IcoonNaam | "uit" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ICONEN[naam]}
    </svg>
  );
}

function Uitloggen({ className }: { className?: string }) {
  return (
    <form action="/auth/uitloggen" method="post" className={className}>
      <button className="min-h-10 px-2 py-2 text-foreground/70 underline underline-offset-4 hover:text-black/80 dark:hover:text-white/80">
        Uitloggen
      </button>
    </form>
  );
}

/**
 * De groepen en links die een rol mag zien (lege groepen vallen weg). Zonder
 * volledige inlog (tweestapsverificatie nog in te stellen) alleen Beveiliging.
 */
function zichtbareGroepen(rol: Rol | null, alleenBeveiliging: boolean): NavGroep[] {
  return GROEPEN.map((g) => ({
    ...g,
    links: g.links.filter((l) => (alleenBeveiliging ? l.href === "/admin/beveiliging" : magPad(rol, l.href))),
  })).filter((g) => g.links.length > 0);
}

/** Eén groep in de zijbalk: regel met icoon; open (met de pagina's eronder) als je erin zit. */
function ZijbalkGroep({ g, actief }: { g: NavGroep; actief: string | undefined }) {
  const open = groepIsActief(g, actief);
  const enkel = g.links.length === 1;
  const metBerichten = g.links.some((l) => l.href === "/admin/berichten");
  return (
    <li>
      <Link
        href={g.links[0].href}
        aria-current={open ? (enkel || actief === g.links[0].href ? "page" : "true") : undefined}
        data-uitleg={groepUitleg(g)}
        data-uitleg-kant="rechts"
        className={`flex items-center gap-3 rounded-full px-3 py-2.5 text-[15px] transition-colors ${
          open
            ? "bg-[#222] font-medium text-white dark:bg-white dark:text-[#161617]"
            : "text-foreground/80 hover:bg-black/5 hover:text-foreground dark:hover:bg-white/5"
        }`}
      >
        <Icoon naam={g.icoon} />
        <span className="flex-1">{g.label}</span>
        {metBerichten && <BerichtenTeller />}
      </Link>
      {open && !enkel && (
        <ul className="mt-1 mb-2 ml-[1.4rem] flex flex-col border-l border-line pl-3 dark:border-white/15">
          {g.links.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={actief === l.href ? "page" : undefined}
                data-uitleg={linkUitleg(l.href)}
                data-uitleg-kant="rechts"
                className={`block rounded-lg px-3 py-1.5 text-sm ${
                  actief === l.href
                    ? "bg-accent-zacht font-medium text-accent dark:text-white"
                    : "text-foreground/70 hover:bg-black/5 hover:text-foreground dark:hover:bg-white/5"
                }`}
              >
                {l.label}
                {l.href === "/admin/berichten" && <BerichtenTeller />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/**
 * Navigatie van elke beheerpagina; toont alleen wat de rol van de beheerder mag.
 * Groot scherm: vaste zijbalk links (de pagina schuift op via `.beheer-zijbalk`
 * in globals.css) en bovenaan de pagina een balk met zoeken en waar je bent.
 * Kleiner scherm: compacte balk met uitklapmenu.
 */
export async function AdminNav({ actief: pad }: { actief?: AdminPad }) {
  const actief = actieveLink(pad);
  const ik = await huidigeBeheerder();
  const groepen: readonly NavGroep[] = zichtbareGroepen(ik?.rol ?? null, !ik || ik.mfa !== "ok");
  const metZoeken = Boolean(ik && ik.mfa === "ok" && magPad(ik.rol, "/admin/zoeken"));
  const beginHref = groepen[0]?.links[0]?.href ?? "/admin/beveiliging";
  const huidigeGroep = groepen.find((g) => groepIsActief(g, actief));
  const huidigeLink = huidigeGroep?.links.find((l) => l.href === actief);
  const metUitleg = Boolean(ik && ik.mfa === "ok");

  // Zijbalk: groepen per sectie, in de volgorde van GROEPEN; "onder" komt onderaan.
  const secties: { titel: string | null; groepen: NavGroep[] }[] = [];
  for (const g of groepen.filter((g) => g.sectie !== "onder")) {
    const laatste = secties.at(-1);
    if (laatste && laatste.titel === g.sectie) laatste.groepen.push(g);
    else secties.push({ titel: g.sectie, groepen: [g] });
  }
  const onder = groepen.filter((g) => g.sectie === "onder");

  return (
    <>
      <aside
        className="beheer-zijbalk fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-kaart lg:flex dark:border-white/15"
      >
        <Link href={beginHref} className="flex flex-col px-6 pt-6 pb-5">
          <span className="font-serif text-[1.7rem] leading-none tracking-[-0.055em]">Lida Thiry</span>
          <span className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground/60">Beheer</span>
        </Link>
        <nav aria-label="Beheer" className="flex flex-1 flex-col overflow-y-auto px-3 pb-3">
          {secties.map((s, i) => (
            <div key={s.titel ?? `sectie-${i}`} className={i > 0 ? "mt-5" : undefined}>
              {s.titel && (
                <p className="px-3 pb-1.5 font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground/60">
                  {s.titel}
                </p>
              )}
              <ul className="flex flex-col gap-0.5">
                {s.groepen.map((g) => (
                  <ZijbalkGroep key={g.label} g={g} actief={actief} />
                ))}
              </ul>
            </div>
          ))}
          <div className="mt-auto border-t border-line pt-3 dark:border-white/15">
            <ul className="flex flex-col gap-0.5">
              {onder.map((g) => (
                <ZijbalkGroep key={g.label} g={g} actief={actief} />
              ))}
              <li>
                <form action="/auth/uitloggen" method="post">
                  <button className="flex w-full items-center gap-3 rounded-full px-3 py-2.5 text-left text-[15px] text-foreground/80 hover:bg-black/5 hover:text-foreground dark:hover:bg-white/5">
                    <Icoon naam="uit" />
                    Uitloggen
                  </button>
                </form>
              </li>
            </ul>
          </div>
        </nav>
      </aside>

      <header className="flex flex-col gap-3 border-b border-line pb-4 dark:border-white/15">
        <UitlegBel />
        <PwaRegistratie />
        <PreviewWaarschuwing />
        <Sneltoetsen />
        {/* Telefoon en tablet: compacte balk met uitklapmenu. */}
        <UitklapMenu className="group lg:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="font-serif text-xl tracking-[-0.045em]">Beheer</span>
              {huidigeLink && (
                <span className="truncate text-sm text-foreground/70">
                  {huidigeGroep && huidigeGroep.label !== huidigeLink.label ? `${huidigeGroep.label} · ` : ""}
                  {huidigeLink.label}
                </span>
              )}
            </span>
            <span className="inline-flex min-h-10 shrink-0 items-center rounded-full border border-black/15 px-4 py-2 text-sm dark:border-white/20">
              <span className="group-open:hidden">
                Menu <span aria-hidden="true">☰</span>
              </span>
              <span className="hidden group-open:inline">
                Sluiten <span aria-hidden="true">✕</span>
              </span>
            </span>
          </summary>
          <nav aria-label="Beheer" className="mt-3 flex flex-col gap-3 text-sm">
            {metZoeken && <ZoekVeld />}
            {groepen.map((g) =>
              g.links.length === 1 ? (
                <Link
                  key={g.label}
                  href={g.links[0].href}
                  aria-current={actief === g.links[0].href ? "page" : undefined}
                  data-uitleg={linkUitleg(g.links[0].href)}
                  className={`${pil(actief === g.links[0].href)} w-fit gap-2`}
                >
                  <Icoon naam={g.icoon} />
                  {g.label}
                </Link>
              ) : (
                <div key={g.label} className="flex flex-col gap-1">
                  <span className="flex items-center gap-2 px-3 text-xs uppercase tracking-wide text-foreground/60">
                    <Icoon naam={g.icoon} />
                    {g.label}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {g.links.map((l) => (
                      <Link
                        key={l.href}
                        href={l.href}
                        aria-current={actief === l.href ? "page" : undefined}
                        data-uitleg={linkUitleg(l.href)}
                        className={pil(actief === l.href)}
                      >
                        {l.label}
                        {l.href === "/admin/berichten" && <BerichtenTeller />}
                      </Link>
                    ))}
                  </div>
                </div>
              ),
            )}
            <Uitloggen className="border-t border-line pt-2 dark:border-white/15" />
          </nav>
        </UitklapMenu>
        {metUitleg && <div className="lg:hidden"><PaginaUitleg /></div>}

        {/* Groot scherm: waar je bent en het zoekvak (de menu-items staan in de zijbalk). */}
        <div className="hidden items-center justify-between gap-4 lg:flex">
          <div className="flex min-w-0 items-center gap-3">
          <p className="text-sm text-foreground/70">
            {huidigeGroep ? (
              <>
                <span>{huidigeGroep.label}</span>
                {huidigeLink && huidigeLink.label !== huidigeGroep.label && (
                  <>
                    <span aria-hidden="true"> › </span>
                    <span className="font-medium text-foreground">{huidigeLink.label}</span>
                  </>
                )}
              </>
            ) : (
              "Beheer"
            )}
          </p>
          {metUitleg && <PaginaUitleg />}
          </div>
          {metZoeken && <ZoekVeld className="w-full max-w-sm" />}
        </div>
      </header>
    </>
  );
}

export { Melding } from "./Melding";
