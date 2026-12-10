// Pure hulpfuncties voor de beheerpagina's van de beeldbank: filteren,
// pagineren, groeperen en het controleren van de invoer. Geen server- of
// browserafhankelijkheden, zodat ze los te testen zijn.

import {
  ADVIEZEN,
  NAAM_PATROON,
  ONDERDELEN,
  isTeKlein,
} from "./beeldbank-regels";
import { CODE_PATROON } from "./lichaamstype-regels";

const PER_PAGINA = 48;

export const STATUSSEN = ["origineel", "vervangen", "goedgekeurd"] as const;
export type BeeldStatus = (typeof STATUSSEN)[number];

export const STATUS_LABELS: Record<BeeldStatus, string> = {
  origineel: "Origineel",
  vervangen: "Vervangen",
  goedgekeurd: "Goedgekeurd",
};

export interface Filters {
  zoek: string;
  onderdeel: string;
  status: string;
  teKlein: boolean;
  ongebruikt: boolean;
  /** Alleen beelden die in dit adviestype staan (typesleutel, bijv. "6O"). */
  type: string;
  pagina: number;
}

type Param = string | string[] | undefined;

function eerste(p: Param): string {
  return (Array.isArray(p) ? p[0] : p) ?? "";
}

/** Leest de filters uit de zoekparameters van de lijstpagina. */
export function leesFilters(sp: Record<string, Param>): Filters {
  const status = eerste(sp.status);
  const pagina = Number.parseInt(eerste(sp.pagina), 10);
  return {
    zoek: eerste(sp.zoek).trim().slice(0, 100),
    onderdeel: eerste(sp.onderdeel).trim(),
    status: (STATUSSEN as readonly string[]).includes(status) ? status : "",
    teKlein: eerste(sp.teklein) === "1",
    ongebruikt: eerste(sp.ongebruikt) === "1",
    type: /^[0-9A-Za-z-]{1,12}$/.test(eerste(sp.type).trim()) ? eerste(sp.type).trim() : "",
    pagina: Number.isFinite(pagina) && pagina > 1 ? pagina : 1,
  };
}

/** Bouwt de URL van de lijstpagina met (gewijzigde) filters. */
export function filterHref(f: Filters, wijziging: Partial<Filters> = {}): string {
  const n = { ...f, ...wijziging };
  const q = new URLSearchParams();
  if (n.zoek) q.set("zoek", n.zoek);
  if (n.onderdeel) q.set("onderdeel", n.onderdeel);
  if (n.status) q.set("status", n.status);
  if (n.teKlein) q.set("teklein", "1");
  if (n.ongebruikt) q.set("ongebruikt", "1");
  if (n.type) q.set("type", n.type);
  if (n.pagina > 1) q.set("pagina", String(n.pagina));
  const s = q.toString();
  return s ? `/admin/beeldbank?${s}` : "/admin/beeldbank";
}

export interface LijstBeeld {
  id: string;
  code: string;
  naam: string | null;
  onderdeel: string | null;
  omschrijving: string | null;
  bijschrift: string | null;
  status: string;
  breedte: number | null;
  hoogte: number | null;
  min_breedte: number | null;
  min_hoogte: number | null;
}

/** Sorteert beeldcodes op nummer (B0002 vóór B0010). */
export function vergelijkCode(a: string, b: string): number {
  return a.localeCompare(b, "nl", { numeric: true });
}

/** Filtert en sorteert (op code) de beelden volgens de filters. */
export function filterBeelden<T extends LijstBeeld>(
  rijen: T[],
  f: Filters,
  gebruik: Record<string, number>,
  typesPerBeeld: Record<string, string[]> = {},
): T[] {
  const zoek = f.zoek.toLowerCase();
  return rijen
    .filter((b) => {
      if (zoek) {
        const velden = [b.code, b.naam, b.omschrijving, b.bijschrift];
        if (!velden.some((v) => v && v.toLowerCase().includes(zoek))) return false;
      }
      if (f.onderdeel === "-") {
        if (b.onderdeel) return false;
      } else if (f.onderdeel && b.onderdeel !== f.onderdeel) return false;
      if (f.status && b.status !== f.status) return false;
      if (f.teKlein && !isTeKlein(b)) return false;
      if (f.ongebruikt && (gebruik[b.id] ?? 0) > 0) return false;
      if (f.type && !(typesPerBeeld[b.id] ?? []).includes(f.type)) return false;
      return true;
    })
    .sort((a, b) => vergelijkCode(a.code, b.code));
}

/** Knipt de juiste pagina uit een lijst; de paginanummer wordt begrensd. */
export function pagineer<T>(rijen: T[], pagina: number, perPagina = PER_PAGINA) {
  const aantalPaginas = Math.max(1, Math.ceil(rijen.length / perPagina));
  const huidig = Math.min(Math.max(1, pagina), aantalPaginas);
  const start = (huidig - 1) * perPagina;
  return { items: rijen.slice(start, start + perPagina), pagina: huidig, aantalPaginas };
}

/** Tellers bovenaan de lijstpagina. */
export function tellers(rijen: LijstBeeld[]) {
  return {
    totaal: rijen.length,
    teKlein: rijen.filter((b) => isTeKlein(b)).length,
    zonderNaam: rijen.filter((b) => !b.naam).length,
    goedgekeurd: rijen.filter((b) => b.status === "goedgekeurd").length,
    zonderAfmetingen: rijen.filter((b) => b.breedte == null).length,
  };
}

export function afmetingTekst(breedte: number | null, hoogte: number | null): string {
  return breedte && hoogte ? `${breedte} × ${hoogte} px` : "nog onbekend";
}

export interface GebruikRij {
  sectie_id: string;
  type_sleutel: string;
  type_titel: string;
  kop: string;
}

/** Groepeert het gebruik per adviestype (volgorde blijft behouden). */
export function groepeerGebruik(gebruik: GebruikRij[]) {
  const groepen: { type_sleutel: string; type_titel: string; secties: GebruikRij[] }[] = [];
  for (const g of gebruik) {
    let groep = groepen.find((x) => x.type_sleutel === g.type_sleutel);
    if (!groep) {
      groep = { type_sleutel: g.type_sleutel, type_titel: g.type_titel, secties: [] };
      groepen.push(groep);
    }
    groep.secties.push(g);
  }
  return groepen;
}

/** "in 12 secties van 9 adviestypes" (of "nergens"). */
export function gebruikZin(aantalSecties: number, aantalTypes: number): string {
  if (aantalSecties === 0) return "nergens";
  const s = aantalSecties === 1 ? "1 sectie" : `${aantalSecties} secties`;
  const t = aantalTypes === 1 ? "1 adviestype" : `${aantalTypes} adviestypes`;
  return `in ${s} van ${t}`;
}

export interface Metadata {
  naam: string | null;
  onderdeel: string | null;
  omschrijving: string | null;
  figuur: string | null;
  advies: string | null;
  bijschrift: string | null;
  status: BeeldStatus;
}

function tekstOfNull(v: FormDataEntryValue | null, max = 2000): string | null {
  const s = typeof v === "string" ? v.trim().slice(0, max) : "";
  return s ? s : null;
}

/**
 * Controleert de gegevens uit het formulier. Geeft de schone waarden en een
 * lijst met begrijpelijke fouten terug (de uniciteit van de naam controleert de
 * server apart).
 */
export function controleerMetadata(fd: FormData): { waarden: Metadata; fouten: string[] } {
  const fouten: string[] = [];
  const naamInvoer = tekstOfNull(fd.get("naam"), 120);
  const naam = naamInvoer ? naamInvoer.toLowerCase() : null;
  if (naam && !NAAM_PATROON.test(naam)) {
    fouten.push(
      "De naam mag alleen kleine letters, cijfers en losse streepjes bevatten (geen spaties), bijvoorbeeld tops-v-hals-goed. Tip: gebruik de knop ‘Naam voorstellen’.",
    );
  }
  const figuur = tekstOfNull(fd.get("figuur"));
  if (figuur && !CODE_PATROON.test(figuur)) fouten.push("Kies een geldig lichaamstype.");
  const advies = tekstOfNull(fd.get("advies"));
  if (advies && !(ADVIEZEN as readonly string[]).includes(advies)) fouten.push("Kies een geldig advies.");
  const status = String(fd.get("status") ?? "");
  if (!(STATUSSEN as readonly string[]).includes(status)) fouten.push("Kies een geldige status.");
  return {
    waarden: {
      naam,
      onderdeel: tekstOfNull(fd.get("onderdeel"), 60),
      omschrijving: tekstOfNull(fd.get("omschrijving"), 300),
      figuur,
      advies,
      bijschrift: tekstOfNull(fd.get("bijschrift"), 1000),
      status: ((STATUSSEN as readonly string[]).includes(status) ? status : "origineel") as BeeldStatus,
    },
    fouten,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Meerdere beelden tegelijk: selectie, wijzigen en weggooien.

/** Hoeveel beelden er maximaal in één keer gewijzigd of weggegooid worden. */
export const MAX_SELECTIE = 500;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Leest de gekozen beeld-id's uit het formulier: alleen geldige id's, zonder dubbele, hooguit MAX_SELECTIE. */
export function leesSelectie(waarden: FormDataEntryValue[]): string[] {
  const ids = waarden.filter((v): v is string => typeof v === "string" && UUID.test(v));
  return [...new Set(ids)].slice(0, MAX_SELECTIE);
}

/** Knipt een lijst in stukken van hooguit `grootte`. */
export function inStukken<T>(lijst: T[], grootte: number): T[][] {
  const stukken: T[][] = [];
  for (let i = 0; i < lijst.length; i += Math.max(1, grootte)) stukken.push(lijst.slice(i, i + Math.max(1, grootte)));
  return stukken;
}

/** Splitst beelden in wat weg mag (nergens gebruikt) en wat moet blijven (`gebruikt` bevat de id's in gebruik). */
export function verdeelVoorVerwijderen<T extends { id: string }>(rijen: T[], gebruikt: Set<string>) {
  return { weg: rijen.filter((r) => !gebruikt.has(r.id)), blijft: rijen.filter((r) => gebruikt.has(r.id)) };
}

/** Alle bestanden van een of meer beelden (zonder lege en zonder dubbele), om uit de opslag te halen. */
export function bestandenVan(
  rijen: { pad: string | null; thumb_pad: string | null; origineel_pad: string | null; vorige_pad: string | null }[],
): string[] {
  const paden = rijen.flatMap((r) => [r.pad, r.thumb_pad, r.origineel_pad, r.vorige_pad]);
  return [...new Set(paden.filter((p): p is string => Boolean(p)))];
}

/** Wat er bij meerdere beelden tegelijk verandert; alleen de velden die gekozen zijn. */
export interface BulkWijziging {
  onderdeel?: string | null;
  status?: BeeldStatus;
}

/**
 * Leest de keuzes voor "meerdere beelden tegelijk aanpassen". Leeg = niet veranderen; bij onderdeel betekent "-"
 * "onderdeel weghalen". Onbekende waarden worden genegeerd.
 */
export function leesBulkWijziging(fd: FormData): BulkWijziging {
  const w: BulkWijziging = {};
  const onderdeel = String(fd.get("onderdeel") ?? "").trim();
  if (onderdeel === "-") w.onderdeel = null;
  else if ((ONDERDELEN as readonly string[]).includes(onderdeel)) w.onderdeel = onderdeel;
  const status = String(fd.get("status") ?? "");
  if ((STATUSSEN as readonly string[]).includes(status)) w.status = status as BeeldStatus;
  return w;
}

function beelden(n: number): string {
  return n === 1 ? "1 beeld" : `${n} beelden`;
}

/** Korte opsomming van codes: de eerste tien en "en n meer". */
function codes(lijst: string[]): string {
  const gesorteerd = [...lijst].sort(vergelijkCode);
  return gesorteerd.length > 10
    ? `${gesorteerd.slice(0, 10).join(", ")} en nog ${gesorteerd.length - 10}`
    : gesorteerd.join(", ");
}

/** Eenvoudige samenvatting na het weggooien van meerdere beelden. */
export function verwijderSamenvatting(u: { verwijderd: string[]; inGebruik: string[]; mislukt: string[] }): string {
  const delen: string[] = [];
  delen.push(u.verwijderd.length ? `${beelden(u.verwijderd.length)} weggegooid.` : "Er is niets weggegooid.");
  if (u.inGebruik.length) {
    delen.push(
      `${beelden(u.inGebruik.length)} niet weggegooid, want ${u.inGebruik.length === 1 ? "het wordt" : "ze worden"} nog gebruikt in een hand-out of bij een lichaamstype: ${codes(u.inGebruik)}.`,
    );
  }
  if (u.mislukt.length) delen.push(`Bij ${codes(u.mislukt)} lukte het niet. Probeer het nog een keer.`);
  return delen.join(" ");
}

/** Eenvoudige samenvatting na het aanpassen van meerdere beelden. */
export function wijzigSamenvatting(aantal: number, w: BulkWijziging, labels = STATUS_LABELS): string {
  const wat: string[] = [];
  if ("onderdeel" in w) wat.push(w.onderdeel ? `onderdeel ‘${w.onderdeel}’` : "geen onderdeel meer");
  if (w.status) wat.push(`status ‘${labels[w.status]}’`);
  return `${beelden(aantal)} aangepast: ${wat.join(" en ")}.`;
}
