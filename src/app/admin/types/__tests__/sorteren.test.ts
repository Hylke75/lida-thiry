import { describe, expect, it } from "vitest";
import { leesSortering, sorteerRijen, volgendeRichting, type SorteerRij } from "../sorteren";

const rij = (sleutel: string, volgorde: number, extra: Partial<SorteerRij> = {}): SorteerRij => ({
  sleutel,
  titel: sleutel,
  volgorde,
  procent: 0,
  beelden: 0,
  bewerkt: null,
  ...extra,
});

describe("leesSortering", () => {
  it("valt terug op type oplopend", () => {
    expect(leesSortering()).toEqual({ kolom: "type", richting: "op" });
    expect(leesSortering("onzin", "zijwaarts")).toEqual({ kolom: "type", richting: "op" });
    expect(leesSortering("beelden", "af")).toEqual({ kolom: "beelden", richting: "af" });
  });
});

describe("volgendeRichting", () => {
  it("draait om bij dezelfde kolom", () => {
    expect(volgendeRichting({ kolom: "titel", richting: "op" }, "titel")).toBe("af");
    expect(volgendeRichting({ kolom: "titel", richting: "af" }, "titel")).toBe("op");
  });
  it("begint tekst oplopend en getallen/datums aflopend", () => {
    expect(volgendeRichting({ kolom: "type", richting: "op" }, "titel")).toBe("op");
    expect(volgendeRichting({ kolom: "type", richting: "op" }, "ingevuld")).toBe("af");
    expect(volgendeRichting({ kolom: "type", richting: "op" }, "bewerkt")).toBe("af");
  });
});

describe("sorteerRijen", () => {
  const rijen = [
    rij("2A", 3, { titel: "Bloem", procent: 50, beelden: 2, bewerkt: "2026-12-01T10:00:00Z" }),
    rij("1X", 1, { titel: "appel", procent: 100, beelden: 5, bewerkt: null }),
    rij("1A", 2, { titel: "Citroen", procent: 50, beelden: 0, bewerkt: "2026-12-09T10:00:00Z" }),
  ];
  const codes = (r: SorteerRij[]) => r.map((x) => x.sleutel);

  it("sorteert op code", () => {
    expect(codes(sorteerRijen(rijen, "type", "op"))).toEqual(["1X", "1A", "2A"]);
    expect(codes(sorteerRijen(rijen, "type", "af"))).toEqual(["2A", "1A", "1X"]);
  });
  it("sorteert titels zonder op hoofdletters te letten", () => {
    expect(codes(sorteerRijen(rijen, "titel", "op"))).toEqual(["1X", "2A", "1A"]);
  });
  it("houdt bij gelijke waarden de volgorde van de code", () => {
    expect(codes(sorteerRijen(rijen, "ingevuld", "af"))).toEqual(["1X", "1A", "2A"]);
  });
  it("sorteert op aantal beelden", () => {
    expect(codes(sorteerRijen(rijen, "beelden", "op"))).toEqual(["1A", "2A", "1X"]);
  });
  it("zet nooit bewerkt altijd onderaan", () => {
    expect(codes(sorteerRijen(rijen, "bewerkt", "af"))).toEqual(["1A", "2A", "1X"]);
    expect(codes(sorteerRijen(rijen, "bewerkt", "op"))).toEqual(["2A", "1A", "1X"]);
  });
  it("verandert de invoer niet", () => {
    sorteerRijen(rijen, "titel", "af");
    expect(codes(rijen)).toEqual(["2A", "1X", "1A"]);
  });
});
