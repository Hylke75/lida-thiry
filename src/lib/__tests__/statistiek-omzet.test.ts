import { describe, expect, it } from "vitest";
import { bepaalOmzetPeriode, berekenOmzet, omzetPerBlok, verschilPct, vorigePeriode, type OmzetInvoer } from "../statistiek/omzet";

// 10 december 2026, 12:00 Nederlandse tijd.
const NU = new Date("2026-12-10T11:00:00Z");

describe("bepaalOmzetPeriode", () => {
  it("deze maand: de eerste t/m vandaag", () => {
    expect(bepaalOmzetPeriode({ periode: "maand" }, NU)).toEqual({ van: "2026-12-01", tot: "2026-12-10", dagen: 10, sleutel: "maand" });
  });
  it("vorige maand: de hele maand, ook over de jaargrens", () => {
    expect(bepaalOmzetPeriode({ periode: "vorige-maand" }, NU)).toMatchObject({ van: "2026-11-01", tot: "2026-11-30", dagen: 30 });
    expect(bepaalOmzetPeriode({ periode: "vorige-maand" }, new Date("2027-01-15T12:00:00Z"))).toMatchObject({
      van: "2026-12-01",
      tot: "2026-12-31",
    });
  });
  it("dit jaar: 1 januari t/m vandaag", () => {
    expect(bepaalOmzetPeriode({ periode: "jaar" }, NU)).toMatchObject({ van: "2026-01-01", tot: "2026-12-10", dagen: 344 });
  });
  it("valt anders terug op 7/30/90 dagen of een eigen periode", () => {
    expect(bepaalOmzetPeriode({ periode: "7" }, NU)).toMatchObject({ van: "2026-12-04", tot: "2026-12-10", sleutel: "7" });
    expect(bepaalOmzetPeriode({ van: "2026-10-01", tot: "2026-10-31" }, NU)).toMatchObject({ dagen: 31, sleutel: "eigen" });
    expect(bepaalOmzetPeriode({ periode: "onzin" }, NU)).toMatchObject({ dagen: 30, sleutel: "30" });
  });
});

describe("vorigePeriode", () => {
  it("deze maand → dezelfde dagen vorige maand (afgekapt op de laatste dag)", () => {
    expect(vorigePeriode(bepaalOmzetPeriode({ periode: "maand" }, NU))).toMatchObject({ van: "2026-11-01", tot: "2026-11-10" });
    const maart31 = bepaalOmzetPeriode({ periode: "maand" }, new Date("2026-03-31T10:00:00Z"));
    expect(vorigePeriode(maart31)).toMatchObject({ van: "2026-02-01", tot: "2026-02-28", dagen: 28 });
  });
  it("vorige maand → de hele maand daarvoor", () => {
    expect(vorigePeriode(bepaalOmzetPeriode({ periode: "vorige-maand" }, NU))).toMatchObject({ van: "2026-10-01", tot: "2026-10-31" });
    expect(vorigePeriode(bepaalOmzetPeriode({ periode: "vorige-maand" }, new Date("2026-02-10T10:00:00Z")))).toMatchObject({
      van: "2025-12-01",
      tot: "2025-12-31",
    });
  });
  it("dit jaar → dezelfde dagen vorig jaar", () => {
    expect(vorigePeriode(bepaalOmzetPeriode({ periode: "jaar" }, NU))).toMatchObject({ van: "2025-01-01", tot: "2025-12-10" });
    expect(vorigePeriode(bepaalOmzetPeriode({ periode: "jaar" }, new Date("2028-02-29T10:00:00Z")))).toMatchObject({ tot: "2027-02-28" });
  });
  it("anders: even veel dagen direct ervoor", () => {
    expect(vorigePeriode(bepaalOmzetPeriode({ periode: "7" }, NU))).toMatchObject({ van: "2026-11-27", tot: "2026-12-03", dagen: 7 });
  });
});

const order = (o: Partial<OmzetInvoer["orders"][number]>): OmzetInvoer["orders"][number] => ({
  status: "betaald",
  aangemaakt_op: "2026-12-02T10:00:00Z",
  betaald_op: "2026-12-02T10:05:00Z",
  bedrag_cent: 4900,
  kortingscode: null,
  mollie_payment_id: "tr_1",
  email: "klant@mail.nl",
  ...o,
});

describe("berekenOmzet en omzetPerBlok", () => {
  const p = bepaalOmzetPeriode({ periode: "maand" }, NU);
  const invoer: OmzetInvoer = {
    orders: [
      order({}),
      order({ status: "terugbetaald", betaald_op: "2026-12-03T10:00:00Z" }),
      order({ status: "aangemaakt" }),
      order({ email: "test@voorbeeld.nl" }),
      order({ betaald_op: "2026-11-30T10:00:00Z" }),
    ],
    cadeaubonnen: [
      { status: "verzonden", aangemaakt_op: "2026-12-05T10:00:00Z", betaald_op: "2026-12-05T10:01:00Z", bedrag_cent: 2500 },
      { status: "aangemaakt", aangemaakt_op: "2026-12-05T10:00:00Z", betaald_op: null, bedrag_cent: 2500 },
    ],
    terugbetalingen: [
      { aangemaakt_op: "2026-12-04T10:00:00Z", bedrag_cent: 4900 },
      { aangemaakt_op: "2026-11-05T10:00:00Z", bedrag_cent: 1000 },
    ],
  };

  it("telt betaalde (ook later terugbetaalde) bestellingen en bonnen, min terugbetalingen", () => {
    expect(berekenOmzet(invoer, p)).toEqual({
      bestellingen: 2,
      bestellingenCent: 9800,
      cadeaubonnen: 1,
      cadeaubonnenCent: 2500,
      terugbetaaldCent: 4900,
      nettoCent: 7400,
    });
    expect(berekenOmzet(invoer, vorigePeriode(p))).toMatchObject({ bestellingen: 0, terugbetaaldCent: 1000, nettoCent: -1000 });
  });

  it("verdeelt per dag bij een korte periode", () => {
    const { per, blokken } = omzetPerBlok(invoer, p);
    expect(per).toBe("dag");
    expect(blokken).toHaveLength(10);
    expect(blokken.find((b) => b.sleutel === "2026-12-02")).toEqual({ sleutel: "2026-12-02", nettoCent: 4900, bestellingen: 1 });
    expect(blokken.find((b) => b.sleutel === "2026-12-04")).toMatchObject({ nettoCent: -4900, bestellingen: 0 });
  });

  it("verdeelt per maand bij een lange periode", () => {
    const { per, blokken } = omzetPerBlok(invoer, bepaalOmzetPeriode({ periode: "jaar" }, NU));
    expect(per).toBe("maand");
    expect(blokken.map((b) => b.sleutel)).toHaveLength(12);
    expect(blokken.find((b) => b.sleutel === "2026-12")).toMatchObject({ nettoCent: 7400, bestellingen: 2 });
    expect(blokken.find((b) => b.sleutel === "2026-11")).toMatchObject({ nettoCent: 4900 - 1000, bestellingen: 1 });
  });
});

describe("verschilPct", () => {
  it("rekent het verschil in hele procenten, null als de vorige periode 0 was", () => {
    expect(verschilPct(150, 100)).toBe(50);
    expect(verschilPct(50, 100)).toBe(-50);
    expect(verschilPct(5, 0)).toBeNull();
    expect(verschilPct(0, -100)).toBe(100);
  });
});
