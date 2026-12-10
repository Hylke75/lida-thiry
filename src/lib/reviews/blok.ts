// Het blok "Reviews" voor beheerbare pagina's (puur: ook in de editor en in tests).
//
// Een blok is een regel {naam} in de tekst (zie paginas/regels.ts). Voor reviews:
//   {reviews}                         3 willekeurige reviews
//   {reviews_2}                       2 willekeurige reviews
//   {reviews_3_nieuwste}              de 3 nieuwste
//   {reviews_3_willekeurig_kleur}     3 willekeurige, bij voorkeur over kleur
//   {reviews_keuze_1a2b3c4d_5e6f7a8b} precies deze reviews (begin van hun id)
//   {reviews_alle}                    alle goedgekeurde reviews, nieuwste eerst (reviewspagina)
//   {reviews_alle_stijl}              idem, die over het onderwerp eerst
// Met een onderwerp gaan reviews over dat onderwerp voor; zijn het er te weinig,
// dan vullen we aan met andere goedgekeurde reviews.

import { classificeerOnderwerpen, isReviewOnderwerp, REVIEW_ONDERWERP_LABEL, type ReviewOnderwerp } from "./regels";

export const REVIEWS_KEUZES = ["willekeurig", "nieuwste", "gekozen"] as const;
export type ReviewsKeuze = (typeof REVIEWS_KEUZES)[number];

export const REVIEWS_KEUZE_LABEL: Readonly<Record<ReviewsKeuze, string>> = {
  willekeurig: "Willekeurig",
  nieuwste: "Nieuwste",
  gekozen: "Zelf kiezen",
};

export const REVIEWS_BLOK_MAX = 6;
/** Bovengrens voor {reviews_alle}: ruim genoeg voor een reviewspagina, maar begrensd. */
export const REVIEWS_ALLE_MAX = 200;
const STANDAARD_AANTAL = 3;

export interface ReviewsBlok {
  aantal: number;
  keuze: ReviewsKeuze;
  onderwerp: ReviewOnderwerp | null;
  /** Bij "gekozen": de eerste 8 tekens van de id's (zonder streepjes), in volgorde. */
  ids: string[];
}

/** De korte sleutel van een review in een blok: de eerste 8 tekens van de id. */
export function reviewSleutel(id: string): string {
  return id.replace(/-/g, "").toLowerCase().slice(0, 8);
}

/** Leest een bloknaam als reviewsblok; null als het geen (geldig) reviewsblok is. */
export function parseerReviewsBlok(naam: string): ReviewsBlok | null {
  if (naam === "reviews") return { aantal: STANDAARD_AANTAL, keuze: "willekeurig", onderwerp: null, ids: [] };
  const alle = /^reviews_alle(?:_([a-z]+))?$/.exec(naam);
  if (alle) {
    if (alle[1] !== undefined && !isReviewOnderwerp(alle[1])) return null;
    return { aantal: REVIEWS_ALLE_MAX, keuze: "nieuwste", onderwerp: (alle[1] as ReviewOnderwerp | undefined) ?? null, ids: [] };
  }
  const gekozen = /^reviews_keuze((?:_[0-9a-f]{8}){1,6})$/.exec(naam);
  if (gekozen) {
    const ids = [...new Set(gekozen[1].split("_").filter(Boolean))];
    return { aantal: ids.length, keuze: "gekozen", onderwerp: null, ids };
  }
  const m = /^reviews_([1-6])(?:_(willekeurig|nieuwste))?(?:_([a-z]+))?$/.exec(naam);
  if (!m) return null;
  if (m[3] !== undefined && !isReviewOnderwerp(m[3])) return null;
  return {
    aantal: Number(m[1]),
    keuze: (m[2] as ReviewsKeuze | undefined) ?? "willekeurig",
    onderwerp: (m[3] as ReviewOnderwerp | undefined) ?? null,
    ids: [],
  };
}

/** De bloknaam bij een instelling (het omgekeerde van parseerReviewsBlok). */
export function reviewsBlokNaam(b: { aantal: number; keuze: ReviewsKeuze; onderwerp?: ReviewOnderwerp | null; ids?: readonly string[] }): string {
  if (b.keuze === "gekozen") {
    const ids = [...new Set((b.ids ?? []).map(reviewSleutel).filter((s) => /^[0-9a-f]{8}$/.test(s)))].slice(0, REVIEWS_BLOK_MAX);
    if (ids.length) return `reviews_keuze_${ids.join("_")}`;
  }
  if (b.aantal >= REVIEWS_ALLE_MAX) {
    return `reviews_alle${b.onderwerp && isReviewOnderwerp(b.onderwerp) ? `_${b.onderwerp}` : ""}`;
  }
  const aantal = Math.min(REVIEWS_BLOK_MAX, Math.max(1, Math.round(b.aantal) || STANDAARD_AANTAL));
  const keuze = b.keuze === "nieuwste" ? "nieuwste" : "willekeurig";
  const onderwerp = b.onderwerp && isReviewOnderwerp(b.onderwerp) ? `_${b.onderwerp}` : "";
  return `reviews_${aantal}_${keuze}${onderwerp}`;
}

/** Leesbare omschrijving voor het voorbeeld in de editor. */
export function reviewsBlokLabel(b: ReviewsBlok): string {
  if (b.keuze === "gekozen") return `Reviews: ${b.ids.length === 1 ? "1 gekozen review" : `${b.ids.length} gekozen reviews`}`;
  if (b.aantal >= REVIEWS_ALLE_MAX) return `Reviews: alle reviews, nieuwste eerst${b.onderwerp ? ` (die over ${REVIEW_ONDERWERP_LABEL[b.onderwerp]} eerst)` : ""}`;
  const wat = `${b.aantal === 1 ? "1 review" : `${b.aantal} reviews`}, ${b.keuze === "nieuwste" ? "de nieuwste" : "willekeurig gekozen"}`;
  return `Reviews: ${wat}${b.onderwerp ? ` (bij voorkeur over ${REVIEW_ONDERWERP_LABEL[b.onderwerp]})` : ""}`;
}

export interface BlokReview {
  id: string;
  tekst: string;
  datum: string | null;
  /** Opgeslagen onderwerpen; leeg = bepalen uit de tekst. */
  onderwerpen?: readonly string[] | null;
}

/** De onderwerpen van een review: opgeslagen, anders op trefwoorden uit de tekst. */
export function onderwerpenVan(r: Pick<BlokReview, "tekst" | "onderwerpen">): ReviewOnderwerp[] {
  const opgeslagen = (r.onderwerpen ?? []).filter(isReviewOnderwerp);
  return opgeslagen.length ? opgeslagen : classificeerOnderwerpen(r.tekst);
}

/** Getal uit een tekst (FNV-1a), als zaad voor de willekeurige keuze. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Schudt een lijst voorspelbaar (zelfde zaad = zelfde volgorde). */
function schud<T>(lijst: readonly T[], zaad: string): T[] {
  let s = hash(zaad) || 1;
  const volgende = () => {
    // mulberry32
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const uit = [...lijst];
  for (let i = uit.length - 1; i > 0; i--) {
    const j = Math.floor(volgende() * (i + 1));
    [uit[i], uit[j]] = [uit[j], uit[i]];
  }
  return uit;
}

const opDatum = (a: BlokReview, b: BlokReview) => (b.datum ?? "").localeCompare(a.datum ?? "");

/**
 * Kiest de reviews voor een blok uit alle publieke reviews. `zaad` maakt
 * "willekeurig" per pagina anders maar wel stabiel (bijv. slug + datum).
 */
export function kiesReviews<T extends BlokReview>(alle: readonly T[], b: ReviewsBlok, zaad: string): T[] {
  if (b.keuze === "gekozen") {
    return b.ids.map((s) => alle.find((r) => reviewSleutel(r.id) === s)).filter((r): r is T => Boolean(r));
  }
  const orden = (lijst: readonly T[], deel: string) => (b.keuze === "nieuwste" ? [...lijst].sort(opDatum) : schud(lijst, `${zaad}:${deel}`));
  if (!b.onderwerp) return orden(alle, "alle").slice(0, b.aantal);
  const onderwerp = b.onderwerp;
  const passend = alle.filter((r) => onderwerpenVan(r).includes(onderwerp));
  const overig = alle.filter((r) => !passend.includes(r));
  return [...orden(passend, "passend"), ...orden(overig, "overig")].slice(0, b.aantal);
}

/** Een review om zelf te kiezen in het reviewsblok (editor): id, naam en het begin van de tekst. */
export interface ReviewKeuze {
  id: string;
  naam: string;
  begin: string;
}
