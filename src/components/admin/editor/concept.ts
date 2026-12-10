// Pure regels voor de reservekopie van niet-opgeslagen werk in de browser (zonder React), zodat ze te testen zijn.
// De hook zelf staat in useConceptBewaren.ts.

/** Een reservekopie zoals hij in localStorage staat. */
export interface Concept<T> {
  /** Moment van bewaren, in milliseconden sinds 1970. */
  tijd: number;
  waarden: T;
}

const VOORVOEGSEL = "concept-bewaren:";
const VERSIE = 1;

/** Oudere kopieën dan dit tellen niet meer mee (30 dagen). */
export const MAX_LEEFTIJD = 30 * 24 * 60 * 60 * 1000;

/** De sleutel in localStorage, bijv. `concept-bewaren:blog:123`. */
export const conceptSleutel = (soort: string, id: string) => `${VOORVOEGSEL}${soort}:${id}`;

/** Maakt de tekst die in localStorage gaat. */
export function schrijfConcept<T>(waarden: T, tijd: number): string {
  return JSON.stringify({ v: VERSIE, tijd, waarden });
}

/** Leest een bewaarde kopie; ongeldig, van een andere versie of te oud = null. */
export function leesConcept<T>(ruw: string | null, nu: number): Concept<T> | null {
  if (!ruw) return null;
  try {
    const d: unknown = JSON.parse(ruw);
    if (!d || typeof d !== "object") return null;
    const { v, tijd, waarden } = d as { v?: unknown; tijd?: unknown; waarden?: unknown };
    if (v !== VERSIE || typeof tijd !== "number" || !Number.isFinite(tijd)) return null;
    if (waarden === null || typeof waarden !== "object") return null;
    if (nu - tijd > MAX_LEEFTIJD) return null;
    return { tijd, waarden: waarden as T };
  } catch {
    return null;
  }
}

/** Zet een waarde om naar tekst met de sleutels op volgorde, zodat {a,b} en {b,a} gelijk zijn. */
function vast(w: unknown): string {
  if (Array.isArray(w)) return `[${w.map(vast).join(",")}]`;
  if (w && typeof w === "object") {
    const o = w as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${vast(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(w) ?? "null";
}

/** Of twee sets waarden inhoudelijk gelijk zijn (volgorde van sleutels maakt niet uit). */
export const zelfdeWaarden = (a: unknown, b: unknown) => vast(a) === vast(b);

/**
 * Of de melding "niet-opgeslagen versie gevonden" getoond moet worden: er is een kopie, die is nieuwer dan
 * de opgeslagen versie (als dat moment bekend is) en hij wijkt af van wat er nu is opgeslagen.
 */
export function moetConceptTonen<T>(concept: Concept<T> | null, opgeslagenOp: string | null, opgeslagen: T): boolean {
  if (!concept) return false;
  const opgeslagenTijd = opgeslagenOp ? Date.parse(opgeslagenOp) : NaN;
  if (Number.isFinite(opgeslagenTijd) && concept.tijd <= opgeslagenTijd) return false;
  return !zelfdeWaarden(concept.waarden, opgeslagen);
}

const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];

const dagNr = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);

/** Het moment in gewone taal: "vandaag om 14:05", "gisteren om 9:30" of "3 december om 16:00" (lokale tijd). */
export function conceptTijdTekst(tijd: number, nu: number): string {
  const d = new Date(tijd);
  const klok = `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  const verschil = dagNr(new Date(nu)) - dagNr(d);
  if (verschil === 0) return `vandaag om ${klok}`;
  if (verschil === 1) return `gisteren om ${klok}`;
  const jaar = d.getFullYear() === new Date(nu).getFullYear() ? "" : ` ${d.getFullYear()}`;
  return `${d.getDate()} ${MAANDEN[d.getMonth()]}${jaar} om ${klok}`;
}
