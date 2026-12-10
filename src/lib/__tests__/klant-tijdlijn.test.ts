import { describe, expect, it } from "vitest";
import { alleenToegestaan, bouwKlantTijdlijn, voegTijdlijnenSamen, type KlantTijdlijnInvoer } from "../relaties/klant-tijdlijn";

const labels: KlantTijdlijnInvoer["labels"] = {
  bedrag: (c) => `€${(c / 100).toFixed(2)}`,
  afspraakStatus: (s) => `A:${s}`,
  reviewStatus: (s) => `R:${s}`,
  datumTijd: (iso) => iso.slice(0, 10),
};
const leeg: KlantTijdlijnInvoer = { adviezen: [], afspraken: [], reviews: [], cadeaubonnen: [], creditnotas: [], labels };

describe("bouwKlantTijdlijn", () => {
  it("toont een verstuurd advies alleen bij status advies_verzonden", () => {
    const uit = bouwKlantTijdlijn({
      ...leeg,
      adviezen: [
        { id: "o1", status: "advies_verzonden", afgerond_op: "2026-10-01T10:00:00Z" },
        { id: "o2", status: "test_afgerond", afgerond_op: "2026-10-02T10:00:00Z" },
        { id: "o3", status: "advies_verzonden", afgerond_op: null },
      ],
    });
    expect(uit.map((i) => i.sleutel)).toEqual(["advies-o1"]);
    expect(uit[0].link).toBe("/admin/order/o1");
  });

  it("maakt van een afspraak: geboekt, de afspraak zelf en de aanbetaling", () => {
    const uit = bouwKlantTijdlijn({
      ...leeg,
      afspraken: [
        {
          id: "a1",
          start_op: "2026-11-05T09:00:00Z",
          status: "bevestigd",
          aangemaakt_op: "2026-10-20T08:00:00Z",
          aanbetaling_cent: 2500,
          betaald_op: "2026-10-20T08:05:00Z",
          terugbetaald_cent: 0,
          soort: { naam: "Kleuradvies" },
        },
        {
          id: "a2",
          start_op: "2026-11-06T09:00:00Z",
          status: "geannuleerd",
          aangemaakt_op: "2026-10-21T08:00:00Z",
          aanbetaling_cent: 0,
          betaald_op: null,
          terugbetaald_cent: 0,
          soort: null,
        },
      ],
    });
    expect(uit.map((i) => i.sleutel)).toEqual(["afspraak-geboekt-a1", "afspraak-a1", "afspraak-betaald-a1", "afspraak-geboekt-a2"]);
    expect(uit[0].titel).toBe("Afspraak geboekt: Kleuradvies");
    expect(uit[0].details).toEqual(["voor 2026-11-05", "A:bevestigd"]);
    expect(uit[2].details).toEqual(["€25.00"]);
    expect(uit[3].titel).toBe("Afspraak geboekt: afspraak");
  });

  it("toont reviews met sterren en cadeaubonnen gekocht of gekregen", () => {
    const uit = bouwKlantTijdlijn({
      ...leeg,
      reviews: [{ id: "r1", status: "goedgekeurd", sterren: 4, uitgenodigd_op: "2026-10-01T00:00:00Z", ingevuld_op: "2026-10-03T00:00:00Z" }],
      cadeaubonnen: [
        {
          id: "c1",
          gekocht: true,
          andereNaam: "Mila",
          bedrag_cent: 5000,
          valuta: "EUR",
          status: "verzonden",
          aangemaakt_op: "2026-09-01T00:00:00Z",
          betaald_op: "2026-09-01T00:01:00Z",
          verzonden_op: null,
        },
        {
          id: "c2",
          gekocht: false,
          andereNaam: "Ans",
          bedrag_cent: 2500,
          valuta: "EUR",
          status: "verzonden",
          aangemaakt_op: "2026-09-02T00:00:00Z",
          betaald_op: "2026-09-02T00:01:00Z",
          verzonden_op: "2026-09-10T00:00:00Z",
        },
      ],
    });
    const review = uit.find((i) => i.sleutel === "review-r1")!;
    expect(review.details).toEqual(["★★★★☆", "R:goedgekeurd"]);
    expect(uit.find((i) => i.sleutel === "review-uitgenodigd-r1")).toBeTruthy();
    const gekocht = uit.find((i) => i.sleutel === "bon-gekocht-c1")!;
    expect(gekocht).toMatchObject({ op: "2026-09-01T00:01:00Z", titel: "Cadeaubon gekocht (€50.00)", details: ["voor Mila", "verstuurd"] });
    expect(uit.find((i) => i.sleutel === "bon-gekregen-c2")).toMatchObject({ op: "2026-09-10T00:00:00Z", details: ["van Ans"] });
  });

  it("linkt een creditnota naar de bestelling of de cadeaubon", () => {
    const uit = bouwKlantTijdlijn({
      ...leeg,
      creditnotas: [
        { id: "k1", soort: "order", order_id: "o1", cadeaubon_id: null, nummer: "CN-1", bedrag_cent: 1000, valuta: "EUR", aangemaakt_op: "2026-10-05T00:00:00Z" },
        { id: "k2", soort: "cadeaubon", order_id: null, cadeaubon_id: "c1", nummer: "CN-2", bedrag_cent: 500, valuta: "EUR", aangemaakt_op: "2026-10-06T00:00:00Z" },
      ],
    });
    expect(uit.map((i) => [i.titel, i.link])).toEqual([
      ["Terugbetaald: €10.00", "/admin/order/o1"],
      ["Terugbetaald: €5.00", "/admin/cadeaubonnen/c1"],
    ]);
  });
});

describe("voegTijdlijnenSamen en alleenToegestaan", () => {
  const item = (sleutel: string, op: string, link?: string) => ({ sleutel, soort: "relatie" as const, op, titel: sleutel, details: [], link });

  it("sorteert nieuwste eerst, bij gelijke tijd op sleutel", () => {
    const uit = voegTijdlijnenSamen([item("b", "2026-01-01T00:00:00Z"), item("c", "2026-03-01T00:00:00Z")], [item("a", "2026-01-01T00:00:00Z")]);
    expect(uit.map((i) => i.sleutel)).toEqual(["c", "a", "b"]);
  });

  it("laat items weg die naar een verboden onderdeel linken, maar houdt items zonder link", () => {
    const uit = alleenToegestaan(
      [item("x", "2026-01-01T00:00:00Z", "/admin/nieuwsbrief/contacten/1"), item("y", "2026-01-01T00:00:00Z", "/admin/order/1"), item("z", "2026-01-01T00:00:00Z")],
      (pad) => !pad.startsWith("/admin/nieuwsbrief"),
    );
    expect(uit.map((i) => i.sleutel)).toEqual(["y", "z"]);
  });
});
