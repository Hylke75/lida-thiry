// Aanvulling op de tijdlijn van een relatie (zie tijdlijn.ts): afspraken, reviews, cadeaubonnen,
// terugbetalingen en verstuurde adviezen. Puur (testbaar): krijgt rijen en labels binnen.
// Ook het samenvoegen van beide tijdlijnen en het weglaten van onderdelen waar iemand geen rechten voor heeft.

import type { TijdlijnItem, TijdlijnSoort } from "./tijdlijn";

export type KlantSoort = TijdlijnSoort | "advies" | "afspraak" | "review" | "cadeaubon" | "terugbetaling";

export interface KlantTijdlijnItem extends Omit<TijdlijnItem, "soort"> {
  soort: KlantSoort;
}

export interface KlantAfspraak {
  id: string;
  start_op: string;
  status: string;
  aangemaakt_op: string;
  aanbetaling_cent: number | null;
  betaald_op: string | null;
  terugbetaald_cent: number | null;
  soort: { naam: string } | null;
}

export interface KlantReview {
  id: string;
  status: string;
  sterren: number | null;
  uitgenodigd_op: string | null;
  ingevuld_op: string | null;
}

export interface KlantCadeaubon {
  id: string;
  /** Of deze persoon de bon kocht (anders: kreeg). */
  gekocht: boolean;
  andereNaam: string | null;
  bedrag_cent: number;
  valuta: string | null;
  status: string;
  aangemaakt_op: string;
  betaald_op: string | null;
  verzonden_op: string | null;
}

export interface KlantCreditnota {
  id: string;
  soort: string;
  order_id: string | null;
  cadeaubon_id: string | null;
  nummer: string;
  bedrag_cent: number;
  valuta: string | null;
  aangemaakt_op: string;
}

/** Bestellingen waarvan het advies verstuurd is; het tijdstip is (bij benadering) het moment van afronden. */
export interface KlantAdvies {
  id: string;
  status: string;
  afgerond_op: string | null;
}

export interface KlantTijdlijnInvoer {
  adviezen: readonly KlantAdvies[];
  afspraken: readonly KlantAfspraak[];
  reviews: readonly KlantReview[];
  cadeaubonnen: readonly KlantCadeaubon[];
  creditnotas: readonly KlantCreditnota[];
  labels: {
    bedrag: (cent: number, valuta?: string | null) => string;
    afspraakStatus: (s: string) => string;
    reviewStatus: (s: string) => string;
    datumTijd: (iso: string) => string;
  };
}

const CADEAUBON_STATUS: Record<string, string> = {
  aangemaakt: "nog niet betaald",
  betaald: "betaald",
  verzonden: "verstuurd",
  mislukt: "betaling mislukt",
  verlopen: "verlopen",
};

const geldig = (iso: string | null | undefined): iso is string => !!iso && !Number.isNaN(Date.parse(iso));

/** De extra gebeurtenissen (afspraken, reviews, cadeaubonnen, terugbetalingen, adviezen). */
export function bouwKlantTijdlijn(i: KlantTijdlijnInvoer): KlantTijdlijnItem[] {
  const l = i.labels;
  const uit: KlantTijdlijnItem[] = [];

  for (const o of i.adviezen) {
    if (o.status !== "advies_verzonden" || !geldig(o.afgerond_op)) continue;
    uit.push({
      sleutel: `advies-${o.id}`,
      soort: "advies",
      op: o.afgerond_op,
      titel: "Advies verstuurd",
      details: ["per e-mail, direct na de test"],
      link: `/admin/order/${o.id}`,
    });
  }

  for (const a of i.afspraken) {
    const link = `/admin/afspraken/${a.id}`;
    const naam = a.soort?.naam?.trim() || "afspraak";
    if (geldig(a.aangemaakt_op)) {
      uit.push({
        sleutel: `afspraak-geboekt-${a.id}`,
        soort: "afspraak",
        op: a.aangemaakt_op,
        titel: `Afspraak geboekt: ${naam}`,
        details: [`voor ${l.datumTijd(a.start_op)}`, l.afspraakStatus(a.status)],
        link,
      });
    }
    // De afspraak zelf: alleen als die al geweest is of vastligt (niet bij annuleren).
    if (geldig(a.start_op) && a.status !== "geannuleerd") {
      uit.push({
        sleutel: `afspraak-${a.id}`,
        soort: "afspraak",
        op: a.start_op,
        titel: `Afspraak: ${naam}`,
        details: [l.afspraakStatus(a.status)],
        link,
      });
    }
    if (geldig(a.betaald_op) && (a.aanbetaling_cent ?? 0) > 0) {
      uit.push({
        sleutel: `afspraak-betaald-${a.id}`,
        soort: "afspraak",
        op: a.betaald_op,
        titel: "Aanbetaling afspraak ontvangen",
        details: [l.bedrag(a.aanbetaling_cent ?? 0)],
        link,
      });
    }
  }

  for (const r of i.reviews) {
    const link = "/admin/reviews";
    if (geldig(r.uitgenodigd_op)) {
      const op = r.uitgenodigd_op;
      uit.push({ sleutel: `review-uitgenodigd-${r.id}`, soort: "review", op, titel: "Uitgenodigd voor een review", details: [], link });
    }
    if (geldig(r.ingevuld_op)) {
      const details = [l.reviewStatus(r.status)];
      if (r.sterren) details.unshift(`${"★".repeat(r.sterren)}${"☆".repeat(Math.max(0, 5 - r.sterren))}`);
      uit.push({ sleutel: `review-${r.id}`, soort: "review", op: r.ingevuld_op, titel: "Review geschreven", details, link });
    }
  }

  for (const c of i.cadeaubonnen) {
    const link = `/admin/cadeaubonnen/${c.id}`;
    const bedrag = l.bedrag(c.bedrag_cent, c.valuta);
    if (c.gekocht && geldig(c.aangemaakt_op)) {
      uit.push({
        sleutel: `bon-gekocht-${c.id}`,
        soort: "cadeaubon",
        op: c.betaald_op && geldig(c.betaald_op) ? c.betaald_op : c.aangemaakt_op,
        titel: `Cadeaubon gekocht (${bedrag})`,
        details: [c.andereNaam ? `voor ${c.andereNaam}` : "", CADEAUBON_STATUS[c.status] ?? c.status].filter(Boolean),
        link,
      });
    }
    if (!c.gekocht && geldig(c.verzonden_op ?? c.betaald_op)) {
      uit.push({
        sleutel: `bon-gekregen-${c.id}`,
        soort: "cadeaubon",
        op: (c.verzonden_op ?? c.betaald_op) as string,
        titel: `Cadeaubon gekregen (${bedrag})`,
        details: c.andereNaam ? [`van ${c.andereNaam}`] : [],
        link,
      });
    }
  }

  for (const n of i.creditnotas) {
    if (!geldig(n.aangemaakt_op)) continue;
    const link =
      n.soort === "cadeaubon" && n.cadeaubon_id
        ? `/admin/cadeaubonnen/${n.cadeaubon_id}`
        : n.order_id
          ? `/admin/order/${n.order_id}`
          : undefined;
    uit.push({
      sleutel: `credit-${n.id}`,
      soort: "terugbetaling",
      op: n.aangemaakt_op,
      titel: `Terugbetaald: ${l.bedrag(n.bedrag_cent, n.valuta)}`,
      details: [n.soort === "cadeaubon" ? "cadeaubon" : "bestelling", `creditnota ${n.nummer}`],
      ...(link ? { link } : {}),
    });
  }

  return uit;
}

/** Twee tijdlijnen samen, nieuwste eerst (bij gelijke tijd: vaste volgorde op sleutel). */
export function voegTijdlijnenSamen(...lijsten: readonly (readonly KlantTijdlijnItem[])[]): KlantTijdlijnItem[] {
  return lijsten.flat().sort((a, b) => Date.parse(b.op) - Date.parse(a.op) || a.sleutel.localeCompare(b.sleutel));
}

/**
 * Laat gebeurtenissen weg die naar een onderdeel linken dat deze beheerder niet mag zien
 * (bijv. nieuwsbriefcontacten voor een rol zonder dat recht). Zonder link blijft een item staan.
 */
export function alleenToegestaan(items: readonly KlantTijdlijnItem[], magPad: (pad: string) => boolean): KlantTijdlijnItem[] {
  return items.filter((i) => !i.link || magPad(i.link));
}
