// Omzet per periode voor Beheer → Statistieken: kalenderperiodes (deze maand, vorige maand, dit jaar),
// de vergelijkbare vorige periode, en omzet min terugbetalingen per dag of per maand. Puur (testbaar).
// Bedragen in centen; dagen zijn Nederlandse kalenderdagen (yyyy-mm-dd).

import { nlDag } from "../nieuwsbrief/statistiek";
import { isTestbestelling } from "../reviews/regels";
import { BETAALDE_STATUSSEN, TERUGBETAALD_STATUS } from "../order-status";
import { bepaalPeriode, binnen, dagenVan, type Periode } from "./trechter";

const DAG_MS = 86_400_000;

/** De kalenderperiodes naast de vaste 7/30/90 dagen. */
export const KALENDER_PERIODES = [
  { sleutel: "maand", label: "Deze maand" },
  { sleutel: "vorige-maand", label: "Vorige maand" },
  { sleutel: "jaar", label: "Dit jaar" },
] as const;

const plusDagen = (datum: string, n: number): string => new Date(Date.parse(`${datum}T00:00:00Z`) + n * DAG_MS).toISOString().slice(0, 10);
const tussen = (van: string, tot: string): number =>
  Math.round((Date.parse(`${tot}T00:00:00Z`) - Date.parse(`${van}T00:00:00Z`)) / DAG_MS) + 1;
const twee = (n: number): string => String(n).padStart(2, "0");
/** Laatste dag van een maand (maand 1–12). */
const laatsteDag = (jaar: number, maand: number): number => new Date(Date.UTC(jaar, maand, 0)).getUTCDate();

function maak(van: string, tot: string, sleutel: string): Periode {
  return { van, tot, dagen: tussen(van, tot), sleutel };
}

/**
 * De periode uit de zoekparameters: ?periode=maand|vorige-maand|jaar (kalender), anders zoals
 * bepaalPeriode (7/30/90 dagen of een eigen periode met van/tot).
 */
export function bepaalOmzetPeriode(zoek: { periode?: string; van?: string; tot?: string }, nu: Date = new Date()): Periode {
  const vandaag = nlDag(nu);
  const [j, m] = vandaag.split("-").map(Number);
  if (zoek.periode === "maand") return maak(`${j}-${twee(m)}-01`, vandaag, "maand");
  if (zoek.periode === "vorige-maand") {
    const [vj, vm] = m === 1 ? [j - 1, 12] : [j, m - 1];
    return maak(`${vj}-${twee(vm)}-01`, `${vj}-${twee(vm)}-${twee(laatsteDag(vj, vm))}`, "vorige-maand");
  }
  if (zoek.periode === "jaar") return maak(`${j}-01-01`, vandaag, "jaar");
  return bepaalPeriode(zoek, nu);
}

/**
 * De periode om mee te vergelijken:
 * - deze maand (1 t/m vandaag) → dezelfde dagen van de vorige maand (eerlijk: even lang);
 * - vorige maand → de hele maand daarvoor;
 * - dit jaar (1 januari t/m vandaag) → dezelfde dagen van vorig jaar;
 * - anders: even veel dagen direct ervoor.
 */
export function vorigePeriode(p: Periode): Periode {
  const [j, m] = p.van.split("-").map(Number);
  const [tj, tm, td] = p.tot.split("-").map(Number);
  if (p.sleutel === "maand" || p.sleutel === "vorige-maand") {
    const [vj, vm] = m === 1 ? [j - 1, 12] : [j, m - 1];
    const eind = p.sleutel === "maand" ? Math.min(td, laatsteDag(vj, vm)) : laatsteDag(vj, vm);
    return maak(`${vj}-${twee(vm)}-01`, `${vj}-${twee(vm)}-${twee(eind)}`, `${p.sleutel}-vorig`);
  }
  if (p.sleutel === "jaar") {
    return maak(`${j - 1}-01-01`, `${tj - 1}-${twee(tm)}-${twee(Math.min(td, laatsteDag(tj - 1, tm)))}`, "jaar-vorig");
  }
  const tot = plusDagen(p.van, -1);
  return maak(plusDagen(tot, -(p.dagen - 1)), tot, `${p.sleutel}-vorig`);
}

// Omzet ------------------------------------------------------------------------------------

export interface OmzetOrder {
  status: string;
  aangemaakt_op: string;
  betaald_op: string | null;
  bedrag_cent: number | null;
  kortingscode: string | null;
  mollie_payment_id: string | null;
  email?: string | null;
}

export interface OmzetCadeaubon {
  status: string;
  aangemaakt_op: string;
  betaald_op: string | null;
  bedrag_cent: number;
}

export interface OmzetTerugbetaling {
  aangemaakt_op: string;
  bedrag_cent: number;
}

export interface OmzetInvoer {
  orders: readonly OmzetOrder[];
  cadeaubonnen: readonly OmzetCadeaubon[];
  terugbetalingen: readonly OmzetTerugbetaling[];
}

export interface Omzet {
  /** Betaalde bestellingen (op betaaldatum, zonder testbestellingen; ook later terugbetaalde). */
  bestellingen: number;
  bestellingenCent: number;
  cadeaubonnen: number;
  cadeaubonnenCent: number;
  /** Terugbetaald in deze periode (op de datum van de creditnota). */
  terugbetaaldCent: number;
  /** Bestellingen + cadeaubonnen − terugbetaald. */
  nettoCent: number;
}

/** Statussen van een bestelling waarvoor ooit betaald is (ook als die later is terugbetaald). */
const ORDER_BETAALD: readonly string[] = [...BETAALDE_STATUSSEN, TERUGBETAALD_STATUS];
/** Statussen van een betaalde cadeaubon (terugbetalen loopt via de creditnota). */
const BON_BETAALD: readonly string[] = ["betaald", "verzonden"];

/** Betaalde, echte bestellingen met hun betaalmoment. */
function betaaldeOrders(orders: readonly OmzetOrder[]): { op: string; cent: number }[] {
  return orders
    .filter((o) => ORDER_BETAALD.includes(o.status) && !isTestbestelling(o))
    .map((o) => ({ op: o.betaald_op ?? o.aangemaakt_op, cent: Math.max(0, o.bedrag_cent ?? 0) }));
}

function betaaldeBonnen(bonnen: readonly OmzetCadeaubon[]): { op: string; cent: number }[] {
  return bonnen
    .filter((b) => BON_BETAALD.includes(b.status))
    .map((b) => ({ op: b.betaald_op ?? b.aangemaakt_op, cent: Math.max(0, b.bedrag_cent) }));
}

/** Omzet over een periode: bestellingen en cadeaubonnen op betaaldatum, min terugbetalingen. */
export function berekenOmzet(i: OmzetInvoer, p: Periode): Omzet {
  const orders = betaaldeOrders(i.orders).filter((o) => binnen(o.op, p));
  const bonnen = betaaldeBonnen(i.cadeaubonnen).filter((b) => binnen(b.op, p));
  const som = (xs: readonly { cent: number }[]) => xs.reduce((s, x) => s + x.cent, 0);
  const bestellingenCent = som(orders);
  const cadeaubonnenCent = som(bonnen);
  const terugbetaaldCent = i.terugbetalingen.filter((t) => binnen(t.aangemaakt_op, p)).reduce((s, t) => s + Math.max(0, t.bedrag_cent), 0);
  return {
    bestellingen: orders.length,
    bestellingenCent,
    cadeaubonnen: bonnen.length,
    cadeaubonnenCent,
    terugbetaaldCent,
    nettoCent: bestellingenCent + cadeaubonnenCent - terugbetaaldCent,
  };
}

export interface OmzetBlok {
  /** yyyy-mm-dd (per dag) of yyyy-mm (per maand). */
  sleutel: string;
  nettoCent: number;
  bestellingen: number;
}

/** Tot zoveel dagen tonen we per dag; langer: per maand. */
export const MAX_DAGEN_PER_DAG = 62;

/** Netto omzet en aantal bestellingen per dag (korte periode) of per maand (lange periode). */
export function omzetPerBlok(i: OmzetInvoer, p: Periode): { per: "dag" | "maand"; blokken: OmzetBlok[] } {
  const per = p.dagen <= MAX_DAGEN_PER_DAG ? "dag" : "maand";
  const sleutelVan = (dag: string) => (per === "dag" ? dag : dag.slice(0, 7));
  const blokken = new Map<string, OmzetBlok>();
  for (const dag of dagenVan(p)) {
    const k = sleutelVan(dag);
    if (!blokken.has(k)) blokken.set(k, { sleutel: k, nettoCent: 0, bestellingen: 0 });
  }
  const tel = (op: string, cent: number, bestelling: boolean) => {
    if (!binnen(op, p)) return;
    const b = blokken.get(sleutelVan(nlDag(op)));
    if (!b) return;
    b.nettoCent += cent;
    if (bestelling) b.bestellingen += 1;
  };
  for (const o of betaaldeOrders(i.orders)) tel(o.op, o.cent, true);
  for (const b of betaaldeBonnen(i.cadeaubonnen)) tel(b.op, b.cent, false);
  for (const t of i.terugbetalingen) tel(t.aangemaakt_op, -Math.max(0, t.bedrag_cent), false);
  return { per, blokken: [...blokken.values()] };
}

/**
 * Verschil met de vorige periode in procenten (afgerond op hele procenten), of null als de vorige
 * periode 0 was (dan is een percentage betekenisloos).
 */
export function verschilPct(nu: number, vorig: number): number | null {
  if (vorig === 0) return null;
  return Math.round(((nu - vorig) / Math.abs(vorig)) * 100);
}
