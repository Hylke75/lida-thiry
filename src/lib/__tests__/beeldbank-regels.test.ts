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
  bronProcent,
  isSterkVergroot,
  STERK_VERGROOT_BRON_PROCENT,
  factorNagemeten,
  getoondeAfmetingen,
  grootsteBron,
  isFactorTeMeten,
  rondFactor,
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

describe("sterk vergroot", () => {
  it("rekent de factor om naar de grootte van de bron in procenten", () => {
    expect(bronProcent(2)).toBe(50);
    expect(bronProcent("1.25")).toBe(80);
    expect(bronProcent(null)).toBeNull();
    expect(bronProcent(undefined)).toBeNull();
    expect(bronProcent(0)).toBeNull();
  });

  it("herkent een flinke vergroting (bron kleiner dan 60% van het doel)", () => {
    const pad = "beeldbank/B0001/1-vergroot.jpg";
    expect(isSterkVergroot({ pad, vergroot_factor: 2 })).toBe(true);
    expect(isSterkVergroot({ pad, vergroot_factor: vergrotingDoel(300, 450).factor })).toBe(true);
    // Precies 60%: nog niet sterk.
    expect(isSterkVergroot({ pad, vergroot_factor: vergrotingDoel(360, 540).factor })).toBe(false);
    expect(isSterkVergroot({ pad, vergroot_factor: 1.2 })).toBe(false);
    expect(STERK_VERGROOT_BRON_PROCENT).toBe(60);
  });

  it("alleen als het huidige bestand de vergroting is en de factor bekend is", () => {
    expect(isSterkVergroot({ pad: "beeldbank/B0001/1.jpg", vergroot_factor: 3 })).toBe(false);
    expect(isSterkVergroot({ pad: "beeldbank/B0001/1-vergroot.jpg", vergroot_factor: null })).toBe(false);
  });
});

describe("vergroting nameten", () => {
  it("wisselt breedte en hoogte bij een gedraaide telefoonfoto", () => {
    expect(getoondeAfmetingen({ width: 400, height: 300 })).toEqual({ breedte: 400, hoogte: 300 });
    expect(getoondeAfmetingen({ width: 400, height: 300, orientation: 6 })).toEqual({ breedte: 300, hoogte: 400 });
    expect(getoondeAfmetingen({ width: 400, height: 300, orientation: 3 })).toEqual({ breedte: 400, hoogte: 300 });
    expect(getoondeAfmetingen({ width: 400 })).toBeNull();
  });

  it("kiest de grootste bron, bij gelijkspel de eerste", () => {
    const a = { breedte: 300, hoogte: 450, naam: "a" };
    const b = { breedte: 400, hoogte: 600, naam: "b" };
    expect(grootsteBron([a, null, b])?.naam).toBe("b");
    expect(grootsteBron([{ ...a, naam: "x" }, a])?.naam).toBe("x");
    expect(grootsteBron([null, null])).toBeNull();
  });

  it("rekent de factor precies zoals bij het vergroten (afgerond op drie decimalen)", () => {
    expect(factorNagemeten([{ breedte: 300, hoogte: 450 }], { min_breedte: 600, min_hoogte: 900 })).toBe(2);
    expect(factorNagemeten([null, { breedte: 350, hoogte: 525 }], { min_breedte: null, min_hoogte: null })).toBe(
      rondFactor(vergrotingDoel(350, 525).factor),
    );
    expect(rondFactor(600 / 350)).toBe(1.714);
    // Het origineel is groter dan de oude PDF-versie: dan telt het origineel.
    expect(factorNagemeten([{ breedte: 500, hoogte: 750 }, { breedte: 300, hoogte: 450 }], STANDAARD_EISEN)).toBe(1.2);
    // Bron al groot genoeg (alleen de PDF-versie was klein): factor 1.
    expect(factorNagemeten([{ breedte: 1200, hoogte: 1800 }], STANDAARD_EISEN)).toBe(1);
    expect(factorNagemeten([null], STANDAARD_EISEN)).toBeNull();
  });

  it("meet alleen vergrote beelden zonder factor en met een bewaarde oude versie", () => {
    const pad = "beeldbank/B0001/1-vergroot.jpg";
    const vorige_pad = "beeldbank/B0001/0.jpg";
    expect(isFactorTeMeten({ pad, vorige_pad, vergroot_factor: null })).toBe(true);
    expect(isFactorTeMeten({ pad, vorige_pad, vergroot_factor: 1.5 })).toBe(false);
    expect(isFactorTeMeten({ pad, vorige_pad: null, vergroot_factor: null })).toBe(false);
    expect(isFactorTeMeten({ pad: vorige_pad, vorige_pad: pad, vergroot_factor: null })).toBe(false);
  });
});
