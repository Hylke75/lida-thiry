import { describe, it, expect } from "vitest";
import {
  minFormaat,
  STANDAARD_EISEN,
  isTeKlein,
  isVergroot,
  isVergrotingTeruggezet,
  vergrotingDoel,
  naamSuggestie,
  slug,
  NAAM_PATROON,
  kaderAfmetingen,
  controleerUpload,
} from "../beeldbank-regels";

describe("2:3-kader", () => {
  it("vult een breed beeld aan in de hoogte", () => {
    expect(kaderAfmetingen(1000, 1000)).toEqual({ breedte: 1000, hoogte: 1500, aangevuld: true });
  });
  it("vult een lang beeld aan in de breedte", () => {
    expect(kaderAfmetingen(500, 1500)).toEqual({ breedte: 1000, hoogte: 1500, aangevuld: true });
  });
  it("laat een 2:3-beeld ongemoeid", () => {
    expect(kaderAfmetingen(1000, 1500)).toEqual({ breedte: 1000, hoogte: 1500, aangevuld: false });
  });
  it("accepteert een groot genoeg beeld met melding over aanvullen", () => {
    const r = controleerUpload(800, 800);
    expect(r.fouten).toEqual([]);
    expect(r.melding).toContain("aangevuld met wit");
  });
  it("weigert een te klein beeld", () => {
    expect(controleerUpload(300, 400).fouten).toHaveLength(1);
  });
});

describe("minimaal formaat", () => {
  it("geeft de kortste zijde MIN_KORTE_ZIJDE", () => {
    expect(minFormaat(3, 4)).toEqual({ min_breedte: 600, min_hoogte: 800 });
    expect(minFormaat(16, 9)).toEqual({ min_breedte: 1067, min_hoogte: 600 });
    expect(minFormaat(1, 1)).toEqual({ min_breedte: 600, min_hoogte: 600 });
  });

  it("gebruikt altijd de standaard 2:3, minimaal 600 × 900", () => {
    expect(STANDAARD_EISEN).toEqual({
      verhouding_b: 2,
      verhouding_h: 3,
      min_breedte: 600,
      min_hoogte: 900,
    });
  });
});

describe("isTeKlein", () => {
  it("herkent een te klein huidig beeld", () => {
    expect(isTeKlein({ breedte: 300, hoogte: 400, min_breedte: 600, min_hoogte: 800 })).toBe(true);
    expect(isTeKlein({ breedte: null, hoogte: null, min_breedte: 600, min_hoogte: 800 })).toBe(false);
  });
});

describe("naamgeving", () => {
  it("maakt een naam volgens de conventie", () => {
    expect(
      naamSuggestie({ onderdeel: "tops", omschrijving: "V-hals", figuur: "A", advies: "goed" }),
    ).toBe("tops-v-hals-a-goed");
    expect(naamSuggestie({ onderdeel: "rokken", omschrijving: "Wijde rok (één stuk)" })).toBe(
      "rokken-wijde-rok-een-stuk",
    );
  });

  it("slug en patroon passen bij elkaar", () => {
    expect(NAAM_PATROON.test(slug("  Jasjes & Mantels  "))).toBe(true);
    expect(NAAM_PATROON.test("Tops_V")).toBe(false);
  });
});

describe("te kleine beelden vergroten", () => {
  it("vergroot zo weinig mogelijk tot het minimum (2:3)", () => {
    const klein = vergrotingDoel(587, 880); // kader 587 × 881
    expect([klein.breedte, klein.hoogte]).toEqual([600, 900]);
    expect(klein.factor).toBeCloseTo(600 / 587);
    const d = vergrotingDoel(300, 450);
    expect([d.breedte, d.hoogte, d.factor]).toEqual([600, 900, 2]);
  });

  it("zet een liggend beeld eerst op het 2:3-kader", () => {
    const d = vergrotingDoel(500, 400); // kader 500 × 750
    expect([d.breedte, d.hoogte]).toEqual([600, 900]);
    expect(d.factor).toBeCloseTo(1.2);
  });

  it("vergroot niet als het kader al groot genoeg is", () => {
    expect(vergrotingDoel(1200, 1800).factor).toBe(1);
  });

  it("herkent een vergroot bestand aan de naam", () => {
    expect(isVergroot("beeldbank/B0003/1765000000000-vergroot.jpg")).toBe(true);
    expect(isVergroot("beeldbank/B0003/import.jpg")).toBe(false);
    expect(isVergroot(null)).toBe(false);
  });

  it("herkent een teruggezette vergroting (niet automatisch opnieuw vergroten)", () => {
    const vergroot = "beeldbank/B0003/1765000000000-vergroot.jpg";
    expect(isVergrotingTeruggezet({ pad: "beeldbank/B0003/import.jpg", vorige_pad: vergroot })).toBe(true);
    expect(isVergrotingTeruggezet({ pad: vergroot, vorige_pad: "beeldbank/B0003/import.jpg" })).toBe(false);
    expect(isVergrotingTeruggezet({ pad: "beeldbank/B0003/import.jpg", vorige_pad: null })).toBe(false);
  });
});
