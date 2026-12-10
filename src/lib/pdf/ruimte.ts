// Hoeveel tekst past er op een pagina van de hand-out? Pure schatting (zonder react-pdf), ook in de
// browser gebruikt: de editor toont per tekstvak "nog ~40 tekens ruimte" of "te lang".
//
// De PDF heeft geen vaste vakken met een maximum: tekst loopt door naar een volgende pagina als een
// pagina vol is. Maar elke pagina van de paginaproef is bedoeld als één pagina. Daarom schatten we per
// pagina hoe hoog alles samen wordt (titel, teksten, tipvakken, foto's) en hoeveel ruimte er dan nog
// over is. De maten volgen src/lib/pdf/document.tsx (dat zijn eigen hoogteschatting hier vandaan haalt).

import { blokken, inlineDelen, zonderOpmaak, type Blok } from "./opmaak";

export const A4 = { breedte: 595.28, hoogte: 841.89 };
export const LINKS = 56;
export const RECHTS = 56;
/** Breedte van de inhoud. */
export const BREEDTE = A4.breedte - LINKS - RECHTS;
/** Ruimte tussen twee kolommen of vakken naast elkaar. */
export const TUSSEN = 18;
/** Halve breedte (twee vakken naast elkaar). */
export const HALF = (BREEDTE - TUSSEN) / 2;
/** Linkerkolom op de figuurpagina (illustratie en kenmerken). */
export const FIGUURKOLOM = 150;
/** Rechterkolom op de figuurpagina. */
export const FIGUUR_RECHTS = BREEDTE - FIGUURKOLOM - TUSSEN;
/** Hoogte van de tekstruimte op een pagina (A4 min de marges boven en onder). */
export const PAGINA_INHOUD = A4.hoogte - 56 - 72;
/** 10 pt × regelafstand 1,2. */
export const REGEL = 12;
/** Gemiddelde tekenbreedte (Arial 10 pt), aan de ruime kant. */
export const TEKEN = 5.1;

/** Links uit een beheerbare tekst als leesbare tekst: "[tekst](https://x.nl)" → "tekst (x.nl)". */
export function linksAlsTekst(tekst: string): string {
  return tekst.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t: string, url: string) => {
    const kaal = url.replace(/^(mailto:|tel:|https?:\/\/)/i, "").replace(/\/$/, "");
    return kaal && kaal !== t.trim() ? `${t} (${kaal})` : t;
  });
}

/** Een alinea die helemaal cursief is ("*Draag kousen …*"): een tip, links in roze. */
export function isTip(b: Blok): boolean {
  if (b.type !== "para") return false;
  const delen = inlineDelen(b.tekst);
  return delen.length === 1 && delen[0].cursief;
}

/** Splitst een tekst in gewone blokken en tips (alinea's die helemaal cursief zijn). */
export function tekstEnTips(tekst: string): { tekst: Blok[]; tips: Blok[] } {
  const alles = blokken(linksAlsTekst(tekst));
  return { tekst: alles.filter((b) => !isTip(b)), tips: alles.filter(isTip) };
}

/** Geschatte hoogte van tekstblokken in een vak van `breedte` punten breed. */
export function blokkenHoogte(items: Blok[], breedte: number): number {
  return items.reduce((h, b) => {
    const ruimte = b.type === "bullet" ? breedte - 18 : breedte;
    const regels = zonderOpmaak(b.tekst)
      .split("\n")
      .reduce((n, r) => n + Math.max(1, Math.ceil((r.length * TEKEN) / ruimte)), 0);
    return h + regels * REGEL + (b.type === "bullet" ? 1 : 6);
  }, 0);
}

// ---------------------------------------------------------------------------
// Hoogte per vak
// ---------------------------------------------------------------------------

/** Wat we van een veld moeten weten om zijn hoogte te schatten. */
export interface VeldInhoud {
  kop: string;
  tekst: string;
  /** Aantal gekoppelde beelden. */
  beelden: number;
}

/** Paginatitel (één regel van 18 pt), streep en marge, plus eventueel de subtitel (11 pt cursief). */
export function titelHoogte(sub?: string): number {
  let h = 21.6 + 9 + 18;
  const s = sub?.trim() ?? "";
  if (s) h += 8 + Math.ceil((s.length * 5.6) / BREEDTE) * 13.2;
  return h;
}

/** Tipvak (Tip, Doen, Liever vermijden): kader, titel en de blokken. */
export function tipVakHoogte(items: Blok[], breedte: number): number {
  return 9 * 2 + 2 + REGEL + 4 + blokkenHoogte(items, breedte - 26) + 6 + 12;
}

/** Tekstvak: kop (optioneel), tekst, tips in een tipvak en eventuele beelden eronder. */
export function tekstVakHoogte(v: VeldInhoud, breedte: number, kop: boolean, metBeelden = true): number {
  const { tekst, tips } = tekstEnTips(v.tekst);
  let h = 14; // marge onder het vak
  if (kop && v.kop.trim()) h += REGEL + 3;
  h += blokkenHoogte(tekst, breedte);
  if (tips.length) h += tipVakHoogte(tips, breedte);
  if (metBeelden && v.beelden > 0) h += 10 + 6 + 180;
  return h;
}

// ---------------------------------------------------------------------------
// Pagina's
// ---------------------------------------------------------------------------

/** Per veld een extra hoogte (in punten) bovenop de huidige tekst: om te zoeken hoeveel er nog bij kan. */
type Extra = Readonly<Record<string, number>>;
type Inhoud = Readonly<Record<string, VeldInhoud | undefined>>;

const heeftTekst = (v: VeldInhoud | undefined): v is VeldInhoud => Boolean(v && v.tekst.trim());
const heeftIets = (v: VeldInhoud | undefined): v is VeldInhoud => Boolean(v && (v.tekst.trim() || v.beelden > 0));

interface PaginaModel {
  sleutel: string;
  titel: string;
  /** De tekstvelden op deze pagina, met de breedte waarin ze staan. */
  velden: Record<string, (i: Inhoud) => number>;
  /** Geschatte hoogte van alles op de pagina. */
  hoogte: (i: Inhoud, extra: Extra) => number;
}

/** Hoogte van een tekstvak (0 als het leeg is en er niets bij komt). */
function vak(i: Inhoud, extra: Extra, veld: string, breedte: number, kop: boolean, metBeelden = true): number {
  const v = i[veld];
  const e = extra[veld] ?? 0;
  if (!heeftIets(v)) return e > 0 ? e + 14 + (kop ? REGEL + 3 : 0) : 0;
  return tekstVakHoogte(v, breedte, kop, metBeelden) + e;
}

/** Hoogte van een tipvak (0 als het leeg is en er niets bij komt). */
function tip(i: Inhoud, extra: Extra, veld: string, breedte: number): number {
  const v = i[veld];
  const e = extra[veld] ?? 0;
  if (!heeftTekst(v)) return e > 0 ? tipVakHoogte([], breedte) + e : 0;
  return tipVakHoogte(blokken(linksAlsTekst(v.tekst)), breedte) + e;
}

/** Twee vakken naast elkaar (elk een halve breedte); staat er maar één, dan over de hele breedte. */
function naast(i: Inhoud, extra: Extra, a: string, b: string, soort: "tekst" | "tip"): number {
  const gevuld = (k: string) => heeftIets(i[k]) || (extra[k] ?? 0) > 0;
  const beide = gevuld(a) && gevuld(b);
  const breedte = beide ? HALF : BREEDTE;
  const h = (k: string) => (soort === "tip" ? tip(i, extra, k, breedte) : vak(i, extra, k, breedte, true));
  return Math.max(h(a), h(b));
}

/** Breedte van een van twee vakken naast elkaar: half als het andere vak ook iets heeft. */
const naastBreedte = (ander: string) => (i: Inhoud) => (heeftIets(i[ander]) ? HALF : BREEDTE);
const vast = (breedte: number) => () => breedte;

/** Hoogte van een fotovak boven of onder de tekst (zonder beelden: niets). */
const fotoHoogte = (v: VeldInhoud | undefined, hoogte: number) =>
  v && v.beelden > 0 ? 10 + 6 + hoogte + (v.tekst.trim() ? 15 : 0) : 0;

const FIGUUR_KOPPEN = ["kledingplan", "schouders", "bovenlichaam", "taille", "onderlichaam"] as const;
const KLEUREN = ["kleuren", "sjaals", "sieraden", "riemen"] as const;
const JURKEN = ["jurken", "jurken_model1", "jurken_model2", "jurken_model3"] as const;

/** Model van de pagina's met tekst, zoals AdviesPdf ze opbouwt. */
const PAGINAS: PaginaModel[] = [
  {
    sleutel: "figuur",
    titel: "Het figuur",
    velden: {
      kenmerken: vast(FIGUURKOLOM),
      silhouet: vast(FIGUUR_RECHTS),
      ...Object.fromEntries(FIGUUR_KOPPEN.map((k) => [k, vast(FIGUUR_RECHTS)])),
    },
    hoogte: (i, e) => {
      const links = ((i.silhouet?.beelden ?? 0) > 0 ? 225 + 14 : 0) + vak(i, e, "kenmerken", FIGUURKOLOM, true);
      // Aanhef ("Beste Sanne,") boven de introductie.
      const rechts =
        REGEL + 8 +
        vak(i, e, "silhouet", FIGUUR_RECHTS, false, false) +
        FIGUUR_KOPPEN.reduce((n, k) => n + vak(i, e, k, FIGUUR_RECHTS, true), 0);
      return titelHoogte(i.figuur_subtitel?.tekst) + Math.max(links, rechts);
    },
  },
  {
    sleutel: "kleuren",
    titel: "Kleuren en accessoires",
    velden: Object.fromEntries(KLEUREN.map((k) => [k, vast(BREEDTE)])),
    hoogte: (i, e) => titelHoogte() + KLEUREN.reduce((n, k) => n + vak(i, e, k, BREEDTE, true), 0),
  },
  {
    sleutel: "schoenenTassen",
    titel: "Schoenen en tassen",
    velden: { schoenen: naastBreedte("tassen"), tassen: naastBreedte("schoenen") },
    hoogte: (i, e) =>
      titelHoogte() + fotoHoogte(i.schoenen_tassen_beeld, 210) + naast(i, e, "schoenen", "tassen", "tekst"),
  },
  {
    sleutel: "broeken",
    titel: "Broeken",
    velden: { broeken: vast(BREEDTE) },
    // De foto's worden lager als de tekst lang is (tot 110 punten), zodat ze op de pagina blijven.
    hoogte: (i, e) =>
      titelHoogte(i.broeken_subtitel?.tekst) +
      vak(i, e, "broeken", BREEDTE, false) +
      Math.max(fotoHoogte(i.broeken_beeld1, 110), fotoHoogte(i.broeken_beeld2, 110)),
  },
  {
    sleutel: "rokken",
    titel: "Rokken",
    velden: {
      rokken: vast(BREEDTE),
      rokken_doen: naastBreedte("rokken_vermijden"),
      rokken_vermijden: naastBreedte("rokken_doen"),
    },
    hoogte: (i, e) =>
      titelHoogte(i.rokken_subtitel?.tekst) +
      vak(i, e, "rokken", BREEDTE, false) +
      naast(i, e, "rokken_doen", "rokken_vermijden", "tip"),
  },
  {
    sleutel: "tops",
    titel: "Tops",
    velden: { tops: vast(BREEDTE), tops_tip: vast(BREEDTE) },
    hoogte: (i, e) =>
      titelHoogte(i.tops_subtitel?.tekst) + vak(i, e, "tops", BREEDTE, false) + tip(i, e, "tops_tip", BREEDTE),
  },
  {
    sleutel: "jasjes",
    titel: "Jasjes en mantels",
    velden: { jasjes: vast(BREEDTE), jasjes_tip: vast(BREEDTE) },
    hoogte: (i, e) =>
      titelHoogte(i.jasjes_subtitel?.tekst) + vak(i, e, "jasjes", BREEDTE, false) + tip(i, e, "jasjes_tip", BREEDTE),
  },
  {
    sleutel: "jurken",
    titel: "Jurken",
    velden: Object.fromEntries(JURKEN.map((k) => [k, vast(BREEDTE)])),
    hoogte: (i, e) => titelHoogte(i.jurken_subtitel?.tekst) + JURKEN.reduce((n, k) => n + vak(i, e, k, BREEDTE, false), 0),
  },
];

/** Uitkomst van de schatting voor één tekstveld. */
export interface Ruimte {
  /** Sleutel van de pagina (zie PDF_PAGINAS in plekken.ts). */
  pagina: string;
  paginaTitel: string;
  /** past = ruim genoeg; krap = nog maar een paar regels; te_lang = loopt door naar een volgende pagina. */
  status: "past" | "krap" | "te_lang";
  /** Geschat aantal tekens dat er in dit vak nog bij kan (0 bij te lang). */
  tekensOver: number;
  /** Geschat aantal pagina's dat deze pagina van de paginaproef inneemt (1 als alles past). */
  paginas: number;
}

/** Onder dit aantal regels nog vrij heet het "krap". */
const KRAP_REGELS = 3;

/**
 * Schat hoeveel ruimte er op de pagina nog is voor de tekst van `veld`, met `inhoud` als de huidige
 * inhoud van alle velden (de tekst van dit veld zoals hij nu in het tekstvak staat). Null voor velden
 * die niet op een tekstpagina staan (voorpagina, subtitels, fotovakken).
 */
export function ruimteVoorVeld(veld: string, inhoud: Inhoud): Ruimte | null {
  const pagina = PAGINAS.find((p) => veld in p.velden);
  if (!pagina) return null;
  const nu = pagina.hoogte(inhoud, {});
  const basis = { pagina: pagina.sleutel, paginaTitel: pagina.titel };
  if (nu > PAGINA_INHOUD) {
    return { ...basis, status: "te_lang", tekensOver: 0, paginas: 1 + Math.ceil((nu - PAGINA_INHOUD) / PAGINA_INHOUD) };
  }
  // Hoeveel hoogte kan er bij dit veld nog bij? Zoeken, omdat vakken naast elkaar elkaars ruimte delen.
  let laag = 0;
  let hoog = PAGINA_INHOUD;
  for (let n = 0; n < 24 && hoog - laag > 0.5; n++) {
    const midden = (laag + hoog) / 2;
    if (pagina.hoogte(inhoud, { [veld]: midden }) <= PAGINA_INHOUD) laag = midden;
    else hoog = midden;
  }
  const regels = Math.floor(laag / REGEL);
  const perRegel = Math.floor(pagina.velden[veld](inhoud) / TEKEN);
  return {
    ...basis,
    status: regels < KRAP_REGELS ? "krap" : "past",
    tekensOver: regels * perRegel,
    paginas: 1,
  };
}

/** Rondt een aantal tekens af voor de editor ("~40", "~350", "~1200"). */
export function ongeveer(tekens: number): number {
  if (tekens < 100) return Math.floor(tekens / 10) * 10;
  if (tekens < 1000) return Math.floor(tekens / 50) * 50;
  return Math.floor(tekens / 100) * 100;
}

/** Korte zin voor onder het tekstvak, in eenvoudige taal. */
export function ruimteTekst(r: Ruimte): string {
  if (r.status === "te_lang") {
    return (
      `Te lang: de pagina '${r.paginaTitel}' loopt door naar een volgende pagina ` +
      `(wordt ongeveer ${r.paginas} pagina's).`
    );
  }
  const n = ongeveer(r.tekensOver);
  if (n === 0) return `Past nog net op de pagina '${r.paginaTitel}'. Er kan bijna niets meer bij.`;
  return `Past op de pagina '${r.paginaTitel}': nog ~${n} tekens ruimte.`;
}
