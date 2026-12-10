import { describe, expect, it } from "vitest";
import { aantalBladen, aantalTekst, bladBereik, bladHref, groepeer, leesBladNummer, splitsBlad } from "../bladeren";

describe("leesBladNummer", () => {
  it("leest gewone getallen", () => {
    expect(leesBladNummer("3")).toBe(3);
    expect(leesBladNummer(["4", "9"])).toBe(4);
  });
  it("maakt rare waarden 1", () => {
    for (const w of [undefined, "", "0", "-2", "abc", "2.5", "1e3", "9999999"]) expect(leesBladNummer(w)).toBe(1);
  });
});

describe("aantalBladen", () => {
  it("rondt naar boven af en is minimaal 1", () => {
    expect(aantalBladen(0, 50)).toBe(1);
    expect(aantalBladen(null, 50)).toBe(1);
    expect(aantalBladen(50, 50)).toBe(1);
    expect(aantalBladen(51, 50)).toBe(2);
    expect(aantalBladen(123, 50)).toBe(3);
  });
});

describe("bladBereik + splitsBlad", () => {
  const alle = Array.from({ length: 12 }, (_, i) => i);
  const blad = (p: number) => {
    const { van, tot } = bladBereik(p, 5);
    return splitsBlad(alle.slice(van, tot + 1), p, 5);
  };
  it("pagina 1 heeft geen buur ervoor", () => {
    expect(bladBereik(1, 5)).toEqual({ van: 0, tot: 5 });
    expect(blad(1)).toEqual({ voor: null, rijen: [0, 1, 2, 3, 4], na: 5 });
  });
  it("middelste pagina heeft buren aan beide kanten", () => {
    expect(bladBereik(2, 5)).toEqual({ van: 4, tot: 10 });
    expect(blad(2)).toEqual({ voor: 4, rijen: [5, 6, 7, 8, 9], na: 10 });
  });
  it("laatste pagina heeft geen buur erna", () => {
    expect(blad(3)).toEqual({ voor: 9, rijen: [10, 11], na: null });
  });
  it("pagina voorbij het einde is leeg", () => {
    expect(blad(9).rijen).toEqual([]);
  });
});

describe("groepeer", () => {
  const dag = (s: string) => s.slice(0, 1);
  it("groepeert opeenvolgende rijen", () => {
    const g = groepeer({ voor: null, rijen: ["a1", "a2", "b1"], na: null }, dag);
    expect(g.map((x) => [x.sleutel, x.rijen.length, x.vervolg, x.gaatDoor])).toEqual([
      ["a", 2, false, false],
      ["b", 1, false, false],
    ]);
  });
  it("markeert een dag die over de paginagrens loopt", () => {
    const g = groepeer({ voor: "a0", rijen: ["a1", "b1", "c1"], na: "c2" }, dag);
    expect(g[0]).toMatchObject({
      sleutel: "a",
      vervolg: true,
      gaatDoor: false,
    });
    expect(g[2]).toMatchObject({
      sleutel: "c",
      vervolg: false,
      gaatDoor: true,
    });
  });
  it("buren van een andere dag tellen niet", () => {
    const g = groepeer({ voor: "z9", rijen: ["a1"], na: "b1" }, dag);
    expect(g[0]).toMatchObject({ vervolg: false, gaatDoor: false });
  });
  it("lege pagina geeft geen groepen", () => {
    expect(groepeer({ voor: "a", rijen: [], na: null }, dag)).toEqual([]);
  });
});

describe("bladHref", () => {
  it("houdt filters vast en laat pagina 1 weg", () => {
    expect(bladHref("/x", { q: "an na", status: undefined }, 1)).toBe("/x?q=an+na");
    expect(bladHref("/x", { q: "a", pagina: "7" }, 3)).toBe("/x?q=a&pagina=3");
    expect(bladHref("/x", {}, 1)).toBe("/x");
  });
});

describe("aantalTekst", () => {
  it("enkelvoud en meervoud", () => {
    expect(aantalTekst(1)).toBe("1 resultaat");
    expect(aantalTekst(123)).toBe("123 resultaten");
    expect(aantalTekst(1234)).toBe("1.234 resultaten");
  });
});
