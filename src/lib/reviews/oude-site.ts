// Reviews van de oude website (lidathiry.nl/reviews/) uitlezen. Puur, zodat het
// op een opgeslagen voorbeeld te testen is. We nemen alleen over wat er staat:
// de tekst en de (voor)naam waarmee de klant ondertekende. Sterren, datum en
// foto stonden er niet bij, dus die blijven leeg.

import { createHash } from "node:crypto";
import { classificeerOnderwerpen, REVIEW_MAX, type ReviewOnderwerp } from "./regels";

export interface OudeReview {
  naam: string;
  tekst: string;
  onderwerpen: ReviewOnderwerp[];
}

const ENTITEITEN: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”",
};

function decodeer(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return ENTITEITEN[e.toLowerCase()] ?? m;
  });
}

/** Opmaaktags (cursief, vet, span) verdwijnen zonder spatie: "nu</em> e<em>cht" → "nu echt". */
const INLINE = /^(?:em|i|strong|b|span|u|a|font|small|mark)$/i;

/**
 * Knipt de reviewspagina in losse stukken: elk lijstitem (<li>), elke losse
 * alinea buiten een lijst, en een <hr> als scheiding.
 */
function stukken(html: string): string[] {
  const uit: string[] = [];
  let huidig = "";
  let liDiepte = 0;
  const spoel = () => {
    const t = decodeer(huidig).replace(/\s+/g, " ").trim();
    if (t) uit.push(t);
    huidig = "";
  };
  for (const m of html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "").matchAll(/<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>|[^<]+|</g)) {
    const [geheel, sluit, naam] = m;
    if (geheel.startsWith("<!--")) continue;
    if (!naam) {
      huidig += geheel;
      continue;
    }
    const n = naam.toLowerCase();
    if (INLINE.test(n)) continue;
    if (n === "li") {
      spoel();
      liDiepte = Math.max(0, liDiepte + (sluit ? -1 : 1));
    } else if (n === "hr") spoel();
    else if (n === "p" && liDiepte === 0) spoel();
    else huidig += " ";
  }
  spoel();
  return uit;
}

const AANHEF = /^(?:hallo|hoi|hi|beste|lieve|dag)\s+lida\s*[,!]?\s*/i;
const GROET = "(?:met vriendelijke groet|vriendelijke groet|met hartelijke groet|hartelijke groet|hartelijke groeten|groetjes|groeten|groet van|groet|veel liefs|liefs|bedankt daarvoor)";
const NAAM = "(\\p{Lu}[\\p{Ll}'’-]+(?:\\s\\p{Lu}[\\p{Ll}'’-]+)?)";
const ONDERTEKENING = [
  new RegExp(`\\s*${GROET}\\s*,?\\s*${NAAM}\\s*[.!]?$`, "iu"),
  new RegExp(`\\s*[–—-]\\s*${NAAM}\\s*[.!]?$`, "u"),
];

/** Naam en tekst uit één stuk, of null als er geen ondertekening is (dan is het geen review). */
export function leesReview(stuk: string): { naam: string; tekst: string } | null {
  for (const patroon of ONDERTEKENING) {
    const m = patroon.exec(stuk);
    if (!m) continue;
    const naam = m[1].trim();
    const tekst = stuk.slice(0, m.index).replace(AANHEF, "").trim();
    if (tekst.length < 40 || /^lida$/i.test(naam)) return null;
    return { naam, tekst };
  }
  return null;
}

/**
 * Alle reviews op de reviewspagina van de oude site. Elk stuk moet eindigen met
 * een ondertekening ("Groet, Karin", "– Bregje"); stukken zonder naam slaan we
 * over. Dubbele (zelfde naam en tekst) komen er één keer in.
 */
export function parseerOudeReviews(html: string): OudeReview[] {
  const gezien = new Set<string>();
  const uit: OudeReview[] = [];
  for (const stuk of stukken(html)) {
    const r = leesReview(stuk);
    if (!r) continue;
    const sleutel = `${r.naam.toLowerCase()}|${reviewTekstHash(r.tekst)}`;
    if (gezien.has(sleutel)) continue;
    gezien.add(sleutel);
    uit.push({ ...r, onderwerpen: classificeerOnderwerpen(r.tekst) });
  }
  return uit;
}

/**
 * Reviews op de homepage van de oude site: alleen als daar een echt blok met
 * reviews staat (een kop "Reviews", "Reacties", "Ervaringen" of "Wat klanten
 * zeggen" in de pagina-inhoud). De homepage toont verder blogberichten; een
 * lezersvraag met "Groet, …" is geen review en wordt dus niet meegenomen.
 */
export function parseerHomepageReviews(html: string): OudeReview[] {
  const kop = /<(h[1-6]|p|strong)\b[^>]*>\s*(?:<[^>]+>\s*)*(reviews|reacties|ervaringen|wat klanten zeggen)\s*:?\s*(?:<\/[^>]+>\s*)*<\/\1>/i.exec(html);
  if (!kop) return [];
  // Alleen het stuk na de kop, tot het einde van die sectie of het eerstvolgende artikel.
  const na = html.slice(kop.index + kop[0].length);
  const eind = na.search(/<\/section>|<article\b|<footer\b/i);
  return parseerOudeReviews(eind >= 0 ? na.slice(0, eind) : na);
}

/** De kop boven de klantreacties onderaan een dienstpagina ("REACTIES:", "Reacties van klanten:"). */
const REACTIES_KOP = /<(p|h[1-6]|strong|b)\b[^>]*>\s*(?:<[^>]+>\s*)*(?:reacties(?: van klanten)?|reviews|ervaringen|wat klanten zeggen)\s*:?\s*(?:<\/[^>]+>\s*)*<\/\1>/i;

/**
 * Klantreacties onderaan een dienstpagina van de oude site (Kleuradvies op
 * afstand, Stijladvies op afstand). Daar staat één reactie soms verdeeld over
 * meerdere alinea's; reacties zijn gescheiden door een lijn (<hr>) of staan in
 * een eigen lijstitem. Alleen ondertekende reacties tellen. Wat na de reacties
 * komt (de inschrijfbanner van de nieuwsbrief) valt weg.
 */
export function parseerPaginaReacties(html: string): OudeReview[] {
  const kop = REACTIES_KOP.exec(html);
  if (!kop) return [];
  let na = html.slice(kop.index + kop[0].length);
  const eind = na.search(/<a\b[^>]*list-manage|<\/section>|<footer\b/i);
  if (eind >= 0) na = na.slice(0, eind);
  const gezien = new Set<string>();
  const uit: OudeReview[] = [];
  for (const deel of na.split(/<hr\b[^>]*>|<\/?li\b[^>]*>/i)) {
    // Binnen één reactie zijn alinea's gewoon zinnen achter elkaar.
    const stuk = stukken(deel.replace(/<\/?(p|div)\b[^>]*>/gi, " ")).join(" ");
    const r = leesReview(stuk);
    if (!r) continue;
    const sleutel = `${r.naam.toLowerCase()}|${reviewTekstHash(r.tekst)}`;
    if (gezien.has(sleutel)) continue;
    gezien.add(sleutel);
    uit.push({ ...r, onderwerpen: classificeerOnderwerpen(r.tekst) });
  }
  return uit;
}

/** Hash van de tekst (zonder verschil in witruimte en hoofdletters) om dubbele reviews te herkennen. */
export function reviewTekstHash(tekst: string): string {
  return createHash("sha256").update(tekst.replace(/\s+/g, " ").trim().toLowerCase()).digest("hex");
}

/** Of de tekst langer is dan in het beheer bewerkt kan worden (de review wordt wel volledig bewaard). */
export function isTeLangVoorBeheer(tekst: string): boolean {
  return Array.from(tekst).length > REVIEW_MAX.tekst;
}
