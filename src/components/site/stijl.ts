// Gedeelde klassen van de publieke site, naar het ontwerp van december 2026 (src/app/homepage.css).
// Breekpunten: basis = telefoon (≤ 640 px), tablet: = vanaf 641 px, desktop: = vanaf 981 px.

/** .wrap uit het ontwerp: max. 1230 px; 18 px marge op de telefoon, 28 px tot 980 px en 48 px daarboven. */
export const CONTAINER =
  "mx-auto w-[calc(100%-36px)] min-[731px]:w-[calc(100%-56px)] min-[981px]:w-[min(var(--container),calc(100%-96px))]";

/** .section: 68 px boven/onder op de telefoon, 92 px daarboven. */
export const SECTIE = "py-[68px] tablet:py-[92px]";

/** Sectie met een anker: valt bij het springen niet onder de vaste kop. */
export const ANKER = "scroll-mt-24";

/** h1 (alleen de hero): 48 px op de telefoon, daarboven clamp(48px, 6.2vw, 83px). */
export const H1 =
  "mt-0 mb-[26px] font-serif text-[48px] leading-[0.98] font-normal tracking-[-0.055em] tablet:text-[clamp(48px,6.2vw,83px)]";

/** h2: 39 px op de telefoon, daarboven clamp(38px, 4.4vw, 58px). */
export const H2 =
  "mt-0 mb-5 font-serif text-[39px] leading-[1.04] font-normal tracking-[-0.055em] tablet:text-[clamp(38px,4.4vw,58px)]";

/** h3 (30 px, kaarten passen de grootte aan). */
export const H3 = "mt-0 font-serif leading-[1.04] font-normal tracking-[-0.045em]";

/** Het accentwoord in een kop: cursief, zoals "bij jouw figuur." in het ontwerp. */
export const ACCENT = "font-normal italic";

/** .eyebrow */
export const BOVENSCHRIFT = "mt-0 mb-4 text-[0.74rem] leading-[1.4] font-bold tracking-[0.11em] text-ink uppercase";

/** Kleine, vette link met pijl (kaarten): ruim genoeg om aan te tikken. */
export const KLEINE_LINK =
  "inline-flex min-h-11 items-center gap-1 text-[15px] font-bold underline-offset-4 hover:underline focus-visible:underline";

/**
 * Fotokader (herziening oktober 2026): rustige rechthoek met een kleine radius,
 * zonder rand. Zonder foto een effen warm-neutraal vlak (geen monogram, geen
 * patroon). De verhouding (staand 4:5 of 3:4) geeft de aanroeper mee, zodat er
 * niets verspringt.
 */
export const FOTOKADER = "rounded-[1rem] bg-sand-deep";

/** Lopende tekst op de publieke site: 17 px op de telefoon, 18 px daarboven, zachte inkt (≥ 8:1). */
export const TEKST = "text-[17px] leading-[1.6] text-ink-soft tablet:text-[1.08rem]";

/**
 * Typografisch citaat: Georgia, groot, in inkt, met een dunne roze lijn
 * ervoor. Geen kader.
 */
export const CITAAT =
  "m-0 border-l-2 border-coral pl-5 font-serif text-[26px] leading-[1.22] font-normal text-berry tablet:pl-6 tablet:text-[30px]";
